import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import PaymentBadge from "../../components/orders/PaymentBadge";
import StatusBadge from "../../components/orders/StatusBadge";
import { getStaffOrders } from "../../services/api";
import { formatDateTime, summariseItems } from "../../utils/format";
import { formatKSh, toCents } from "../../utils/money";

const FILTERS = [
  ["active", "Active"], ["pending", "Pending"], ["confirmed", "Confirmed"],
  ["preparing", "Preparing"], ["ready", "Ready"], ["completed", "Completed"],
  ["cancelled", "Cancelled"], ["all", "All"],
];
const QUEUE_VIEWS = ["active", "pending", "confirmed", "preparing", "ready"];

export default function StaffOrders() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "active";
  const date = params.get("date") || "";
  const [search, setSearch] = useState("");
  const [orders, setOrders] = useState([]);
  const [view, setView] = useState("loading");
  const navigate = useNavigate();

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };

  const load = useCallback(async () => {
    try {
      const query = {};
      if (status !== "all") query.status = status;
      if (date) query.date = date;
      if (search.trim()) query.q = search.trim();
      setOrders(await getStaffOrders(query));
      setView("ready");
    } catch {
      setView("error");
    }
  }, [status, date, search]);

  useEffect(() => {
    const first = setTimeout(load, 250);          // wait for typing to pause
    const poll = setInterval(load, 20000);        // pick up new orders by itself
    return () => { clearTimeout(first); clearInterval(poll); };
  }, [load]);

  // Queues show the oldest order first (first come, first served)
  const rows = QUEUE_VIEWS.includes(status) ? [...orders].reverse() : orders;

  return (
    <>
      <p className="eyebrow mb-1">Staff</p>
      <h1 className="mb-3" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 800, letterSpacing: "-0.02em" }}>Orders</h1>

      <div className="pill-row mb-3" role="group" aria-label="Filter orders by status">
        {FILTERS.map(([key, label]) => (
          <button
            key={key} type="button"
            className={`pill ${status === key ? "active" : ""}`}
            onClick={() => setParam("status", key === "active" ? "" : key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="row g-2 mb-3">
        <div className="col-md-7">
          <div className="input-group">
            <span className="input-group-text bg-white"><i className="bi bi-search" /></span>
            <input
              className="form-control" placeholder="Search reference, name, phone or email"
              value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders"
            />
          </div>
        </div>
        <div className="col-md-3">
          <input
            type="date" className="form-control" value={date}
            onChange={(e) => setParam("date", e.target.value)} aria-label="Filter by date"
          />
        </div>
        <div className="col-md-2">
          <button type="button" className="btn btn-ce-outline w-100" onClick={load}>
            <i className="bi bi-arrow-clockwise me-1" /> Refresh
          </button>
        </div>
      </div>

      {view === "error" && <div className="alert alert-danger">Couldn't load orders.</div>}
      {view === "ready" && rows.length === 0 && <p className="text-muted">No orders match.</p>}

      {rows.length > 0 && (
        <div className="panel p-0 table-responsive">
          <table className="table table-hover align-middle mb-0 order-table">
            <thead>
              <tr>
                <th>Order</th><th>Customer</th><th>Type</th><th>Items</th>
                <th className="text-end">Total</th><th>Payment</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.reference} onClick={() => navigate(`/staff/orders/${o.reference}`)}>
                  <td>
                    <Link to={`/staff/orders/${o.reference}`} className="order-ref" onClick={(e) => e.stopPropagation()}>
                      {o.reference}
                    </Link>
                    <div className="small text-muted">{formatDateTime(o.created_at)}</div>
                  </td>
                  <td>{o.customer_name}<div className="small text-muted">{o.contact_phone}</div></td>
                  <td>
                    {o.fulfilment_display}
                    {o.delivery && (
                      <div className="small text-muted">
                        {o.delivery.destination_name}{o.delivery.rider_name && ` · ${o.delivery.rider_name}`}
                      </div>
                    )}
                  </td>
                  <td className="small">{summariseItems(o.items)}</td>
                  <td className="text-end fw-semibold">{formatKSh(toCents(o.total))}</td>
                  <td><PaymentBadge order={o} /></td>
                  <td><StatusBadge status={o.status} label={o.status_display} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}