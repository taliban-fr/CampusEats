import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { getCategories } from "../../services/api";
import Brand from "../common/Brand";
import { useAuth } from "../../hooks/useAuth";
import AccountMenu from "./AccountMenu";
import { useCart } from "../../hooks/useCart";

export default function Navbar() {
  const [open, setOpen] = useState(false);          // mobile menu
  const [menuOpen, setMenuOpen] = useState(false);  // Menu dropdown
  const [categories, setCategories] = useState([]);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const { count: cartCount } = useCart();
  const onMenu = location.pathname.startsWith("/menu");
  const { user, loading } = useAuth();

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
  }, []);

  // Close menus whenever the page changes
  useEffect(() => {
    setOpen(false);
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  // Close the dropdown when clicking outside it
  useEffect(() => {
    const onClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <nav className="navbar navbar-expand-lg navbar-dark ce-navbar sticky-top">
      <div className="container">
        <Brand onClick={() => setOpen(false)} />
        <button
          className="navbar-toggler"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className={`collapse navbar-collapse ${open ? "show" : ""}`}>
          <ul className="navbar-nav mx-lg-auto align-items-lg-center gap-lg-1">
            <li className="nav-item">
              <NavLink className="nav-link" to="/" end>Home</NavLink>
            </li>

            <li className="nav-item dropdown" ref={dropdownRef}>
              <button
                type="button"
                className={`nav-link bg-transparent border-0 ${onMenu ? "active" : ""}`}
                aria-haspopup="true"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                Menu <i className={`bi bi-chevron-down small ms-1 ce-chevron ${menuOpen ? "open" : ""}`} />
              </button>
              <ul className={`dropdown-menu ce-dropdown ${menuOpen ? "show" : ""}`}>
                <li>
                  <Link className="dropdown-item" to="/menu">
                    <i className="bi bi-grid" /> All meals
                  </Link>
                </li>
                {categories.length > 0 && <li><hr className="dropdown-divider" /></li>}
                {categories.map((c) => (
                  <li key={c.id}>
                    <Link className="dropdown-item" to={`/menu?category=${c.id}`}>{c.name}</Link>
                  </li>
                ))}
              </ul>
            </li>

            <li className="nav-item">
              <NavLink className="nav-link" to="/about">About Us</NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link" to="/contact">Contact Us</NavLink>
            </li>
          </ul>

          <div className="d-flex gap-2 mt-3 mt-lg-0">
              {loading ? (
              <span className="btn rounded-pill invisible">Log in</span>
            ) : user ? (
              <AccountMenu />
            ) : (
              <Link to="/login" className="btn btn-outline-light rounded-pill d-flex align-items-center gap-2">
                <i className="bi bi-person-circle" /> Log in
              </Link>
            )}
            <Link to="/cart" className="btn btn-ce d-flex align-items-center gap-2">
              <i className="bi bi-cart3" /> Cart ({cartCount})
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}