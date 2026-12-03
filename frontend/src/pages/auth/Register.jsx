import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import Field from "../../components/common/Field";
import { useAuth } from "../../hooks/useAuth";
import { errorMessage } from "../../services/api";
import AuthShell from "./AuthShell";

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
    <AuthShell
      title="Create your account"
      subtitle="One account for ordering, delivery and order history."
      wide
    >
      {formError && <div className="alert alert-danger py-2 small" role="alert">{formError}</div>}

      <form onSubmit={onSubmit}>
        {/* Row 1: First & Last Name */}
        <div className="row g-2">
          <div className="col-md-6">
            <Field id="first_name" label="First name" autoComplete="given-name"
                   value={form.first_name} onChange={set("first_name")} error={err("first_name")} required />
          </div>
          <div className="col-md-6">
            <Field id="last_name" label="Last name" autoComplete="family-name"
                   value={form.last_name} onChange={set("last_name")} error={err("last_name")} required />
          </div>
        </div>

        {/* Row 2: Email & Phone */}
        <div className="row g-2">
          <div className="col-md-6">
            <Field id="email" label="Email" type="email" autoComplete="email"
                   placeholder="you@students.dkut.ac.ke"
                   value={form.email} onChange={set("email")} error={err("email")} required />
          </div>
          <div className="col-md-6">
            <Field id="phone" label="Phone (M-Pesa & delivery)" type="tel" autoComplete="tel"
                   placeholder="0712 345 678" hint="Used for M-Pesa prompts & delivery."
                   value={form.phone} onChange={set("phone")} error={err("phone")} required />
          </div>
        </div>

        {/* Row 3: Role & Student/Staff Number */}
        <div className="row g-2">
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

        {/* Row 4: Password & Confirm Password */}
        <div className="row g-2">
          <div className="col-md-6">
            <Field id="password" label="Password" type="password" autoComplete="new-password"
                   hint="Min 8 chars, not all numbers."
                   value={form.password} onChange={set("password")} error={err("password")} required />
          </div>
          <div className="col-md-6">
            <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password"
                   value={form.confirm} onChange={set("confirm")} error={err("confirm")} required />
          </div>
        </div>

        <button className="btn btn-ce w-100 py-2 mt-1 fw-bold" disabled={busy}>
          {busy ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="text-center text-muted small mt-3 mb-0">
        Already registered?{" "}
        <Link to="/login" state={location.state} className="auth-link">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}