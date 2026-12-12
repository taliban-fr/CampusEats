import { useState } from "react";
import { assignRider, changeDeliveryStatus, errorMessage } from "../../services/api";

export default function DeliveryControls({ order, riders, onChange }) {
  const [riderId, setRiderId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const delivery = order.delivery;
  if (!delivery) return null;
  const rider = order.rider;
  const assignment = order.rider_assignment;

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      onChange(await action());
      setRiderId("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="small text-muted">Delivery status</div>
      <div className="fw-semibold mb-2">{delivery.status_display}</div>

      {rider && (
        <div className="mb-2">
          <i className="bi bi-bicycle me-1" /> {rider.name}
          {rider.phone && <> · <a href={`tel:${rider.phone}`}>{rider.phone}</a></>}
        </div>
      )}

      {assignment?.allowed ? (
        <div className="mb-2">
          <div className="d-flex gap-2">
            <select
              className="form-select form-select-sm" value={riderId}
              onChange={(e) => setRiderId(e.target.value)} aria-label="Choose a rider"
            >
              <option value="">{rider ? "Change rider..." : "Choose a rider..."}</option>
              {riders.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <button
              type="button" className="btn btn-ce btn-sm" disabled={busy || !riderId}
              onClick={() => run(() => assignRider(order.reference, Number(riderId)))}
            >
              {rider ? "Change" : "Assign"}
            </button>
          </div>
          {riders.length === 0 && (
            <div className="small text-warning mt-1">No active riders yet. Add them in the Django admin.</div>
          )}
        </div>
      ) : (
        assignment && !rider && <div className="small text-muted mb-2">{assignment.reason}</div>
      )}

      <div className="d-grid gap-2">
        {order.delivery_actions.map((a) => (
          <div key={a.status}>
            <button
              type="button" className="btn btn-ce-outline btn-sm w-100" disabled={busy || !a.allowed}
              onClick={() => run(() => changeDeliveryStatus(order.reference, a.status))}
            >
              {a.label}
            </button>
            {!a.allowed && <div className="small text-muted mt-1">{a.reason}</div>}
          </div>
        ))}
      </div>

      {error && <div className="small text-danger mt-2" role="alert">{error}</div>}
    </div>
  );
}