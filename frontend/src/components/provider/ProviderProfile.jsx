import { useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/useAuth";

export default function ProviderProfile({ profile, onSaved }) {
  const { token } = useAuth();

  const [form, setForm] = useState({
    businessName: profile?.businessName || "",
    description: profile?.description || "",
    location: profile?.location || "",
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function update(event) {
    setForm(current => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const data = await api("/providers/profile", {
        method: profile ? "PATCH" : "POST",
        token,
        body: form,
      });

      onSaved(data.profile);
      setSuccess("Business profile saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Business profile</h2>

      <form onSubmit={submit}>
        <label>
          Business name
          <input
            name="businessName"
            value={form.businessName}
            onChange={update}
            minLength={2}
            maxLength={100}
            required
          />
        </label>

        <label>
          Business description
          <textarea
            name="description"
            value={form.description}
            onChange={update}
            maxLength={1000}
            rows={4}
          />
        </label>

        <label>
          Location
          <input
            name="location"
            value={form.location}
            onChange={update}
            maxLength={200}
            required
          />
        </label>

        {error && <p className="error" role="alert">{error}</p>}
        {success && <p className="success" role="status">{success}</p>}

        <button disabled={busy}>
          {busy ? "Saving..." : "Save business profile"}
        </button>
      </form>
    </section>
  );
}
