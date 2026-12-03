import logo from "../../assets/images/logo.png";

export default function AuthShell({ title, subtitle, wide = false, children }) {
  return (
    <div className={`auth-page ${wide ? "py-3" : "py-5"}`}>
      <div className="container">
        <div className={`auth-shell mx-auto ${wide ? "auth-shell--wide" : ""}`}>
          {/* Left Brand Panel (visible on desktop) */}
          <aside className="auth-aside d-none d-lg-flex flex-column justify-content-between">
            <div>
              <div className="d-flex align-items-center gap-2 mb-4">
                <span className="auth-logo-tile">
                  <img src={logo} alt="CampusEats" />
                </span>
                <span className="brand-name fs-4">
                  Campus<span className="text-gold">Eats</span>
                </span>
              </div>

              <h2 className="text-white fw-bold mb-3" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.02em" }}>
                Fresh campus meals, without the wait.
              </h2>
              <p className="small mb-4" style={{ color: "rgba(255, 255, 255, 0.82)" }}>
                Order straight from the campus cafeteria, pay seamlessly via M-Pesa, and track your meal to your residence.
              </p>
            </div>

            <ul className="list-unstyled d-grid gap-3 mb-0 small text-white">
              <li className="d-flex align-items-center gap-2">
                <i className="bi bi-check-circle-fill text-gold" />
                <span>Skip long cafeteria queues</span>
              </li>
              <li className="d-flex align-items-center gap-2">
                <i className="bi bi-check-circle-fill text-gold" />
                <span>Instant M-Pesa STK Push checkout</span>
              </li>
              <li className="d-flex align-items-center gap-2">
                <i className="bi bi-check-circle-fill text-gold" />
                <span>Free delivery across campus</span>
              </li>
            </ul>
          </aside>

          {/* Right Form Panel */}
          <div className="auth-body">
            <h1 className="h3 mb-1 auth-heading">{title}</h1>
            <p className="text-muted mb-4">{subtitle}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}