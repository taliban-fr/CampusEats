import { Link } from "react-router-dom";
import QuantityStepper from "../../components/common/QuantityStepper";
import { useCart } from "../../hooks/useCart";
import { formatKSh, lineTotalCents, lineUnitCents } from "../../utils/money";

export default function Cart() {
  const { items, count, subtotalCents, updateQuantity, removeItem, clear } = useCart();

  if (items.length === 0) {
    return (
      <div className="container py-5 text-center">
        <i className="bi bi-bag display-3 text-gold" />
        <h1 className="mt-3"style={{fontFamily: "'Plus Jakarta Sans', sans-serif"}} >Your cart is empty</h1>
        <p className="text-muted">Add something delicious from the menu.</p>
        <Link to="/menu" className="btn btn-ce">Browse the menu</Link>
      </div>
    );
  }

  return (
    <div className="container py-5">
      <h1
        className="fw-bold mb-4"
        style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.02em" }}
      >
        Your cart <small className="text-muted fs-6 fw-normal">({count} {count === 1 ? "item" : "items"})</small>
      </h1>

      <div className="row g-4">
        <div className="col-lg-8">
          {items.map((line) => (
            <article className="cart-line" key={line.key}>
              {line.image ? <img src={line.image} alt="" className="cart-thumb" /> : <div className="cart-thumb" />}

              <div className="flex-grow-1">
                <div className="d-flex justify-content-between gap-3">
                  <h2
                    className="h5 fw-bold mb-1"
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: "#0f172a" }}
                  >
                    {line.name}
                  </h2>
                  <strong style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 800 }}>
                    {formatKSh(lineTotalCents(line))}
                  </strong>
                </div>

                {line.options.length > 0 && (
                  <ul className="list-unstyled small text-muted mb-1">
                    {line.options.map((o) => (
                      <li key={o.id}>+ {o.name} ({formatKSh(o.extraCents)})</li>
                    ))}
                  </ul>
                )}
                {line.note && <p className="small fst-italic mb-1">&ldquo;{line.note}&rdquo;</p>}
                <p className="small text-muted mb-2">{formatKSh(lineUnitCents(line))} each</p>

                <div className="d-flex align-items-center gap-3">
                  <QuantityStepper
                    value={line.quantity}
                    label={`Quantity of ${line.name}`}
                    onChange={(q) => updateQuantity(line.key, q)}
                  />
                  <button type="button" className="btn btn-sm btn-link text-danger" onClick={() => removeItem(line.key)}>
                    <i className="bi bi-trash" /> Remove
                  </button>
                </div>
              </div>
            </article>
          ))}

          <div className="d-flex justify-content-between align-items-center">
            <Link to="/menu" className="btn btn-ce-outline">
              <i className="bi bi-arrow-left me-1" /> Explore More Meals
            </Link>
            <button type="button" className="btn btn-link text-danger" onClick={clear}>Clear cart</button>
          </div>
        </div>

        <div className="col-lg-4">
          <aside className="summary-card">
            <h2 className="h5 mb-3" style={{fontFamily: "'Plus Jakarta Sans', sans-serif"}}>Order summary</h2>
            <div className="d-flex justify-content-between mb-2">
              <span>Subtotal</span><span>{formatKSh(subtotalCents)}</span>
            </div>
            <div className="d-flex justify-content-between mb-2">
              <span>Delivery</span><span className="fw-semibold">Free (KSh 0)</span>
            </div>
            <hr />
            <div className="d-flex justify-content-between fs-5 fw-bold mb-3">
              <span>Estimated total</span><span className="price">{formatKSh(subtotalCents)}</span>
            </div>
            <Link to="/checkout" className="btn btn-ce w-100">Proceed to checkout</Link>
            <p className="small text-muted mt-3 mb-0">
              Your order will be processed & confirmed by the Cafeteria Staff when your order is placed.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}