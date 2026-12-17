import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  adjustStock, configureStock, errorMessage, getInventory, getStockMovements,
} from "../../services/api";
import { formatDateTime } from "../../utils/format";

function status(item) {
  if (!item.tracked) return ["Not tracked", "text-bg-secondary"];
  if (item.quantity === 0) return ["Sold out", "text-bg-danger"];
  if (item.low) return ["Low stock", "text-bg-warning"];
  return ["In stock", "text-bg-success"];
}

function StockPanel({ item, onChange }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [count, setCount] = useState(item.quantity ?? "");
  const [threshold, setThreshold] = useState(item.reorder_threshold);
  const [moves, setMoves] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadMoves = useCallback(() => getStockMovements(item.id).then(setMoves).catch(() => {}), [item.id]);
  useEffect(() => { loadMoves(); }, [loadMoves]);

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      onChange(await action());
      setAmount("");
      await loadMoves();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const n = Number(amount);
  const validAmount = Number.isInteger(n) && n > 0;
  const countOk = count !== "" && Number.isInteger(Number(count)) && Number(count) >= 0;

  return (
    <div className="p-3 bg-light rounded-3">
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
      <div className="row g-4">
        <div className="col-lg-6">
          {item.tracked && (
            <>
              <h3 className="h6">Add or remove stock</h3>
              <div className="d-flex flex-wrap gap-2 mb-3">
                <input className="form-control form-control-sm" style={{ width: 90 }} type="number" min="1"
                       placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)}
                       aria-label="Amount" />
                <input className="form-control form-control-sm w-auto flex-grow-1" placeholder="Reason (optional)"
                       value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" />
                <button type="button" className="btn btn-ce btn-sm" disabled={busy || !validAmount}
                        onClick={() => run(() => adjustStock(item.id, n, reason || "Restock"))}>Add</button>
                <button type="button" className="btn btn-outline-danger btn-sm" disabled={busy || !validAmount}
                        onClick={() => run(() => adjustStock(item.id, -n, reason || "Wastage or correction"))}>
                  Remove
                </button>
              </div>
            </>
          )}

          <h3 className="h6">{item.tracked ? "Stock count and reorder level" : "Start tracking stock"}</h3>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <input className="form-control form-control-sm" style={{ width: 100 }} type="number" min="0"
                   value={count} onChange={(e) => setCount(e.target.value)} aria-label="Exact count" />
            <span className="small text-muted">reorder at</span>
            <input className="form-control form-control-sm" style={{ width: 80 }} type="number" min="0"
                   value={threshold} onChange={(e) => setThreshold(e.target.value)} aria-label="Reorder level" />
            <button type="button" className="btn btn-ce btn-sm" disabled={busy || !countOk}
                    onClick={() => run(() => configureStock(item.id, {
                      quantity: Number(count), reorder_threshold: Number(threshold),
                    }))}>
              {item.tracked ? "Save" : "Start tracking"}
            </button>
            {item.tracked && (
              <button type="button" className="btn btn-link btn-sm text-danger" disabled={busy}
                      onClick={() => run(() => configureStock(item.id, { quantity: null }))}>
                Stop tracking
              </button>
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <h3 className="h6">Recent changes</h3>
          {moves.length === 0 && <p className="small text-muted mb-0">Nothing yet.</p>}
          <ul className="list-unstyled small mb-0">
            {moves.slice(0, 8).map((m, i) => (
              <li key={i} className="mb-1">
                <strong className={m.change < 0 ? "text-danger" : "text-success"}>
                  {m.change > 0 ? `+${m.change}` : m.change}
                </strong>{" "}
                {m.reason}
                <div className="text-muted">{m.actor_name} · {formatDateTime(m.created_at)}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function StaffInventory() {
  const [items, setItems] = useState([]);
  const [view, setView] = useState("loading");
  const [filter, setFilter] = useState("all");               // all | low | untracked
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    try {
      setItems(await getInventory());
      setView("ready");
    } catch {
      setView("error");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const replace = (updated) => setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  const shown = items.filter((i) =>
    filter === "low" ? i.tracked && i.low : filter === "untracked" ? !i.tracked : true);

  return (
    <>
      <p className="eyebrow mb-1">Manager</p>
      <h1 className="mb-3">Inventory</h1>

      <div className="pill-row mb-3" role="group" aria-label="Filter stock">
        {[["all", "All items"], ["low", "Low or sold out"], ["untracked", "Not tracked"]].map(([key, label]) => (
          <button key={key} type="button" className={`pill ${filter === key ? "active" : ""}`}
                  onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      {view === "error" && <div className="alert alert-danger">Couldn't load the inventory.</div>}
      {view === "ready" && shown.length === 0 && <p className="text-muted">Nothing to show here.</p>}

      {shown.length > 0 && (
        <div className="panel p-0 table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr><th>Item</th><th>Category</th><th>Status</th><th className="text-end">In stock</th><th /></tr>
            </thead>
            <tbody>
              {shown.map((item) => {
                const [label, style] = status(item);
                const expanded = open === item.id;
                return (
                  <tr key={item.id} className={expanded ? "table-active" : ""}>
                    <td colSpan={expanded ? 5 : 1} className="p-0 border-0">
                      {expanded ? (
                        <div className="p-3">
                          <div className="d-flex justify-content-between align-items-center mb-3">
                            <strong>{item.name}</strong>
                            <button type="button" className="btn btn-link btn-sm" onClick={() => setOpen(null)}>Close</button>
                          </div>
                          <StockPanel item={item} onChange={replace} />
                        </div>
                      ) : (
                        <div className="p-3 fw-semibold">{item.name}</div>
                      )}
                    </td>
                    {!expanded && (
                      <>
                        <td>{item.category_name}</td>
                        <td><span className={`badge rounded-pill ${style}`}>{label}</span></td>
                        <td className="text-end">{item.tracked ? item.quantity : "-"}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-ce-outline btn-sm" onClick={() => setOpen(item.id)}>
                            Manage
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="small text-muted mt-3">
        Items that aren't tracked are always available to order. Switch an item on or off in{" "}
        <Link to="/staff/menu">Menu</Link>.
      </p>
    </>
  );
}