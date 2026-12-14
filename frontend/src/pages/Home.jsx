import { Link } from "react-router-dom";

const categories = [
  ["Home Services", "home-services", "Find help for your home."],
  ["Automotive", "automotive", "Keep your vehicle moving."],
  ["Education", "education", "Learn something new."],
  ["Pet Care", "pet-care", "Care for your companions."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">DISCOVER. CONNECT. BOOK.</p>

        <h1>Find the right service.<br />Book with confidence.</h1>

        <p>
          Discover service providers, explore available services,
          and manage your appointments in one place.
        </p>

        <div className="actions">
          <Link className="button" to="/services">
            Explore Services
          </Link>

          <Link className="button secondary" to="/register">
            Join as a Provider
          </Link>
        </div>
      </section>

      <section className="section">
        <h2>Explore by category</h2>

        <div className="card-grid">
          {categories.map(([name, value, description]) => (
            <Link
              key={value}
              className="panel category-card"
              to={`/services?category=${value}`}
            >
              <h3>{name}</h3>
              <p>{description}</p>
              <span>Explore services →</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
