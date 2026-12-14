const mongoose = require("mongoose");

const daySchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
      validate: Number.isInteger,
    },
    startTime: {
      type: String,
      required: true,
      match: /^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/,
    },
    endTime: {
      type: String,
      required: true,
      match: /^(?:(?:[01]\d|2[0-3]):(?:00|15|30|45)|24:00)$/,
    },
  },
  { _id: false }
);

const availabilitySchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      immutable: true,
    },
    timezone: {
      type: String,
      required: true,
      default: "America/New_York",
    },
    weeklySchedule: {
      type: [daySchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "Availability",
  availabilitySchema
);
