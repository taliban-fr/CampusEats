import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import Field from "../../components/common/Field";
import { useAuth } from "../../hooks/useAuth";
import { errorMessage } from "../../services/api";

const empty = {
  first_name: "", last_name: "", email: "", phone: "",
  customer_type: "student", institution_id: "", password: "", confirm: "",
};

export default function Register() {
  const { user, loading, register } = useAuth();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/";

  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (loading) return null;
  if (user) return <Navigate to={from} replace />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const err = (key) => errors[key]?.[0];
  const formError = err("non_field_errors") || errors.detail;

  async function onSubmit(e) {
    e.preventDefault();
    setErrors({});
    if (form.password !== form.confirm) {
      setErrors({ confirm: ["Passwords do not match."] });
      return;
    }
    setBusy(true);
    try {
      const { confirm: _confirm, ...payload } = form;
      await register(payload);
    } catch (e2) {
      const data = e2.response?.data;
      setErrors(data && typeof data === "object" ? data : { non_field_errors: [errorMessage(e2)] });
      setBusy(false);
    }
  }

  return (
    <div className="container py-5">
      <div className="auth-card auth-card--wide mx-auto">
        <h1 className="h3 mb-1">Create your account</h1>
        <p className="text-muted">One account for ordering, delivery and order history.</p>

        {formError && <div className="alert alert-danger" role="alert">{formError}</div>}

        <form onSubmit={onSubmit}>
          <div className="row">
            <div className="col-md-6">
              <Field id="first_name" label="First name" autoComplete="given-name"
                     value={form.first_name} onChange={set("first_name")} error={err("first_name")} required />
            </div>
            <div className="col-md-6">
              <Field id="last_name" label="Last name" autoComplete="family-name"
                     value={form.last_name} onChange={set("last_name")} error={err("last_name")} required />
            </div>
          </div>

          <Field id="email" label="Email" type="email" autoComplete="email"
                 value={form.email} onChange={set("email")} error={err("email")} required />

          <Field id="phone" label="Phone (for M-Pesa and delivery)" type="tel" autoComplete="tel"
                 placeholder="0712 345 678" hint="We use this for M-Pesa payment prompts and delivery."
                 value={form.phone} onChange={set("phone")} error={err("phone")} required />

          <div className="row">
            <div className="col-md-6 mb-3">
              <label htmlFor="customer_type" className="form-label fw-semibold">I am a</label>
              <select id="customer_type" className="form-select"
                      value={form.customer_type} onChange={set("customer_type")}>
                <option value="student">Student</option>
                <option value="lecturer">Lecturer / staff</option>
                <option value="visitor">Visitor</option>
              </select>
            </div>
            <div className="col-md-6">
              <Field id="institution_id" label="Student / staff number (optional)"
                     value={form.institution_id} onChange={set("institution_id")} error={err("institution_id")} />
            </div>
          </div>

          <Field id="password" label="Password" type="password" autoComplete="new-password"
                 hint="At least 8 characters. Avoid common or all-number passwords."
                 value={form.password} onChange={set("password")} error={err("password")} required />
          <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password"
                 value={form.confirm} onChange={set("confirm")} error={err("confirm")} required />

          <button className="btn btn-ce w-100" disabled={busy}>
            {busy ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="text-center mt-3 mb-0">
          Already registered? <Link to="/login" state={location.state}>Log in</Link>
        </p>
      </div>
    </div>
  );
}