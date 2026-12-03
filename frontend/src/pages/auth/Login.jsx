import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import Field from "../../components/common/Field";
import { useAuth } from "../../hooks/useAuth";
import { errorMessage } from "../../services/api";
import AuthShell from "./AuthShell";

export default function Login() {
  const { user, loading, login } = useAuth();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/";

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (loading) return null;
  if (user) return <Navigate to={from} replace />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(form.email, form.password);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to order and follow your meals.">
      {error && <div className="alert alert-danger py-2 small" role="alert">{error}</div>}

      <form onSubmit={onSubmit}>
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@students.dkut.ac.ke"
          value={form.email}
          onChange={set("email")}
          required
        />

        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={set("password")}
          required
        />

        <button className="btn btn-ce w-100 py-2 mt-2 fw-bold" disabled={busy}>
          {busy ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="text-center text-muted small mt-4 mb-0">
        New here?{" "}
        <Link to="/register" state={location.state} className="auth-link">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}