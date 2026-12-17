import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getStaffDashboard } from "../../services/api";
import { formatKSh, toCents } from "../../utils/money";
import { useAuth } from "../../hooks/useAuth";

const QUEUE = [
  ["pending", "Pending", "bi-hourglass-split"],
  ["confirmed", "Confirmed", "bi-check2-circle"],
  ["preparing", "Preparing", "bi-fire"],
  ["ready", "Ready", "bi-bag-check"],
];

function Stat({ label, value, icon, to, tone }) {
  const body = (
    <div className={`stat-card ${tone ? `stat-card--${tone}` : ""}`}>
      <div className="d-flex justify-content-between align-items-start">
        <span className="text-muted small fw-semibold">{label}</span>
        <i className={`bi ${icon} text-gold fs-5`} />
      </div>
      <div className="stat-value">{value}</div>
    </div>
  );
  return to ? <Link to={to} className="stat-link">{body}</Link> : body;
}

export default function StaffDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      getStaffDashboard()
        .then((d) => { if (active) { setData(d); setError(false); } })
        .catch(() => { if (active) setError(true); });
    load();
    const timer = setInterval(load, 30000);       // keep the numbers fresh
    return () => { active = false; clearInterval(timer); };
  }, []);

  return (
    <>
      <p className="eyebrow mb-1">Today</p>
      <h1 className="mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 800, letterSpacing: "-0.02em" }}>Dashboard</h1>

      {error && <div className="alert alert-danger">Couldn't load the dashboard. Retrying...</div>}
      {!data && !error && <p className="text-muted">Loading...</p>}

      {data && (
        <>
          <h2 className="h5 mb-3" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 300, letterSpacing: "-0.02em" }}>Order queue</h2>
          <div className="row g-3 mb-4">
            {QUEUE.map(([key, label, icon]) => (
              <div className="col-6 col-lg-3" key={key}>
                <Stat label={label} value={data.queue[key]} icon={icon} to={`/staff/orders?status=${key}`} />
              </div>
            ))}
          </div>

          <h2 className="h5 mb-3" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 300, letterSpacing: "-0.02em" }}>Today so far</h2>
          <div className="row g-3">
            <div className="col-6 col-lg-3"><Stat label="Orders placed" value={data.orders_today} icon="bi-receipt" /></div>
            <div className="col-6 col-lg-3">
              <Stat label="Sales (paid)" value={formatKSh(toCents(data.sales_today))} icon="bi-cash-stack" />
            </div>
            <div className="col-6 col-lg-3">
              <Stat label="Not yet paid" value={formatKSh(toCents(data.unpaid_today))} icon="bi-hourglass" />
            </div>
            <div className="col-6 col-lg-3">
              <Stat label="Awaiting M-Pesa" value={data.awaiting_payment} icon="bi-phone"
                    to="/staff/orders?status=active" />
            </div>
            <div className="col-6 col-lg-3"><Stat label="Completed" value={data.completed_today} icon="bi-check-circle" /></div>
            <div className="col-6 col-lg-3"><Stat label="Cancelled" value={data.cancelled_today} icon="bi-x-circle" /></div>
            <div className="col-6 col-lg-3">
              <Stat label="Need a rider" value={data.needs_rider} icon="bi-bicycle" to="/staff/deliveries" />
            </div>
            <div className="col-6 col-lg-3">
              <Stat label="Low stock items" value={data.low_stock} icon="bi-exclamation-triangle"
                    to={["manager", "admin"].includes(user?.role) ? "/staff/inventory" : undefined} />
            </div>
          </div>
        </>
      )}
    </>
  );
}