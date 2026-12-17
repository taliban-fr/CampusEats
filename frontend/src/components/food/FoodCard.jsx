import { useCallback, useState } from "react";
import ItemModal from "./ItemModal";
import { useCart } from "../../hooks/useCart";
import { formatKSh, toCents } from "../../utils/money";

export default function FoodCard({ item }) {
  const { addItem } = useCart();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  const customizable = item.options && item.options.length > 0;
  const available = item.is_available;

  const handleAdd = () => {
    if (customizable) setOpen(true);
    else addItem(item);
  };

  const image = item.image ? (
    <img src={item.image} alt={item.name} loading="lazy" />
  ) : (
    <div className="food-img-placeholder"><i className="bi bi-egg-fried" /></div>
  );

  return (
    <div className="card food-card h-100">
      <div className="food-img-wrap">
        <button
          type="button" className="food-open" disabled={!available}
          aria-label={`View details for ${item.name}`} onClick={() => setOpen(true)}
        >
          {image}
        </button>
        <div className="food-badges">
          {!available && <span className="badge text-bg-dark">Sold out</span>}
          {customizable && available && <span className="badge text-bg-warning">Customisable</span>}
          {available && item.stock_left != null && (
            <span className="badge text-bg-danger">Only {item.stock_left} left</span>
          )}
        </div>
      </div>

      <div className="card-body d-flex flex-column">
        <small className="text-muted">{item.category_name}</small>
        <h5 className="card-title font-display mb-1">
          <button type="button" className="btn-link-plain" disabled={!available} onClick={() => setOpen(true)}>
            {item.name}
          </button>
        </h5>
        <p className="text-muted small flex-grow-1 mb-2">{item.description}</p>
        <div className="small text-muted mb-3">
          <i className="bi bi-clock me-1" />~{item.prep_minutes} min
        </div>
        <div className="d-flex justify-content-between align-items-center">
          <span className="price fs-5">{formatKSh(toCents(item.price))}</span>
          <button className="btn btn-ce btn-sm" disabled={!available} onClick={handleAdd}>
            <i className="bi bi-bag-plus me-1" /> Add to Cart
          </button>
        </div>
      </div>

      {open && <ItemModal item={item} onClose={close} />}
    </div>
  );
}