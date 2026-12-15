import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { api } from "../services/api";
import BookingManager from "../components/BookingManager";

export default function CustomerDashboard() {
  const { user, token } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    const data = await api("/bookings/mine", { token });
    setBookings(data.bookings);
  }, [token]);

  useEffect(() => {
    let active = true;

    api("/bookings/mine", { token })
      .then(data => {
        if (active) setBookings(data.bookings);
      })
      .catch(err => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [token]);

  if (loading) return <p role="status">Loading dashboard...</p>;

  if (error) {
    return <p className="error" role="alert">{error}</p>;
  }

  return (
    <section className="section">
      <p className="muted">CUSTOMER DASHBOARD</p>
      <h1>Welcome, {user.name}</h1>

      <Link to="/services">Explore available services</Link>

      <div className="dashboard-stats">
        <div className="panel">
          <span className="muted">Pending requests</span>
          <h2>
            {bookings.filter(item => item.status === "pending").length}
          </h2>
        </div>

        <div className="panel">
          <span className="muted">Confirmed appointments</span>
          <h2>
            {bookings.filter(item => item.status === "confirmed").length}
          </h2>
        </div>

        <div className="panel">
          <span className="muted">Completed appointments</span>
          <h2>
            {bookings.filter(item => item.status === "completed").length}
          </h2>
        </div>
      </div>

      <BookingManager
        bookings={bookings}
        onChanged={loadBookings}
      />
    </section>
  );
}
