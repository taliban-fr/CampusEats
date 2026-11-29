import { Link } from "react-router-dom";

export default function ComingSoon({ title = "Coming soon" }) {
  return (
    <div className="container py-5 text-center">
      <i className="bi bi-hammer display-3 text-gold" />
      <h1 className="mt-3">{title}</h1>
      <p className="text-muted">We're still building this page.</p>
      <Link to="/menu" className="btn btn-ce">Back to Menu</Link>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="container py-5 text-center">
      <h1 className="display-1">404</h1>
      <p className="text-muted">That page doesn't exist.</p>
      <Link to="/" className="btn btn-ce">Go Home</Link>
    </div>
  );
}