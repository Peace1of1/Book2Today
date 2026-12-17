require("dotenv").config();

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { randomUUID } = require("node:crypto");

const app = require("../src/app");
const User = require("../src/models/User");
const ProviderProfile = require("../src/models/ProviderProfile");
const Service = require("../src/models/Service");
const Availability = require("../src/models/Availability");
const Booking = require("../src/models/Booking");
const SlotReservation = require("../src/models/SlotReservation");

const { SLOT_MS, DAY_MS } = require("../src/services/bookingService");

const dbName = `b2t_${randomUUID().replaceAll("-", "")}`;
const client = request(app);

let passed = 0;

function pass(message) {
  passed++;
  console.log(`PASS ${passed}: ${message}`);
}

function expectStatus(response, expected) {
  assert.equal(
    response.status,
    expected,
    response.body?.message || `Expected HTTP ${expected}`
  );
}

async function register(name, role) {
  const response = await client
    .post("/api/auth/register")
    .send({
      name,
      role,
      email: `${randomUUID()}@example.com`,
      password: "IntegrationTest2026!",
    });

  expectStatus(response, 201);

  return {
    token: response.body.token,
    user: response.body.user,
  };
}

function futureSlot(hours) {
  return new Date(
    Math.ceil(
      (Date.now() + hours * 3600000) / SLOT_MS
    ) * SLOT_MS
  );
}

function createBooking(customer, serviceId, startAt) {
  return client
    .post("/api/bookings")
    .set("Authorization", `Bearer ${customer.token}`)
    .send({
      serviceId,
      startAt: startAt.toISOString(),
      customerNotes: "Isolated integration test",
    });
}

function updateBooking(account, bookingId, action) {
  return client
    .patch(`/api/bookings/${bookingId}`)
    .set("Authorization", `Bearer ${account.token}`)
    .send({ action });
}

