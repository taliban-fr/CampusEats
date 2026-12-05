import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ChoiceCard from "../../components/common/ChoiceCard";
import Field from "../../components/common/Field";
import { useAuth } from "../../hooks/useAuth";
import { useCart } from "../../hooks/useCart";
import { createOrder, errorMessage, fieldErrors, getResidences } from "../../services/api";
import { newIdempotencyKey } from "../../utils/ids";
import { formatKSh, lineTotalCents } from "../../utils/money";

// Errors for these fields appear next to their input. Anything else goes in the alert at the top.
const FORM_FIELDS = ["contact_phone", "residence", "room_number", "delivery_instructions", "payment_method"];

export default function Checkout() {
  const { user } = useAuth();
  const { items, count, subtotalCents, clear } = useCart();
  const navigate = useNavigate();

  // One key per visit to this page: re-sending the same request cannot create a second order
  const [attemptKey] = useState(newIdempotencyKey);

  const [fulfilment, setFulfilment] = useState("collection");
  const [payment, setPayment] = useState("mpesa");
  const [phone, setPhone] = useState(user?.phone || "");
  const [residences, setResidences] = useState([]);
  const [residencesLoaded, setResidencesLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [residence, setResidence] = useState("");
  const [room, setRoom] = useState("");
  const [instructions, setInstructions] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getResidences()
      .then((data) => { if (active) setResidences(data); })
      .catch(() => { if (active) setLoadError("We couldn't load the delivery locations. Collection still works."); })
      .finally(() => { if (active) setResidencesLoaded(true); });
    return () => { active = false; };
  }, []);

  const isDelivery = fulfilment === "delivery";
  const deliveryDisabled = residencesLoaded && residences.length === 0;
  const general = Object.entries(errors)
    .filter(([key]) => !FORM_FIELDS.includes(key))
    .map(([, message]) => message);

  function chooseFulfilment(value) {
    setFulfilment(value);
    if (value === "delivery" && payment === "cash") setPayment("mpesa");  // cash is collection-only
    setErrors({});
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setErrors({});
    setBusy(true);

    // Only ids, quantities and text are sent. Prices are never sent: the server calculates them.
    const payload = {
      items: items.map((l) => ({
        item: l.itemId,
        quantity: l.quantity,
        options: l.options.map((o) => o.id),
        note: l.note,
      })),
      fulfilment_type: fulfilment,
      payment_method: payment,
      contact_phone: phone.trim(),
      idempotency_key: attemptKey,
    };
    if (isDelivery) {
      payload.residence = residence ? Number(residence) : null;
      payload.room_number = room.trim();
      payload.delivery_instructions = instructions.trim();
    }

    try {
      const order = await createOrder(payload);
      clear();
      navigate(`/orders/${order.reference}`, { replace: true, state: { placed: true } });
    } catch (err) {
      const found = fieldErrors(err);
      setErrors(Object.keys(found).length ? found : { detail: errorMessage(err) });
      setBusy(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="container py-5 text-center">
        <i className="bi bi-bag display-3 text-gold" />
        <h1 className="mt-3" style={{fontFamily: "'Plus Jakarta Sans', sans-serif"}}>Your cart is empty</h1>
        <p className="text-muted">Add something from the menu before checking out.</p>
        <Link to="/menu" className="btn btn-ce">Browse the menu</Link>
      </div>
    );
  }

  return (
    <div className="container py-5">
      <h1 className="fw-800 mb-4" style={{fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.02em"}}>Checkout</h1>

      {general.length > 0 && (
        <div className="alert alert-danger" role="alert">
          {general.map((message) => <div key={message}>{message}</div>)}
          {errors.items && <Link to="/cart" className="alert-link">Review your cart</Link>}
        </div>
      )}

      <form onSubmit={onSubmit} className="row g-4">
        <div className="col-lg-7">
          {/* 1. Collection or delivery */}
          <section className="panel mb-4">
            <fieldset>
              <legend className="h5">How would you like your order?</legend>
              <ChoiceCard
                name="fulfilment" value="collection" checked={!isDelivery} onChange={chooseFulfilment}
                icon="bi-shop" title="Collect at the cafeteria"
                text="Free. Pick it up when it's ready."
              />
              <ChoiceCard
                name="fulfilment" value="delivery" checked={isDelivery} onChange={chooseFulfilment}
                icon="bi-truck" title="Free campus delivery" disabled={deliveryDisabled}
                text={deliveryDisabled
                  ? "No delivery locations are available right now."
                  : "Delivered to your residence at no charge (KSh 0)."}
              />
            </fieldset>

            {isDelivery && (
              <div className="mt-3">
                {loadError && <div className="alert alert-warning small">{loadError}</div>}

                <div className="mb-3">
                  <label htmlFor="residence" className="form-label fw-semibold">Residence</label>
                  <select
                    id="residence" required
                    className={`form-select ${errors.residence ? "is-invalid" : ""}`}
                    value={residence} onChange={(e) => setResidence(e.target.value)}
                  >
                    <option value="">Choose your residence</option>
                    {residences.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  {errors.residence && <div className="invalid-feedback">{errors.residence}</div>}
                </div>

                <Field
                  id="room" label="Room number" placeholder="e.g. B12" required
                  value={room} onChange={(e) => setRoom(e.target.value)}
                  error={errors.room_number} maxLength={30}
                />
                <Field
                  id="instructions" label="Delivery instructions (optional)"
                  placeholder="e.g. Call me when you are outside"
                  value={instructions} onChange={(e) => setInstructions(e.target.value)}
                  error={errors.delivery_instructions} maxLength={255}
                />
              </div>
            )}
          </section>

          {/* 2. Contact */}
          <section className="panel mb-4">
            <h2 className="h5">Contact</h2>
            <Field
              id="phone" label="Phone number" type="tel" autoComplete="tel" required
              hint="Used for your M-Pesa payment and so the cafeteria or rider can reach you."
              value={phone} onChange={(e) => setPhone(e.target.value)}
              error={errors.contact_phone}
            />
          </section>

          {/* 3. Payment */}
          <section className="panel">
            <fieldset>
              <legend className="h5">Payment</legend>
              <ChoiceCard
                name="payment" value="mpesa" checked={payment === "mpesa"} onChange={setPayment}
                icon="bi-phone" title="M-Pesa" text="Pay from your phone."
              />
              <ChoiceCard
                name="payment" value="cash" checked={payment === "cash"} onChange={setPayment}
                icon="bi-cash-coin" title="Cash at collection"
                text={isDelivery ? "Not available for delivery orders." : "Pay in cash when you collect."}
                disabled={isDelivery}
              />
              {errors.payment_method && <div className="text-danger small">{errors.payment_method}</div>}

              {/* TEMPORARY: remove this notice when M-Pesa is live (Phase 6) */}
              <div className="alert alert-info small mt-3 mb-0">
                M-Pesa payment requests are being added in the next phase. For now your order is saved
                as <strong>unpaid</strong> and the cafeteria will confirm payment with you.
              </div>
            </fieldset>
          </section>
        </div>

        {/* Summary */}
        <div className="col-lg-5">
          <aside className="summary-card">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h5 mb-0" style={{fontFamily: "'Plus Jakarta Sans', sans-serif"}}>Order summary</h2>
              <Link to="/cart" className="small">Edit cart</Link>
            </div>

            {items.map((line) => (
              <div className="d-flex justify-content-between small mb-2" key={line.key}>
                <span>
                  {line.quantity} x {line.name}
                  {line.options.length > 0 && (
                    <span className="text-muted"> (+{line.options.map((o) => o.name).join(", ")})</span>
                  )}
                </span>
                <span>{formatKSh(lineTotalCents(line))}</span>
              </div>
            ))}

            <hr />
            <div className="d-flex justify-content-between mb-2">
              <span>Subtotal ({count} {count === 1 ? "item" : "items"})</span>
              <span>{formatKSh(subtotalCents)}</span>
            </div>
            <div className="d-flex justify-content-between mb-2">
              <span>{isDelivery ? "Delivery (free on campus)" : "Collection"}</span>
              <span>KSh 0</span>
            </div>
            <hr />
            <div className="d-flex justify-content-between fs-5 fw-bold mb-3">
              <span>Total</span>
              <span className="price">{formatKSh(subtotalCents)}</span>
            </div>

            <button type="submit" className="btn btn-ce w-100" disabled={busy}>
              {busy ? "Placing your order..." : `Place order · ${formatKSh(subtotalCents)}`}
            </button>
            <p className="small text-muted mt-3 mb-0">
              The cafeteria system confirms the final prices when your order is placed.
            </p>
          </aside>
        </div>
      </form>
    </div>
  );
}