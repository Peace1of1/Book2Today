import { useEffect, useState } from "react";
import { api } from "../services/api";
import { useAuth } from "../context/useAuth";

export default function BookingManager({ bookings, onChanged }) {
  const { user, token } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);


  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => clearInterval(timer);
  }, []);

  const provider = user.role === "provider";

  async function update(booking, action) {
    let reason = "";

    if (action === "cancel") {
      if (provider) {
        reason = window.prompt("Reason for cancellation:");

        if (!reason?.trim()) return;
      } else if (!window.confirm("Cancel this appointment?")) {
        return;
      }
    }

    setBusy(true);
    setError("");

    try {
      await api(`/bookings/${booking._id}`, {
        method: "PATCH",
        token,
        body: { action, reason },
      });

      await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>{provider ? "Appointment requests" : "My appointments"}</h2>

      {error && <p className="error" role="alert">{error}</p>}

      {bookings.length === 0 && <p>No appointments yet.</p>}

      <div className="dashboard-list">
        {bookings.map(booking => {
          const canCancel = booking.status === "pending" ||
            (booking.status === "confirmed" &&
              (provider ||
                new Date(booking.startAt).getTime() - now >= 86400000));

          return (
            <article className="list-item" key={booking._id}>
              <div>
                <span className={`status status-${booking.status}`}>
                  {booking.status}
                </span>

                <h3>{booking.serviceSnapshot.title}</h3>

                <p>{new Date(booking.startAt).toLocaleString()}</p>

                <p>
                  ${(booking.serviceSnapshot.price / 100).toFixed(2)}
                  {" · "}{booking.serviceSnapshot.durationMinutes} minutes
                </p>

                {booking.customerNotes && (
                  <p>Notes: {booking.customerNotes}</p>
                )}

                {booking.cancellationReason && (
                  <p>Reason: {booking.cancellationReason}</p>
                )}
              </div>

              <div className="actions">
                {provider && booking.status === "pending" && (
                  <>
                    <button disabled={busy}
                      onClick={() => update(booking, "confirm")}>
                      Confirm
                    </button>

                    <button disabled={busy} className="secondary"
                      onClick={() => update(booking, "reject")}>
                      Reject
                    </button>
                  </>
                )}

                {canCancel && (
                  <button disabled={busy} className="secondary"
                    onClick={() => update(booking, "cancel")}>
                    Cancel
                  </button>
                )}

                {provider && booking.status === "confirmed" &&
                  new Date(booking.endAt).getTime() <= now && (
                    <button disabled={busy}
                      onClick={() => update(booking, "complete")}>
                      Complete
                    </button>
                  )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
