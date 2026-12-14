import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AuthPage({ registering = false }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "customer",
  });

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      if (registering) {
        await register(form);
      } else {
        await login({
          email: form.email,
          password: form.password,
        });
      }

      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card panel">
      <h1>{registering ? "Create your account" : "Welcome back"}</h1>

      <p className="muted">
        {registering
          ? "Discover services or grow your business."
          : "Log in to manage your appointments."}
      </p>

      <form onSubmit={submit}>
        {registering && (
          <label>
            Full name
            <input
              name="name"
              value={form.name}
              onChange={update}
              minLength={2}
              maxLength={80}
              required
            />
          </label>
        )}

        <label>
          Email address
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={update}
            autoComplete="email"
            required
          />
        </label>

        <label>
          Password
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={update}
            minLength={registering ? 12 : undefined}
            maxLength={128}
            autoComplete={
              registering ? "new-password" : "current-password"
            }
            required
          />
        </label>

        {registering && (
          <label>
            Account type
            <select name="role" value={form.role} onChange={update}>
              <option value="customer">Customer</option>
              <option value="provider">Service provider</option>
            </select>
          </label>
        )}

        {error && <p className="error" role="alert">{error}</p>}

        <button disabled={busy} type="submit">
          {busy
            ? "Please wait..."
            : registering
              ? "Create account"
              : "Log in"}
        </button>
      </form>

      <p>
        {registering ? "Already registered? " : "New to Book2Today? "}
        <Link to={registering ? "/login" : "/register"}>
          {registering ? "Log in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
