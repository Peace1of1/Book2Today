import { Link } from "react-router-dom";

export default function ServiceCard({ service }) {
  return (
    <article className="panel service-card">
      <span className="tag">{service.category.replaceAll("-", " ")}</span>

      <h3>{service.title}</h3>
      <p>{service.description}</p>

      <div className="service-meta">
        <strong>${(service.price / 100).toFixed(2)}</strong>
        <span>{service.durationMinutes} minutes</span>
      </div>

      <Link className="button" to={`/services/${service._id}`}>
        View service
      </Link>
    </article>
  );
}
