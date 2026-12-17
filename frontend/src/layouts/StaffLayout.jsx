import { Link, NavLink, Outlet } from "react-router-dom";
import Brand from "../components/common/Brand";
import { useAuth } from "../hooks/useAuth";

const links = [
  { to: "/staff", label: "Dashboard", icon: "bi-speedometer2", end: true },
  { to: "/staff/orders", label: "Orders", icon: "bi-receipt" },
  { to: "/staff/deliveries", label: "Deliveries", icon: "bi-truck" },
  { to: "/staff/menu", label: "Menu", icon: "bi-journal-richtext", manager: true },
  { to: "/staff/inventory", label: "Inventory", icon: "bi-boxes", manager: true },
];

export default function StaffLayout() {
  const { user } = useAuth();
  const isManager = ["manager", "admin"].includes(user?.role);
  const visible = links.filter((l) => !l.manager || isManager);

  return (
    <>
      <nav className="navbar navbar-dark ce-navbar sticky-top">
        <div className="container-fluid px-3 px-lg-4">
          <div className="d-flex align-items-center gap-3">
            <Brand />
            <span className="badge rounded-pill text-bg-dark">{isManager ? "Manager" : "Staff"}</span>
          </div>
          <Link to="/" className="btn btn-outline-light btn-sm rounded-pill">
            <i className="bi bi-box-arrow-up-right me-1" /> Customer site
          </Link>
        </div>
      </nav>

      <div className="staff-shell">
        <nav className="staff-nav" aria-label="Staff navigation">
          {visible.map((l) => (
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