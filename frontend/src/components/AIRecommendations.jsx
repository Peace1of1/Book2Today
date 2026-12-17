import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { api } from "../services/api";
import ServiceCard from "./ServiceCard";

export default function AIRecommendations() {
  const { user, token } = useAuth();

  const [query, setQuery] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setMessage("");
    setRecommendations([]);

    if (query.trim().length < 3 || query.length > 500) {
      setError("Describe your needs in 3 to 500 characters.");
      return;
    }

    setLoading(true);

    try {
      const data = await api("/ai/recommendations", {
        method: "POST",
        token,
        body: { query: query.trim() },
      });

      setRecommendations(data.recommendations || []);
      setMessage(data.message || "");
    } catch (err) {
      setError(err.message || "AI recommendations are unavailable.");
    } finally {
      setLoading(false);
    }
  }

  if (user?.role === "provider") return null;

  return (
    <section className="panel ai-panel">
      <span className="tag">AI-powered discovery</span>

      <h2>Find the right service with AI</h2>

      <p className="muted">
        Describe what you need, and we'll recommend relevant
        services from our marketplace.
      </p>

      {!user ? (
        <div className="notice">
          <Link to="/login">Log in</Link> or{" "}
          <Link to="/register">create a customer account</Link>{" "}
          to receive AI recommendations.
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit}>
            <label htmlFor="ai-query">
              What can we help you with?
            </label>

            <textarea
              id="ai-query"
              rows={3}
              maxLength={500}
              minLength={3}
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="I need someone to clean my apartment for under $100."
              disabled={loading}
              required
            />

            <div className="ai-form-meta">
              <small className="muted">
                Avoid including personal or sensitive information.
              </small>

              <small className="muted">
                {query.length}/500
              </small>
            </div>

            <button type="submit" disabled={loading}>
              {loading
                ? "Finding matching services..."
                : "Find services with AI"}
            </button>
          </form>

          <div aria-live="polite" aria-busy={loading}>
            {loading && (
              <p className="muted">
                Analyzing your request and available services...
              </p>
            )}

            {error && (
              <p className="error" role="alert">{error}</p>
            )}

            {message && (
              <p className="notice">{message}</p>
            )}

            {recommendations.length > 0 && (
              <div className="ai-results">
                <h3>Recommended services</h3>

                <div className="card-grid">
                  {recommendations.map(service => (
                    <ServiceCard
                      key={service._id}
                      service={service}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <small className="muted">
        AI recommendations may not always be accurate.
        Review service details and availability before booking.
      </small>
    </section>
  );
}
