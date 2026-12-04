export default function ChoiceCard({ name, value, checked, onChange, icon, title, text, disabled = false }) {
  return (
    <label className={`choice-card ${disabled ? "is-disabled" : ""}`}>
      <input
        type="radio" name={name} value={value}
        checked={checked} disabled={disabled}
        onChange={() => onChange(value)}
      />
      <span className="choice-icon"><i className={`bi ${icon}`} /></span>
      <span>
        <strong className="d-block">{title}</strong>
        <small className="text-muted">{text}</small>
      </span>
    </label>
  );
}