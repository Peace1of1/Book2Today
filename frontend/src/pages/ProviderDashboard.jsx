import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/useAuth";
import { api } from "../services/api";

import ProviderProfile from "../components/provider/ProviderProfile";
import ServiceManager from "../components/provider/ServiceManager";
import AvailabilityManager from "../components/provider/AvailabilityManager";
import BookingManager from "../components/BookingManager";

export default function ProviderDashboard() {
  const { user, token } = useAuth();

  const [profile, setProfile] = useState(null);
  const [services, setServices] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("profile");

  const loadServices = useCallback(async () => {
    const data = await api("/services/mine", { token });
    setServices(data.services);
  }, [token]);

  const loadBookings = useCallback(async () => {
    const data = await api("/bookings/mine", { token });
    setBookings(data.bookings);
  }, [token]);

  useEffect(() => {
    let active = true;

    Promise.all([
      api("/providers/profile", { token }).catch(err => {
        if (err.status === 404) return { profile: null };
        throw err;
      }),
      api("/services/mine", { token }),
      api("/availability/mine", { token }),
      api("/bookings/mine", { token }),
    ])
      .then(([profileData, serviceData, availabilityData, bookingData]) => {
        if (!active) return;

        setProfile(profileData.profile);
        setServices(serviceData.services);
        setAvailability(availabilityData.availability);
        setBookings(bookingData.bookings);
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
  if (error) return <p className="error" role="alert">{error}</p>;

  return (
    <section className="section">
      <p className="muted">PROVIDER DASHBOARD</p>
      <h1>Welcome, {user.name}</h1>

      <div className="dashboard-stats">
        <div className="panel">
          <span className="muted">Published services</span>
          <h2>{services.filter(service => service.isActive).length}</h2>
        </div>

        <div className="panel">
          <span className="muted">Pending requests</span>
          <h2>{bookings.filter(booking => booking.status === "pending").length}</h2>
        </div>

        <div className="panel">
          <span className="muted">Confirmed appointments</span>
          <h2>{bookings.filter(booking => booking.status === "confirmed").length}</h2>
        </div>
      </div>

      {!profile && (
        <p className="notice">
          Create your business profile before publishing services
          or configuring availability.
        </p>
      )}

      <div className="dashboard-tabs">
        {[
          ["profile", "Business profile"],
          ["services", "Services"],
          ["availability", "Availability"],
          ["bookings", "Appointments"],
        ].map(([value, label]) => (
          <button key={value}
            className={tab === value ? "" : "secondary"}
            aria-pressed={tab === value}
            disabled={!profile && value !== "profile"}
            onClick={() => setTab(value)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <ProviderProfile profile={profile} onSaved={setProfile} />
      )}

      {tab === "services" && (
        <ServiceManager services={services} onChanged={loadServices} />
      )}

      {tab === "availability" && (
        <AvailabilityManager availability={availability} onSaved={setAvailability} />
      )}

      {tab === "bookings" && (
        <BookingManager bookings={bookings} onChanged={loadBookings} />
      )}
    </section>
  );
}
