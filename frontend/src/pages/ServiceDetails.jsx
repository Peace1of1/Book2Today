import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/useAuth";

const weekdays = [
  "Sunday", "Monday", "Tuesday", "Wednesday",
  "Thursday", "Friday", "Saturday",
];

export default function ServiceDetails() {
  const { id } = useParams();
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [service, setService] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [startAt, setStartAt] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const data = await api(`/services/${id}`);

        const schedule = await api(
          `/availability/${data.service.providerId}`
        );

        if (!active) return;

        setService(data.service);
        setAvailability(schedule.availability);
      } catch (err) {
        if (active) setLoadError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => { active = false; };
  }, [id]);

  async function submit(event) {
    event.preventDefault();
    setError("");

    const selected = new Date(startAt);

    if (!Number.isFinite(selected.getTime()) ||
        selected.getTime() <= Date.now()) {
      setError("Please select a future appointment time.");
      return;
    }

    if (selected.getTime() % 900000 !== 0) {
      setError("Select a time in 15-minute increments.");
      return;
    }

    setBusy(true);

    try {
      await api("/bookings", {
        method: "POST",
        token,
        body: {
          serviceId: service._id,
          startAt: selected.toISOString(),
          customerNotes,
        },
      });

      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p role="status">Loading service...</p>;

  if (loadError) {
    return <p className="error" role="alert">{loadError}</p>;
  }

  if (!service) return <p>Service not found.</p>;

  const schedule = availability?.weeklySchedule || [];

  return (
    <section className="section">
      <Link to="/services">Back to services</Link>

      <div className="booking-layout">
        <div className="panel">
          <span className="tag">
            {service.category.replaceAll("-", " ")}
          </span>

          <h1>{service.title}</h1>
          <p>{service.description}</p>

          <h2>${(service.price / 100).toFixed(2)}</h2>
          <p>{service.durationMinutes} minutes</p>

          <hr />

          <h2>Provider business hours</h2>

          {schedule.length === 0 ? (
            <p>No appointment availability configured.</p>
          ) : (
            <>
              <p className="muted">
                Time zone: {availability.timezone}
              </p>

              <div className="business-hours">
                {weekdays.map((day, index) => {
                  const hours = schedule.find(
                    item => item.dayOfWeek === index
                  );

                  return (
                    <div key={day} className="hours-row">
                      <strong>{day}</strong>
                      <span>
                        {hours
                          ? `${hours.startTime} - ${hours.endTime}`
                          : "Closed"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="panel">
          <h2>Request an appointment</h2>

          <p className="muted">
            Appointments require provider confirmation.
          </p>

          {!user ? (
            <Link to="/login">Log in to book an appointment</Link>
          ) : user.role !== "customer" ? (
            <p>Only customer accounts can request appointments.</p>
          ) : schedule.length === 0 ? (
            <p>This provider is not accepting appointments yet.</p>
          ) : (
            <form onSubmit={submit}>
              <label>
                Appointment date and time
                <input
                  type="datetime-local"
                  step="900"
                  value={startAt}
                  onChange={event => setStartAt(event.target.value)}
                  required
                />
              </label>

              <p className="muted">
                Enter the appointment time in your device's local
                time zone. Business hours are displayed in the
                provider's time zone.
              </p>

              <label>
                Appointment notes (optional)
                <textarea
                  rows={4}
                  maxLength={500}
                  value={customerNotes}
                  onChange={event => setCustomerNotes(event.target.value)}
                />
              </label>

              <div className="notice">
                Requests expire if not confirmed within 24 hours
                or before the appointment starts, whichever comes first.
                Confirmed appointments must be cancelled at least
                24 hours before their scheduled start.
              </div>

              {error && (
                <p className="error" role="alert">{error}</p>
              )}

              <button disabled={busy}>
                {busy ? "Submitting..." : "Request appointment"}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
