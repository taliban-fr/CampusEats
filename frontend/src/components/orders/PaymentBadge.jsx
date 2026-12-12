export default function PaymentBadge({ order }) {
  const style =
    order.payment_status === "paid" ? "text-bg-success"
    : order.payment_status === "failed" ? "text-bg-danger"
    : "text-bg-warning";
  return (
    <span className={`badge rounded-pill ${style}`}>
      {order.payment_method_display} · {order.payment_status_display}
    </span>
  );
}