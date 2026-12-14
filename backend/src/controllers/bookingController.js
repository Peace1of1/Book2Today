const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Service = require("../models/Service");
const Availability = require("../models/Availability");
const SlotReservation = require("../models/SlotReservation");

const {
  SLOT_MS,
  DAY_MS,
  isWithinAvailability,
  buildReservations,
  expirePendingBookings,
} = require("../services/bookingService");

function bookingError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function createBooking(req, res, next) {
  const { serviceId, startAt, customerNotes = "" } = req.body || {};

  if (
    !mongoose.isObjectIdOrHexString(serviceId) ||
    typeof startAt !== "string" ||
    !/(?:Z|[+-]\d{2}:\d{2})$/i.test(startAt) ||
    typeof customerNotes !== "string" ||
    customerNotes.length > 500
  ) {
    return res.status(400).json({ message: "Invalid booking information." });
  }

  const start = new Date(startAt);

  if (
    !Number.isFinite(start.getTime()) ||
    start.getTime() <= Date.now() ||
    start.getTime() % SLOT_MS !== 0
  ) {
    return res.status(400).json({
      message: "Choose a future time in 15-minute increments.",
    });
  }

  try {
    const booking = await mongoose.connection.transaction(async (session) => {
      const service = await Service.findOne({
        _id: serviceId,
        isActive: true,
      }).session(session);

      if (!service) {
        throw bookingError(404, "Service not found.");
      }

      const end = new Date(
        start.getTime() + service.durationMinutes * 60000
      );

      const availability = await Availability.findOne({
        providerId: service.providerId,
      }).session(session);

      if (!isWithinAvailability(start, end, availability)) {
        throw bookingError(400, "Appointment is outside business hours.");
      }

      await expirePendingBookings(
        { providerId: service.providerId },
        session
      );

      const [created] = await Booking.create(
        [{
          customerId: req.user._id,
          providerId: service.providerId,
          serviceId: service._id,
          serviceSnapshot: {
            title: service.title,
            price: service.price,
            durationMinutes: service.durationMinutes,
          },
          startAt: start,
          endAt: end,
          status: "pending",
          expiresAt: new Date(
            Math.min(Date.now() + DAY_MS, start.getTime())
          ),
          customerNotes: customerNotes.trim(),
        }],
        { session }
      );

      await SlotReservation.insertMany(
        buildReservations(created),
        { session }
      );

      return created;
    });

    return res.status(201).json({ booking });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This appointment time is already reserved.",
      });
    }

    return next(error);
  }
}

async function listBookings(req, res, next) {
  try {
    const filter = req.user.role === "provider"
      ? { providerId: req.user._id }
      : { customerId: req.user._id };

    await mongoose.connection.transaction(async (session) => {
      await expirePendingBookings(filter, session);
    });

    const bookings = await Booking.find(filter)
      .sort({ startAt: -1 })
      .limit(100);

    return res.json({ bookings });
  } catch (error) {
    return next(error);
  }
}

async function updateBooking(req, res, next) {
  const { action, reason = "" } = req.body || {};

  if (
    !mongoose.isObjectIdOrHexString(req.params.id) ||
    !["confirm", "reject", "cancel", "complete"].includes(action) ||
    typeof reason !== "string" ||
    reason.length > 500
  ) {
    return res.status(400).json({ message: "Invalid booking update." });
  }

  const provider = req.user.role === "provider";

  if (!provider && action !== "cancel") {
    return res.status(403).json({ message: "Action not permitted." });
  }

  const filter = {
    _id: req.params.id,
    [provider ? "providerId" : "customerId"]: req.user._id,
  };

  try {
    // Commit expiration separately so a rejected action cannot undo it.
    await mongoose.connection.transaction(async (session) => {
      await expirePendingBookings(filter, session);
    });

    const booking = await mongoose.connection.transaction(async (session) => {
      const current = await Booking.findOne(filter).session(session);

      if (!current) {
        throw bookingError(404, "Booking not found.");
      }

      const now = Date.now();

      if (
        current.status === "pending" &&
        current.expiresAt &&
        current.expiresAt.getTime() <= now
      ) {
        throw bookingError(409, "Booking request has expired.");
      }

      switch (action) {
        case "confirm":
          if (
            current.status !== "pending" ||
            current.startAt.getTime() <= now
          ) {
            throw bookingError(409, "Booking cannot be confirmed.");
          }
          current.status = "confirmed";
          break;

        case "reject":
          if (current.status !== "pending") {
            throw bookingError(409, "Booking cannot be rejected.");
          }
          current.status = "rejected";
          break;

        case "cancel":
          if (!["pending", "confirmed"].includes(current.status)) {
            throw bookingError(409, "Booking cannot be cancelled.");
          }

          if (
            !provider &&
            current.status === "confirmed" &&
            current.startAt.getTime() - now < DAY_MS
          ) {
            throw bookingError(
              409,
              "Contact the provider to cancel within 24 hours."
            );
          }

          if (provider && !reason.trim()) {
            throw bookingError(400, "Provide a cancellation reason.");
          }

          current.status = "cancelled";
          current.cancellationReason = reason.trim() ||
            "cancelled_by_customer";
          break;

        case "complete":
          if (
            current.status !== "confirmed" ||
            current.endAt.getTime() > now
          ) {
            throw bookingError(409, "Appointment cannot be completed yet.");
          }
          current.status = "completed";
          break;
      }

      current.expiresAt = null;

      await current.save({ session });

      if (["rejected", "cancelled", "completed"].includes(current.status)) {
        await SlotReservation.deleteMany(
          { bookingId: current._id },
          { session }
        );
      }

      return current;
    });

    return res.json({ booking });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createBooking,
  listBookings,
  updateBooking,
};
