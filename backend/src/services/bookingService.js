const Booking = require("../models/Booking");
const SlotReservation = require("../models/SlotReservation");

const SLOT_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function isWithinAvailability(startAt, endAt, availability) {
  if (!availability || endAt <= startAt) return false;

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: availability.timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  for (
    let time = startAt.getTime();
    time < endAt.getTime();
    time += SLOT_MS
  ) {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(time))
        .map(({ type, value }) => [type, value])
    );

    const dayOfWeek = weekdays.indexOf(parts.weekday);
    const localTime = `${parts.hour}:${parts.minute}`;

    const allowed = availability.weeklySchedule.some(
      (day) =>
        day.dayOfWeek === dayOfWeek &&
        localTime >= day.startTime &&
        localTime < day.endTime
    );

    if (!allowed) return false;
  }

  return true;
}

function buildReservations(booking) {
  const reservations = [];

  for (
    let time = booking.startAt.getTime();
    time < booking.endAt.getTime();
    time += SLOT_MS
  ) {
    reservations.push({
      providerId: booking.providerId,
      bookingId: booking._id,
      slotStartAt: new Date(time),
    });
  }

  return reservations;
}

async function expirePendingBookings(filter, session) {
  const expired = await Booking.find({
    ...filter,
    status: "pending",
    expiresAt: { $lte: new Date() },
  }).select("_id").session(session);

  if (!expired.length) return;

  const ids = expired.map((booking) => booking._id);

  await Booking.updateMany(
    { _id: { $in: ids }, status: "pending" },
    {
      $set: {
        status: "cancelled",
        cancellationReason: "pending_request_expired",
        expiresAt: null,
      },
    },
    { session }
  );

  await SlotReservation.deleteMany(
    { bookingId: { $in: ids } },
    { session }
  );
}

module.exports = {
  SLOT_MS,
  DAY_MS,
  isWithinAvailability,
  buildReservations,
  expirePendingBookings,
};
