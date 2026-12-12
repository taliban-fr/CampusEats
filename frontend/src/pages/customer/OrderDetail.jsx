import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import OrderProgress from "../../components/orders/OrderProgress";
import StatusBadge from "../../components/orders/StatusBadge";
import { getOrder } from "../../services/api";
import { formatDateTime } from "../../utils/format";
import { formatKSh, toCents } from "../../utils/money";
import PaymentPanel from "../../components/orders/PaymentPanel";

function nextSteps(order) {
  if (order.fulfilment_type === "delivery" && order.delivery) {
    const room = order.delivery.room_number ? `, room ${order.delivery.room_number}` : "";
    return `We'll deliver it to ${order.delivery.destination_name}${room}.`;
  }
  return "We'll prepare it for collection at the cafeteria. Quote this number when you collect.";
}

function paymentNote(order) {
  if (order.payment_status === "paid") {
    return order.payment?.mpesa_receipt
      ? `Paid. M-Pesa receipt ${order.payment.mpesa_receipt}.`
      : "Paid. Thank you!";
  }
  if (order.payment_method === "cash") return "Pay in cash when you collect your order.";
  return "Waiting for your M-Pesa payment.";
}

export default function OrderDetail() {
  const { reference } = useParams();
  const placed = Boolean(useLocation().state?.placed);

  const [order, setOrder] = useState(null);
  const [view, setView] = useState("loading");     // loading | ready | notfound | error
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setOrder(await getOrder(reference));
      setView("ready");
    } catch (err) {
      setView(err?.response?.status === 404 ? "notfound" : "error");
    }
  }, [reference]);

  useEffect(() => { load(); }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (view === "loading") {
    return <div className="container py-5 text-center text-muted">Loading your order...</div>;
  }
  if (view === "notfound" || view === "error") {
    return (
      <div className="container py-5 text-center">
        <h1>{view === "notfound" ? "We couldn't find that order" : "Something went wrong"}</h1>
        <p className="text-muted">
          {view === "notfound"
            ? "Check the order number, or look for it in your orders."
            : "Please try again in a moment."}
        </p>
        <Link to="/account/orders" className="btn btn-ce">My orders</Link>
      </div>
    );
  }

  const delivery = order.delivery;
  const needsPayment =
    order.payment_method === "mpesa" && order.payment_status !== "paid" && order.status !== "cancelled";

  return (
    <div className="container py-5">
      {placed && (
        <div className="confirm-banner" role="status">
          <i className="bi bi-check-circle-fill" />
          <div>
            <p className="h4 mb-1">Thank you, your order is placed!</p>
            <p className="mb-0">
              Your order number is <strong>{order.reference}</strong>. {nextSteps(order)}
            </p>
          </div>
        </div>
      )}

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <p className="eyebrow mb-1">Order</p>
          <h1 className="mb-0">{order.reference}</h1>
        </div>
        <div className="d-flex align-items-center gap-2">
          <StatusBadge status={order.status} label={order.status_display} />
          <button type="button" className="btn btn-ce-outline btn-sm" onClick={refresh} disabled={refreshing}>
            <i className="bi bi-arrow-clockwise me-1" />{refreshing ? "Refreshing..." : "Refresh status"}
          </button>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-7">
            {needsPayment && (
            <section className="panel mb-4">
              <h2 className="h5 mb-3">Pay with M-Pesa</h2>
              <PaymentPanel order={order} onPaid={load} />
            </section>
          )}
          <section className="panel mb-4">
            <h2 className="h5 mb-3">Progress</h2>
            <OrderProgress status={order.status} />
          </section>

          <section className="panel">
            <h2 className="h5 mb-3">Items</h2>
            {order.items.map((item) => (
              <div className="d-flex justify-content-between py-2 border-bottom" key={item.id}>
                <div>
                  <strong>{item.quantity} x {item.name}</strong>
                  {item.options.length > 0 && (
                    <div className="small text-muted">{item.options.map((o) => `+ ${o.name}`).join(", ")}</div>
                  )}
                  {item.note && <div className="small fst-italic">&ldquo;{item.note}&rdquo;</div>}
                </div>
                <span>{formatKSh(toCents(item.line_total))}</span>
              </div>
            ))}
            <div className="d-flex justify-content-between mt-3">
              <span>Subtotal</span><span>{formatKSh(toCents(order.subtotal))}</span>
            </div>
            <div className="d-flex justify-content-between">
              <span>{delivery ? "Delivery" : "Collection"}</span><span>{formatKSh(toCents(order.delivery_fee))}</span>
            </div>
            <div className="d-flex justify-content-between fs-5 fw-bold mt-2">
              <span>Total</span><span className="price">{formatKSh(toCents(order.total))}</span>
            </div>
          </section>
        </div>

        <div className="col-lg-5">
          <aside className="panel">
            <h2 className="h5 mb-3">Details</h2>
            <dl className="mb-0">
              <dt>Placed</dt>
              <dd>{formatDateTime(order.created_at)}</dd>

              <dt>{order.fulfilment_display}</dt>
              <dd>
                {delivery ? (
                  <>
                    {delivery.destination_name}
                    {delivery.room_number && `, room ${delivery.room_number}`}
                    {delivery.instructions && <div className="small text-muted">{delivery.instructions}</div>}
                    <div className="small">Delivery status: 
                      {delivery.status_display}
                      {delivery.rider_name && <div className="small">Rider: {delivery.rider_name}</div>}
                    </div>
                      {delivery.latitude && (
                      <div className="small">
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${delivery.latitude}&mlon=${delivery.longitude}#map=18/${delivery.latitude}/${delivery.longitude}`}
                          target="_blank" rel="noreferrer"
                        >
                          View on map
                        </a>
                      </div>
                    )}
                  </>
                ) : (
                  "At the cafeteria counter"
                )}
              </dd>

              <dt>Payment</dt>
              <dd>
                {order.payment_method_display} · {order.payment_status_display}
                <div className="small text-muted">{paymentNote(order)}</div>
              </dd>

              <dt>Contact</dt>
              <dd className="mb-0">{order.contact_phone}</dd>
            </dl>
          </aside>

          <div className="d-flex gap-2 mt-3">
            <Link to="/account/orders" className="btn btn-ce-outline">My orders</Link>
            <Link to="/menu" className="btn btn-ce">Order again</Link>
          </div>
        </div>
      </div>
    </div>
  );
}