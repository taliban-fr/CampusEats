export default function FoodCard({ item, onAdd }) {
  const customizable = item.options && item.options.length > 0;

  return (
    <div className="card food-card h-100">
      <div className="food-img-wrap">
        {item.image ? (
          <img src={item.image} alt={item.name} loading="lazy" />
        ) : (
          <div className="food-img-placeholder"><i className="bi bi-egg-fried" /></div>
        )}
        <div className="food-badges">
          {!item.is_available && <span className="badge text-bg-dark">Sold out</span>}
          {customizable && item.is_available && (
            <span className="badge text-bg-warning">Customisable</span>
          )}
        </div>
      </div>

      <div className="card-body d-flex flex-column">
        <small className="text-muted">{item.category_name}</small>
        <h5 className="card-title font-display mb-1">{item.name}</h5>
        <p className="text-muted small flex-grow-1 mb-2">{item.description}</p>
        <div className="small text-muted mb-3">
          <i className="bi bi-clock me-1" />~{item.prep_minutes} min
        </div>
        <div className="d-flex justify-content-between align-items-center">
          <span className="price fs-5">KSh {Number(item.price).toLocaleString()}</span>
          <button
            className="btn btn-ce btn-sm"
            disabled={!item.is_available}
            onClick={() => onAdd && onAdd(item)}
          >
            <i className="bi bi-bag-plus me-1" /> Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
}