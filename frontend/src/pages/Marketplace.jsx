import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import ServiceCard from "../components/ServiceCard";
import AIRecommendations from "../components/AIRecommendations";

export default function Marketplace() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") || "";
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const query = category
      ? `?category=${encodeURIComponent(category)}`
      : "";

    api(`/services${query}`)
      .then((data) => {
        if (active) setServices(data.services);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [category]);

  function changeCategory(event) {
    setLoading(true);
    setError("");

    setParams(
      event.target.value
        ? { category: event.target.value }
        : {}
    );
  }

  return (
    <section className="section">
      <h1>Explore services</h1>
      <p className="muted">Find a service that fits your needs.</p>

      <AIRecommendations />

      <label className="filter">
        Category
        <select value={category} onChange={changeCategory}>
          <option value="">All categories</option>
          <option value="home-services">Home Services</option>
          <option value="automotive">Automotive</option>
          <option value="education">Education</option>
          <option value="pet-care">Pet Care</option>
        </select>
      </label>

      {loading ? (
        <p role="status">Loading services...</p>
      ) : error ? (
        <p className="error" role="alert">{error}</p>
      ) : services.length === 0 ? (
        <div className="panel">
          No services are currently available in this category.
        </div>
      ) : (
        <div className="card-grid">
          {services.map((service) => (
            <ServiceCard key={service._id} service={service} />
          ))}
        </div>
      )}
    </section>
  );
}
