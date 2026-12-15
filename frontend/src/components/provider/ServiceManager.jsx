import { useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/useAuth";

const emptyForm = {
  title: "",
  category: "home-services",
  description: "",
  price: "",
  durationMinutes: "60",
};

export default function ServiceManager({ services, onChanged }) {
  const { token } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(event) {
    setForm(current => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  function edit(service) {
    setEditing(service._id);

    setForm({
      title: service.title,
      category: service.category,
      description: service.description,
      price: (service.price / 100).toFixed(2),
      durationMinutes: String(service.durationMinutes),
    });

    setError("");
  }

  function reset() {
    setEditing(null);
    setForm(emptyForm);
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      await api(editing ? `/services/${editing}` : "/services", {
        method: editing ? "PATCH" : "POST",
        token,
        body: {
          ...form,
          price: Math.round(Number(form.price) * 100),
          durationMinutes: Number(form.durationMinutes),
        },
      });

      reset();
      await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(service) {
    setBusy(true);
    setError("");

    try {
      await api(`/services/${service._id}`, {
        method: "PATCH",
        token,
        body: { isActive: !service.isActive },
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
      <h2>Manage services</h2>

      <form onSubmit={submit}>
        <h3>{editing ? "Edit service" : "Publish a service"}</h3>

        <label>
          Service title
          <input name="title" value={form.title}
            onChange={update} minLength={3}
            maxLength={100} required />
        </label>

        <label>
          Category
          <select name="category" value={form.category}
            onChange={update}>
            <option value="home-services">Home Services</option>
            <option value="automotive">Automotive</option>
            <option value="education">Education</option>
            <option value="pet-care">Pet Care</option>
          </select>
        </label>

        <label>
          Description
          <textarea name="description" value={form.description}
            onChange={update} minLength={10}
            maxLength={2000} rows={4} required />
        </label>

        <div className="form-grid">
          <label>
            Price ($)
            <input name="price" type="number" min="0"
              step="0.01" value={form.price}
              onChange={update} required />
          </label>

          <label>
            Duration (minutes)
            <input name="durationMinutes" type="number"
              min="15" max="480" step="15"
              value={form.durationMinutes}
              onChange={update} required />
          </label>
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        <div className="actions">
          <button disabled={busy}>
            {busy ? "Saving..." : editing ? "Save changes" : "Publish service"}
          </button>

          {editing && (
            <button type="button" className="secondary"
              onClick={reset} disabled={busy}>
              Cancel editing
            </button>
          )}
        </div>
      </form>

      <h3>Your services ({services.length})</h3>

      {services.length === 0 && <p>No services published yet.</p>}

      <div className="dashboard-list">
        {services.map(service => (
          <article className="list-item" key={service._id}>
            <div>
              <span className="tag">
                {service.isActive ? "Active" : "Inactive"}
              </span>
              <h3>{service.title}</h3>
              <p>
                ${(service.price / 100).toFixed(2)}
                {" · "}{service.durationMinutes} minutes
              </p>
            </div>

            <div className="actions">
              <button disabled={busy} onClick={() => edit(service)}>
                Edit
              </button>

              <button disabled={busy} className="secondary"
                onClick={() => toggle(service)}>
                {service.isActive ? "Deactivate" : "Reactivate"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
