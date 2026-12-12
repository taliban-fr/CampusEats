import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../../components/orders/StatusBadge";
import DeliveryControls from "../../components/staff/DeliveryControls";
import { changeOrderStatus, errorMessage, getRiders, getStaffOrders } from "../../services/api";

const COLUMNS = [
  { key: "awaiting", title: "Needs a rider", statuses: ["awaiting_assignment"] },
  { key: "assigned", title: "Rider assigned", statuses: ["rider_assigned"] },
  { key: "road", title: "On the road", statuses: ["picked_up", "out_for_delivery"] },
  { key: "delivered", title: "Delivered: complete the order", statuses: ["delivered"] },
];

export default function StaffDeliveries() {
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [view, setView] = useState("loading");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await getStaffOrders({ fulfilment_type: "delivery", status: "active" });
      // oldest first; unconfirmed orders stay in the Orders queue until staff confirm them
      setOrders([...data].reverse().filter((o) => o.status !== "pending" && o.delivery));
      setView("ready");
    } catch {
      setView("error");
    }
  }, []);

  useEffect(() => {
    load();
    getRiders().then(setRiders).catch(() => {});
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load]);

  const replace = (updated) =>
    setOrders((prev) =>
      ["completed", "cancelled"].includes(updated.status)
        ? prev.filter((o) => o.reference !== updated.reference)
        : prev.map((o) => (o.reference === updated.reference ? updated : o))
    );

  async function complete(order) {
    setError("");
    try {
      replace(await changeOrderStatus(order.reference, "completed"));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <>
      <p className="eyebrow mb-1">Staff</p>
      <h1 className="mb-3">Deliveries</h1>

      {error && <div className="alert alert-danger">{error}</div>}
      {view === "error" && <div className="alert alert-danger">Couldn't load deliveries.</div>}

      <div className="board">
        {COLUMNS.map((col) => {
          const cards = orders.filter((o) => col.statuses.includes(o.delivery.status));
          return (
            <section className="board-col" key={col.key} aria-label={col.title}>
              <h2 className="h6 d-flex justify-content-between align-items-center mb-3">
                <span>{col.title}</span>
                <span className="badge text-bg-dark">{cards.length}</span>
              </h2>
              {view === "ready" && cards.length === 0 && <p className="small text-muted mb-0">Nothing here.</p>}

              {cards.map((o) => {
                const done = o.actions.find((a) => a.status === "completed");
                return (
                  <article className="board-card" key={o.reference}>
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <Link to={`/staff/orders/${o.reference}`} className="order-ref">{o.reference}</Link>
                      <StatusBadge status={o.status} label={o.status_display} />
                    </div>
                    <div className="fw-semibold mt-1">
                      {o.delivery.destination_name}
                      {o.delivery.room_number && `, room ${o.delivery.room_number}`}
                    </div>
                    {o.delivery.instructions && <div className="kitchen-note my-1">{o.delivery.instructions}</div>}
                    <div className="small text-muted mb-2">
                      {o.customer_name} · <a href={`tel:${o.contact_phone}`}>{o.contact_phone}</a>
                    </div>

                    <DeliveryControls order={o} riders={riders} onChange={replace} />

                    {col.key === "delivered" && done && (
                      <>
                        <button
                          type="button" className="btn btn-ce btn-sm w-100 mt-2"
                          disabled={!done.allowed} onClick={() => complete(o)}
                        >
                          Mark order completed
                        </button>
                        {!done.allowed && <div className="small text-muted mt-1">{done.reason}</div>}
                      </>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
    </>
  );
}