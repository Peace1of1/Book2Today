import { useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/useAuth";

const weekdays = [
  "Sunday", "Monday", "Tuesday", "Wednesday",
  "Thursday", "Friday", "Saturday",
];

const times = Array.from({ length: 97 }, (_, i) => {
  const hour = String(Math.floor(i / 4)).padStart(2, "0");
  const minute = String((i % 4) * 15).padStart(2, "0");
  return `${hour}:${minute}`;
});

export default function AvailabilityManager({ availability, onSaved }) {
  const { token } = useAuth();

  const [timezone, setTimezone] = useState(
    availability?.timezone || "America/New_York"
  );

  const [days, setDays] = useState(
    weekdays.map((name, dayOfWeek) => {
      const existing = availability?.weeklySchedule?.find(
        day => day.dayOfWeek === dayOfWeek
      );

      return {
        name,
        dayOfWeek,
        enabled: Boolean(existing),
        startTime: existing?.startTime || "09:00",
        endTime: existing?.endTime || "17:00",
      };
    })
  );

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  function update(index, field, value) {
    setDays(current => current.map((day, i) =>
      i === index ? { ...day, [field]: value } : day
    ));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const data = await api("/availability/mine", {
        method: "PUT",
        token,
        body: {
          timezone,
          weeklySchedule: days
            .filter(day => day.enabled)
            .map(({ dayOfWeek, startTime, endTime }) => ({
              dayOfWeek, startTime, endTime,
            })),
        },
      });

      onSaved(data.availability);
      setSuccess("Availability saved successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Weekly availability</h2>
      <p className="muted">Choose when customers can request appointments.</p>

      <form onSubmit={submit}>
        <label>
          Time zone
          <select value={timezone}
            onChange={event => setTimezone(event.target.value)}>
            {[...new Set([
              timezone,
              "America/New_York",
              "America/Chicago",
              "America/Denver",
              "America/Los_Angeles",
              "America/Phoenix",
              "America/Anchorage",
              "Pacific/Honolulu",
            ])].map(zone => (
              <option key={zone} value={zone}>{zone}</option>
            ))}
          </select>
        </label>

        {days.map((day, index) => (
          <div className="schedule-row" key={day.dayOfWeek}>
            <label className="checkbox-label">
              <input type="checkbox" checked={day.enabled}
                onChange={event =>
                  update(index, "enabled", event.target.checked)
                } />
              {day.name}
            </label>

            <select aria-label={`${day.name} opening time`}
              disabled={!day.enabled} value={day.startTime}
              onChange={event =>
                update(index, "startTime", event.target.value)
              }>
              {times.slice(0, -1).map(time => (
                <option key={time}>{time}</option>
              ))}
            </select>

            <select aria-label={`${day.name} closing time`}
              disabled={!day.enabled} value={day.endTime}
              onChange={event =>
                update(index, "endTime", event.target.value)
              }>
              {times.slice(1).map(time => (
                <option key={time}>{time}</option>
              ))}
            </select>
          </div>
        ))}

        {error && <p className="error" role="alert">{error}</p>}
        {success && <p className="success" role="status">{success}</p>}

        <button disabled={busy}>
          {busy ? "Saving..." : "Save availability"}
        </button>
      </form>
    </section>
  );
}
