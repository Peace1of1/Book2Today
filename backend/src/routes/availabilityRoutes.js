const express = require("express");
const mongoose = require("mongoose");
const Availability = require("../models/Availability");
const ProviderProfile = require("../models/ProviderProfile");
const { authenticate, requireRole } = require("../middleware/authenticate");

const router = express.Router();

router.get("/mine", authenticate, requireRole("provider"), async (req, res) => {
  const availability = await Availability.findOne({
    providerId: req.user._id,
  });

  res.json({ availability });
});

router.put("/mine", authenticate, requireRole("provider"), async (req, res) => {
  const { weeklySchedule, timezone = "America/New_York" } = req.body || {};

  if (!Array.isArray(weeklySchedule) || weeklySchedule.length > 7) {
    return res.status(400).json({ message: "Invalid weekly schedule." });
  }

  if (typeof timezone !== "string") {
    return res.status(400).json({ message: "Invalid timezone." });
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  } catch {
    return res.status(400).json({ message: "Invalid timezone." });
  }

  const days = new Set();
  const schedule = [];

  for (const entry of weeklySchedule) {
    if (!entry || typeof entry !== "object") {
      return res.status(400).json({ message: "Invalid schedule entry." });
    }

    const { dayOfWeek, startTime, endTime } = entry;

    if (
      !Number.isInteger(dayOfWeek) ||
      dayOfWeek < 0 ||
      dayOfWeek > 6 ||
      days.has(dayOfWeek) ||
      typeof startTime !== "string" ||
      typeof endTime !== "string" ||
      !/^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/.test(startTime) ||
      !/^(?:(?:[01]\d|2[0-3]):(?:00|15|30|45)|24:00)$/.test(endTime) ||
      startTime >= endTime
    ) {
      return res.status(400).json({ message: "Invalid business hours." });
    }

    days.add(dayOfWeek);
    schedule.push({ dayOfWeek, startTime, endTime });
  }

  const profile = await ProviderProfile.findOne({
    userId: req.user._id,
  });

  if (!profile) {
    return res.status(400).json({
      message: "Create a provider profile first.",
    });
  }

  const availability = await Availability.findOneAndUpdate(
    { providerId: req.user._id },
    { $set: { weeklySchedule: schedule, timezone } },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  );

  res.json({ availability });
});

router.get("/:providerId", async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.providerId)) {
    return res.status(400).json({ message: "Invalid provider ID." });
  }

  const availability = await Availability.findOne({
    providerId: req.params.providerId,
  });

  res.json({ availability });
});

module.exports = router;
