import { Link, NavLink, Outlet } from "react-router-dom";
import Brand from "../components/common/Brand";

const links = [
  { to: "/staff", label: "Dashboard", icon: "bi-speedometer2", end: true },
  { to: "/staff/orders", label: "Orders", icon: "bi-receipt" },
  { to: "/staff/deliveries", label: "Deliveries", icon: "bi-truck" },
];

export default function StaffLayout() {
  return (
    <>
      <nav className="navbar navbar-dark ce-navbar sticky-top">
        <div className="container-fluid px-3 px-lg-4">
          <div className="d-flex align-items-center gap-3">
            <Brand />
            <span className="badge rounded-pill text-bg-dark">Staff</span>
          </div>
          <Link to="/" className="btn btn-outline-light btn-sm rounded-pill">
            <i className="bi bi-box-arrow-up-right me-1" /> Customer site
          </Link>
        </div>
      </nav>

      <div className="staff-shell">
        <nav className="staff-nav" aria-label="Staff navigation">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              <i className={`bi ${l.icon}`} /> {l.label}
            </NavLink>
          ))}
        </nav>
        <main className="staff-main"><Outlet /></main>
      </div>
    </>
  );
}