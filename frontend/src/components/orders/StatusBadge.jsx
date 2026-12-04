const STYLES = {
  pending: "text-bg-warning",
  confirmed: "text-bg-info",
  preparing: "text-bg-primary",
  ready: "text-bg-success",
  completed: "text-bg-dark",
  cancelled: "text-bg-danger",
};

export default function StatusBadge({ status, label }) {
  return (
    <span className={`badge rounded-pill ${STYLES[status] || "text-bg-secondary"}`}>
      {label || status}
    </span>
  );
}