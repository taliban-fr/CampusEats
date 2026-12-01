import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import Field from "../../components/common/Field";
import { useAuth } from "../../hooks/useAuth";
import { errorMessage } from "../../services/api";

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
      await login(form.email, form.password);   // the <Navigate> above takes over once user is set
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="container py-5">
      <div className="auth-card mx-auto">
        <h1 className="h3 mb-1">Welcome back</h1>
        <p className="text-muted">Log in to order and follow your meals.</p>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        <form onSubmit={onSubmit}>
          <Field id="email" label="Email" type="email" autoComplete="email"
                 value={form.email} onChange={set("email")} required />
          <Field id="password" label="Password" type="password" autoComplete="current-password"
                 value={form.password} onChange={set("password")} required />
          <button className="btn btn-ce w-100" disabled={busy}>
            {busy ? "Logging in..." : "Log in"}
          </button>
        </form>

        <p className="text-center mt-3 mb-0">
          New here? <Link to="/register" state={location.state}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}