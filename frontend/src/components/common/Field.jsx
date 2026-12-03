import { useState } from "react";

export default function Field({ id, label, error, hint, type = "text", ...inputProps }) {
  const [showPw, setShowPw] = useState(false);
  const isPassword = type === "password";
  const resolvedType = isPassword ? (showPw ? "text" : "password") : type;

  return (
    <div className="mb-3">
      <label htmlFor={id} className="form-label fw-semibold">{label}</label>
      <div className="position-relative">
        <input
          id={id}
          type={resolvedType}
          className={`form-control ${error ? "is-invalid" : ""} ${isPassword ? "pe-5" : ""} ${isPassword && !showPw ? "password-masked" : ""}`}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          {...inputProps}
          autoComplete={isPassword ? "new-password" : inputProps.autoComplete}
        />
        {isPassword && (
          <button
            type="button"
            className="btn btn-link text-muted position-absolute top-50 end-0 translate-middle-y me-2 p-1 text-decoration-none"
            onClick={() => setShowPw((s) => !s)}
            aria-label={showPw ? "Hide password" : "Show password"}
            tabIndex={-1}
          >
            <i className={`bi ${showPw ? "bi-eye-slash" : "bi-eye"}`} />
          </button>
        )}
      </div>
      {hint && !error && <div className="form-text">{hint}</div>}
      {error && <div id={`${id}-error`} className="invalid-feedback d-block">{error}</div>}
    </div>
  );
}