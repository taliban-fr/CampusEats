import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QuantityStepper from "../common/QuantityStepper";
import { useCart } from "../../hooks/useCart";
import { formatKSh, toCents } from "../../utils/money";

export default function ItemModal({ item, onClose }) {
  const { addItem } = useCart();
  const [selected, setSelected] = useState([]);   // chosen option ids
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const dialogRef = useRef(null);

  const options = item.options || [];
  const chosen = options.filter((o) => selected.includes(o.id));
  const unitCents = toCents(item.price) + chosen.reduce((s, o) => s + toCents(o.extra_price), 0);
  const totalCents = unitCents * quantity;

  // Escape closes, background scroll is locked, focus moves in and returns on close
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  function submit(e) {
    e.preventDefault();
    addItem(item, { options: chosen, quantity, note });
    onClose();
  }

  return createPortal(
    <>
      <div className="modal-backdrop fade show" />
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-modal-title"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
          <form className="modal-content ce-modal" onSubmit={submit} ref={dialogRef} tabIndex={-1}>
            <div className="modal-header">
              <h2 className="modal-title h4" id="item-modal-title">{item.name}</h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>

            <div className="modal-body">
              {item.image && <img src={item.image} alt={item.name} className="modal-img mb-3" />}
              {item.description && <p className="text-muted">{item.description}</p>}
              <p className="mb-3">
                <span className="price fs-4">{formatKSh(toCents(item.price))}</span>
                <small className="text-muted ms-2"><i className="bi bi-clock" /> ~{item.prep_minutes} min</small>
              </p>

              {options.length > 0 && (
                <fieldset className="mb-3">
                  <legend className="h6">Make it yours</legend>
                  {options.map((o) => (
                    <label className="option-row" key={o.id}>
                      <span className="d-flex align-items-center gap-2">
                        <input
                          type="checkbox"
                          className="form-check-input mt-0"
                          checked={selected.includes(o.id)}
                          onChange={() => toggle(o.id)}
                        />
                        {o.name}
                      </span>
                      <span className="text-muted">+ {formatKSh(toCents(o.extra_price))}</span>
                    </label>
                  ))}
                </fieldset>
              )}

              <div className="mb-3">
                <label htmlFor="item-note" className="form-label fw-semibold">
                  Special instructions <span className="text-muted fw-normal">(optional)</span>
                </label>
                <textarea
                  id="item-note" className="form-control" rows={2} maxLength={200}
                  placeholder="e.g. no onions"
                  value={note} onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <div className="d-flex align-items-center justify-content-between">
                <span className="fw-semibold">Quantity</span>
                <QuantityStepper value={quantity} onChange={setQuantity} max={item.stock_left ?? 20} />
              </div>
            </div>

            <div className="modal-footer">
              <button type="submit" className="btn btn-ce w-100">
                Add to cart · {formatKSh(totalCents)}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>,
    document.body
  );
}