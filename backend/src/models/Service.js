const mongoose = require("mongoose");

const SERVICE_CATEGORIES = [
  "home-services",
  "automotive",
  "education",
  "pet-care",
];

const serviceSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100,
    },

    category: {
      type: String,
      required: true,
      enum: SERVICE_CATEGORIES,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Price must be an integer in cents.",
      },
    },

    durationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 480,
      validate: {
        validator: (value) =>
          Number.isInteger(value) && value % 15 === 0,
        message: "Duration must use 15-minute increments.",
      },
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

serviceSchema.index({ providerId: 1, isActive: 1 });
serviceSchema.index({ isActive: 1, category: 1 });

module.exports = mongoose.model("Service", serviceSchema);
module.exports.SERVICE_CATEGORIES = SERVICE_CATEGORIES;
