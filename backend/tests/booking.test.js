const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const SlotReservation = require("../src/models/SlotReservation");

const {
  isWithinAvailability,
  buildReservations,
} = require("../src/services/bookingService");

const availability = {
  timezone: "America/New_York",
  weeklySchedule: [
    {
      dayOfWeek: 1,
      startTime: "09:00",
      endTime: "17:00",
    },
  ],
};

describe("Booking Rules", () => {
  it("accepts appointments within business hours", () => {
    assert.equal(
      isWithinAvailability(
        new Date("2026-12-21T15:00:00Z"),
        new Date("2026-12-21T16:00:00Z"),
        availability
      ),
      true
    );
  });

  it("rejects appointments outside business hours", () => {
    assert.equal(
      isWithinAvailability(
        new Date("2026-12-21T23:00:00Z"),
        new Date("2026-12-22T00:00:00Z"),
        availability
      ),
      false
    );
  });

  it("rejects appointments extending past closing time", () => {
    assert.equal(
      isWithinAvailability(
        new Date("2026-12-21T21:30:00Z"),
        new Date("2026-12-21T22:30:00Z"),
        availability
      ),
      false
    );
  });

  it("rejects appointments on unavailable days", () => {
    assert.equal(
      isWithinAvailability(
        new Date("2026-12-22T15:00:00Z"),
        new Date("2026-12-22T16:00:00Z"),
        availability
      ),
      false
    );
  });

  it("rejects bookings without configured availability", () => {
    assert.equal(
      isWithinAvailability(
        new Date("2026-12-21T15:00:00Z"),
        new Date("2026-12-21T16:00:00Z"),
        null
      ),
      false
    );
  });

  it("creates four reservations for a one-hour booking", () => {
    const booking = {
      _id: new mongoose.Types.ObjectId(),
      providerId: new mongoose.Types.ObjectId(),
      startAt: new Date("2026-12-21T15:00:00Z"),
      endAt: new Date("2026-12-21T16:00:00Z"),
    };

    const reservations = buildReservations(booking);

    assert.equal(reservations.length, 4);

    reservations.forEach((slot, index) => {
      assert.equal(slot.bookingId, booking._id);
      assert.equal(slot.providerId, booking.providerId);

      assert.equal(
        slot.slotStartAt.getTime(),
        booking.startAt.getTime() + index * 900000
      );
    });
  });

  it("declares a unique provider and appointment slot index", () => {
    assert.ok(
      SlotReservation.schema.indexes().some(
        ([fields, options]) =>
          fields.providerId === 1 &&
          fields.slotStartAt === 1 &&
          options.unique === true
      )
    );
  });
});