async function run() {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      dbName,
      autoIndex: true,
      serverSelectionTimeoutMS: 10000,
    });

    assert.equal(mongoose.connection.name, dbName);

    await Promise.all([
      User.init(),
      ProviderProfile.init(),
      Service.init(),
      Availability.init(),
      Booking.init(),
      SlotReservation.init(),
    ]);

    console.log("Isolated test database connected.");

    const indexes = await SlotReservation.collection.indexes();

    assert.ok(indexes.some(index =>
      index.key.providerId === 1 &&
      index.key.slotStartAt === 1 &&
      index.unique === true
    ));

    pass("Unique reservation index initialized");

    const provider = await register("Test Provider", "provider");
    const customerA = await register("Test Customer A", "customer");
    const customerB = await register("Test Customer B", "customer");

    pass("Provider and customer authentication");

    const profile = await client
      .post("/api/providers/profile")
      .set("Authorization", `Bearer ${provider.token}`)
      .send({
        businessName: "Integration Test Services",
        description: "Temporary integration testing profile.",
        location: "Miami, Florida",
      });

    expectStatus(profile, 201);

    const serviceResponse = await client
      .post("/api/services")
      .set("Authorization", `Bearer ${provider.token}`)
      .send({
        title: "Integration Test Service",
        category: "home-services",
        description: "Temporary service for booking integrity tests.",
        price: 7500,
        durationMinutes: 60,
      });

    expectStatus(serviceResponse, 201);

    const serviceId = serviceResponse.body.service._id;

    const availability = await client
      .put("/api/availability/mine")
      .set("Authorization", `Bearer ${provider.token}`)
      .send({
        timezone: "America/New_York",
        weeklySchedule: Array.from(
          { length: 7 },
          (_, dayOfWeek) => ({
            dayOfWeek,
            startTime: "00:00",
            endTime: "24:00",
          })
        ),
      });

    expectStatus(availability, 200);

    pass("Provider profile, service and availability configured");

    // TEST: Simultaneous booking requests.

    const startAt = futureSlot(72);

    const responses = await Promise.all([
      createBooking(customerA, serviceId, startAt),
      createBooking(customerB, serviceId, startAt),
    ]);

    console.log(
      "Concurrent response statuses:",
      responses.map(response => response.status)
    );

    assert.deepEqual(
      responses.map(response => response.status).sort(),
      [201, 409]
    );

    pass("Concurrent booking protection: one success, one conflict");

    const winner = responses.find(response => response.status === 201);
    const bookingId = winner.body.booking._id;

    const owner = responses[0].status === 201
      ? customerA
      : customerB;

    const otherCustomer = responses[0].status === 201
      ? customerB
      : customerA;

    assert.equal(
      await Booking.countDocuments({ serviceId }),
      1
    );

    assert.equal(
      await SlotReservation.countDocuments({ bookingId }),
      4
    );

    assert.equal(
      await SlotReservation.countDocuments({}),
      4
    );

    pass("Failed transaction leaves no orphan bookings or reservations");

    const originalBooking = await Booking.findById(bookingId);

    assert.ok(
      Math.abs(
        originalBooking.expiresAt.getTime() -
        originalBooking.createdAt.getTime() -
        DAY_MS
      ) < 5000
    );

    pass("Pending request receives a 24-hour expiration deadline");

    // TEST: Ownership enforcement.

    const unauthorized = await updateBooking(
      otherCustomer,
      bookingId,
      "cancel"
    );

    expectStatus(unauthorized, 404);

    pass("Customer cannot modify another customer's booking");

    // TEST: Expiration and reservation release.
    // Simulate elapsed time only in the temporary database.

    await Booking.updateOne(
      { _id: bookingId },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    const history = await client
      .get("/api/bookings/mine")
      .set("Authorization", `Bearer ${owner.token}`);

    expectStatus(history, 200);

    const expired = await Booking.findById(bookingId);

    assert.equal(expired.status, "cancelled");
    assert.equal(
      expired.cancellationReason,
      "pending_request_expired"
    );

    assert.equal(expired.expiresAt, null);

    assert.equal(
      await SlotReservation.countDocuments({ bookingId }),
      0
    );

    pass("Expired pending request is cancelled and releases reservations");

    const rebooked = await createBooking(
      otherCustomer,
      serviceId,
      startAt
    );

    expectStatus(rebooked, 201);

    pass("Expired appointment slot can be booked again");

    // TEST: Cancellation restriction within 24 hours.

    const nearBooking = await createBooking(
      customerA,
      serviceId,
      futureSlot(12)
    );

    expectStatus(nearBooking, 201);

    const nearBookingId = nearBooking.body.booking._id;

    const confirmed = await updateBooking(
      provider,
      nearBookingId,
      "confirm"
    );

    expectStatus(confirmed, 200);
    assert.equal(confirmed.body.booking.status, "confirmed");

    const cancellation = await updateBooking(
      customerA,
      nearBookingId,
      "cancel"
    );

    expectStatus(cancellation, 409);

    const retained = await Booking.findById(nearBookingId);

    assert.equal(retained.status, "confirmed");

    assert.equal(
      await SlotReservation.countDocuments({
        bookingId: nearBookingId,
      }),
      4
    );

    pass("24-hour cancellation restriction preserves confirmed booking");

    console.log(`\nRESULT: ${passed}/10 integration checks passed.`);
  } catch (error) {
    console.error("\nFAIL:", {
      name: error.name,
      code: error.code,
      codeName: error.codeName,
      message: error.message,
    });

    if (error.name === "AssertionError") {
      console.error(error.message);
    }

    process.exitCode = 1;
  } finally {
    try {
      if (
        mongoose.connection.readyState === 1 &&
        mongoose.connection.name === dbName &&
        /^b2t_[a-f0-9]{32}$/.test(dbName)
      ) {
        await mongoose.connection.dropDatabase();
        console.log("Temporary test database removed.");
      }
    } catch (error) {
      console.error("Temporary database cleanup failed:", {
      name: error.name,
      code: error.code,
      codeName: error.codeName,
      message: error.message,
    });
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  }
}

run();
