const STEPS = [
  ["pending", "Placed"],
  ["confirmed", "Confirmed"],
  ["preparing", "Preparing"],
  ["ready", "Ready"],
  ["completed", "Completed"],
];

export default function OrderProgress({ status }) {
  if (status === "cancelled") {
    return <div className="alert alert-danger mb-0">This order was cancelled.</div>;
  }
  const current = status === "completed" ? STEPS.length : STEPS.findIndex(([key]) => key === status);

  return (
    <ol className="progress-steps" aria-label="Order progress">
      {STEPS.map(([key, label], i) => (
        <li
          key={key}
          className={i < current ? "is-done" : i === current ? "is-current" : ""}
          aria-current={i === current ? "step" : undefined}
        >
          <span className="step-dot">{i < current ? <i className="bi bi-check-lg" /> : i + 1}</span>
          <span className="step-label">{label}</span>
        </li>
      ))}
    </ol>
  );
}