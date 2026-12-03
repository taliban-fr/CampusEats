export default function QuantityStepper({ value, onChange, min = 1, max = 20, label = "Quantity" }) {
  return (
    <div className="qty-stepper" role="group" aria-label={label}>
      <button type="button" className="btn btn-sm" aria-label="Decrease quantity"
              disabled={value <= min} onClick={() => onChange(value - 1)}>
        <i className="bi bi-dash-lg" />
      </button>
      <span className="qty-value" aria-live="polite">{value}</span>
      <button type="button" className="btn btn-sm" aria-label="Increase quantity"
              disabled={value >= max} onClick={() => onChange(value + 1)}>
        <i className="bi bi-plus-lg" />
      </button>
    </div>
  );
}