import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../../components/orders/StatusBadge";
import { getOrders } from "../../services/api";
import { formatDateTime, summariseItems } from "../../utils/format";
import { formatKSh, toCents } from "../../utils/money";

const ACTIVE = ["pending", "confirmed", "preparing", "ready"];

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [view, setView] = useState("loading");     // loading | ready | error
  const [filter, setFilter] = useState("all");     // all | active | past

  useEffect(() => {
    let active = true;
    getOrders()
      .then((data) => { if (active) { setOrders(data); setView("ready"); } })
      .catch(() => { if (active) setView("error"); });
    return () => { active = false; };
  }, []);

  const shown = orders.filter((o) =>
    filter === "all" ? true : filter === "active" ? ACTIVE.includes(o.status) : !ACTIVE.includes(o.status)
  );

  return (
    <div className="container py-5">
      <p className="eyebrow mb-1">My account</p>
      <h1 className="fw-800 mb-4" style={{fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.02em"}}>My orders</h1>

      {view === "loading" && <p className="text-muted">Loading your orders...</p>}
      {view === "error" && <div className="alert alert-danger">We couldn't load your orders. Please try again.</div>}

      {view === "ready" && orders.length === 0 && (
        <div className="text-center py-5">
          <i className="bi bi-receipt display-3 text-gold" />
          <h2 className="mt-3">No orders yet</h2>
          <p className="text-muted">When you place an order it will show up here.</p>
          <Link to="/menu" className="btn btn-ce">Browse the menu</Link>
        </div>
      )}

      {view === "ready" && orders.length > 0 && (
        <>
          <div className="pill-row mb-4" role="group" aria-label="Filter orders">
            {[["all", "All"], ["active", "Active"], ["past", "Past"]].map(([key, label]) => (
              <button
                key={key} type="button"
                className={`pill ${filter === key ? "active" : ""}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {shown.length === 0 && <p className="text-muted">No orders in this view.</p>}

          {shown.map((o) => (
            <article className="order-card" key={o.reference}>
              <div className="d-flex flex-wrap justify-content-between gap-2">
                <div>
                  <Link to={`/orders/${o.reference}`} className="order-ref">{o.reference}</Link>
                  <div className="small text-muted">{formatDateTime(o.created_at)} · {o.fulfilment_display}</div>
                </div>
                <StatusBadge status={o.status} label={o.status_display} />
              </div>
              <p className="small text-muted my-2">
                {summariseItems(o.items)} · {o.payment_method_display}, {o.payment_status_display.toLowerCase()}
              </p>
              <div className="d-flex justify-content-between align-items-center">
                <strong className="price">{formatKSh(toCents(o.total))}</strong>
                <Link to={`/orders/${o.reference}`} className="btn btn-ce-outline btn-sm px-3 fw-semibold">View order</Link>
              </div>
            </article>
          ))}
        </>
      )}
    </div>
  );
}