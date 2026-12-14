const mongoose = require("mongoose");

const slotReservationSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },
    slotStartAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

slotReservationSchema.index(
  { providerId: 1, slotStartAt: 1 },
  { unique: true }
);

slotReservationSchema.index({ bookingId: 1 });

module.exports = mongoose.model(
  "SlotReservation",
  slotReservationSchema
);
