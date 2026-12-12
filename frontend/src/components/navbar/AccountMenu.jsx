import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function AccountMenu() {
  const { user, logout, isStaff } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  async function handleLogout() {
    setOpen(false);
    await logout();
    navigate("/");
  }

  return (
    <div className="position-relative" ref={ref}>
      <button
        type="button"
        className="btn btn-outline-light rounded-pill d-flex align-items-center gap-2"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <i className="bi bi-person-circle" />
        {user.first_name || "Account"}
        <i className={`bi bi-chevron-down small ce-chevron ${open ? "open" : ""}`} />
      </button>
        <ul className={`dropdown-menu dropdown-menu-end ce-dropdown ${open ? "show" : ""}`}>
          <li className="px-3 py-1">
            <div className="fw-bold small text-dark">{user.first_name} {user.last_name}</div>
            <div className="text-muted" style={{ fontSize: "0.75rem" }}>{user.email}</div>
          </li>
          <li><hr className="dropdown-divider" /></li>
        {isStaff && (
          <li>
            <Link className="dropdown-item" to="/staff" onClick={() => setOpen(false)}>Staff dashboard</Link>
          </li>
        )}
        <li>
          <Link className="dropdown-item" to="/account/orders" onClick={() => setOpen(false)}>
           <i className="bi bi-list" /> My orders
          </Link>
        </li>
          <li>
            <Link className="dropdown-item" to="/account" onClick={() => setOpen(false)}>
              <i className="bi bi-person" /> My account
            </Link>
          </li>
          <li><hr className="dropdown-divider" /></li>
          <li>
            <button type="button" className="dropdown-item text-danger" onClick={handleLogout}>
              <i className="bi bi-box-arrow-right" /> Log out
            </button>
          </li>
        </ul>
    </div>
  );
}