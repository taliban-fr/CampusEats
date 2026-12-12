import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PaymentBadge from "../../components/orders/PaymentBadge";
import StatusBadge from "../../components/orders/StatusBadge";
import { changeOrderStatus, errorMessage, getStaffOrder, markCashReceived, getRiders } from "../../services/api";
import { formatDateTime } from "../../utils/format";
import { formatKSh, toCents } from "../../utils/money";
import DeliveryControls from "../../components/staff/DeliveryControls";

export default function StaffOrderDetail() {
  const { reference } = useParams();
  const [order, setOrder] = useState(null);
  const [view, setView] = useState("loading");        // loading | ready | notfound | error
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [riders, setRiders] = useState([]);

  const load = useCallback(async () => {
    try {
      setOrder(await getStaffOrder(reference));
      setView("ready");
    } catch (err) {
      setView(err?.response?.status === 404 ? "notfound" : "error");
    }
  }, [reference]);

  useEffect(() => { load(); }, [load]);
  // Pick up payment confirmations while this page is open
  useEffect(() => {
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => { getRiders().then(setRiders).catch(() => {}); }, []);

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      setOrder(await action());
      setConfirmCancel(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (view === "loading") return <p className="text-muted">Loading...</p>;
  if (view !== "ready") {
    return (
      <div className="text-center py-5">
        <h1>{view === "notfound" ? "Order not found" : "Something went wrong"}</h1>
        <Link to="/staff/orders" className="btn btn-ce mt-3">Back to orders</Link>
      </div>
    );
  }

  const delivery = order.delivery;

  return (
    <>
      <Link to="/staff/orders" className="small"><i className="bi bi-arrow-left" /> All orders</Link>

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 my-3">
        <div>
          <p className="eyebrow mb-1">Order</p>
          <h1 className="mb-0">{order.reference}</h1>
          <div className="text-muted small">Placed {formatDateTime(order.created_at)}</div>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <PaymentBadge order={order} />
          <StatusBadge status={order.status} label={order.status_display} />
        </div>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {order.refund_due && (
        <div className="alert alert-warning">
          <strong>Refund due.</strong> This cancelled order was paid ({order.payment_method_display}). Refund the customer.
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-7">
          <section className="panel mb-4">
            <h2 className="h5 mb-3">Items</h2>
            {order.items.map((item) => (
              <div className="py-2 border-bottom" key={item.id}>
                <div className="d-flex justify-content-between">
                  <strong>{item.quantity} x {item.name}</strong>
                  <span>{formatKSh(toCents(item.line_total))}</span>
                </div>
                {item.options.length > 0 && (
                  <div className="small text-muted">{item.options.map((o) => `+ ${o.name}`).join(", ")}</div>
                )}
                {item.note && <div className="kitchen-note mt-1">{item.note}</div>}
              </div>
            ))}
            <div className="d-flex justify-content-between fs-5 fw-bold mt-3">
              <span>Total</span><span className="price">{formatKSh(toCents(order.total))}</span>
            </div>
          </section>

          <section className="panel">
            <h2 className="h5 mb-3">History</h2>
            {order.events.length === 0 && <p className="text-muted mb-0">No staff actions yet.</p>}
            <ul className="list-unstyled mb-0">
              {order.events.map((e, i) => (
                <li key={i} className="mb-2">
                  {e.message}
                  <div className="small text-muted">{e.actor_name} · {formatDateTime(e.created_at)}</div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="col-lg-5">
          <section className="panel mb-4">
            <h2 className="h5 mb-3">Actions</h2>

            {order.actions.length === 0 && <p className="text-muted mb-2">This order is finished.</p>}
            <div className="d-grid gap-2">
              {order.actions.map((a) => {
                if (a.status === "cancelled") {
                  return confirmCancel ? (
                    <div key={a.status}>
                      {order.payment_status === "paid" && (
                        <div className="small text-danger mb-2">This order is paid, so you'll need to refund the customer.</div>
                      )}
                      <button type="button" className="btn btn-danger me-2" disabled={busy}
                              onClick={() => run(() => changeOrderStatus(order.reference, a.status))}>
                        Yes, cancel this order
                      </button>
                      <button type="button" className="btn btn-link" onClick={() => setConfirmCancel(false)}>Keep order</button>
                    </div>
                  ) : (
                    <button key={a.status} type="button" className="btn btn-outline-danger"
                            disabled={busy || !a.allowed} onClick={() => setConfirmCancel(true)}>
                      {a.label}
                    </button>
                  );
                }
                return (
                  <div key={a.status}>
                    <button type="button" className="btn btn-ce w-100" disabled={busy || !a.allowed}
                            onClick={() => run(() => changeOrderStatus(order.reference, a.status))}>
                      {a.label}
                    </button>
                    {!a.allowed && <div className="small text-muted mt-1">{a.reason}</div>}
                  </div>
                );
              })}

              {order.can_mark_paid && (
                <button type="button" className="btn btn-ce-outline" disabled={busy}
                        onClick={() => run(() => markCashReceived(order.reference))}>
                  <i className="bi bi-cash-coin me-1" /> Cash received · {formatKSh(toCents(order.total))}
                </button>
              )}
            </div>
          </section>

          <section className="panel mb-4">
            <h2 className="h5 mb-3">Customer</h2>
            <div className="fw-semibold">{order.customer_name}</div>
            <div><a href={`tel:${order.contact_phone}`}>{order.contact_phone}</a></div>
            <div className="small text-muted">{order.customer_email}</div>
          </section>

          <section className="panel">
            <h2 className="h5 mb-3">{order.fulfilment_display}</h2>
            {delivery ? (
              <>
                <div className="fw-semibold">
                  {delivery.destination_name}{delivery.room_number && `, room ${delivery.room_number}`}
                </div>
                {delivery.instructions && <div className="kitchen-note mt-1">{delivery.instructions}</div>}
                {delivery.latitude && (
                  <a className="small d-block mt-2" target="_blank" rel="noreferrer"
                     href={`https://www.openstreetmap.org/?mlat=${delivery.latitude}&mlon=${delivery.longitude}#map=18/${delivery.latitude}/${delivery.longitude}`}>
                    View on map
                  </a>
                )}
                <hr />
                <DeliveryControls order={order} riders={riders} onChange={setOrder} />
              </>
            ) : (
              <span>Customer collects at the cafeteria counter.</span>
            )}
            <hr />
            <div className="small">
              Payment: {order.payment_method_display}, {order.payment_status_display.toLowerCase()}
              {order.payment?.mpesa_receipt && ` (receipt ${order.payment.mpesa_receipt})`}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}