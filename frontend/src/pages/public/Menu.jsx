import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getMenuItems, getCategories } from "../../services/api";
import FoodCard from "../../components/food/FoodCard";

function SkeletonCard() {
  return (
    <div className="card food-card h-100">
      <div className="skeleton" style={{ aspectRatio: "4 / 3" }} />
      <div className="card-body">
        <div className="skeleton mb-2" style={{ height: 14, width: "40%", borderRadius: 6 }} />
        <div className="skeleton mb-2" style={{ height: 20, width: "70%", borderRadius: 6 }} />
        <div className="skeleton" style={{ height: 14, width: "90%", borderRadius: 6 }} />
      </div>
    </div>
  );
}

export default function Menu() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") || "";

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const chooseCategory = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("category", id);
    else next.delete("category");
    setParams(next);
  };

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const query = {};
    if (category) query.category = category;
    if (search.trim()) query.search = search.trim();

    const timer = setTimeout(() => {
      getMenuItems(query)
        .then((data) => { setItems(data); setError(""); })
        .catch(() => setError("We couldn't load the menu. Please try again."))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [category, search]);

  return (
    <>
      <section className="menu-banner gold-rule py-5">
        <div className="container position-relative">
          <p className="eyebrow mb-1">Our menu</p>
          <h1 className="text-white mb-1 fw-bold fs-25" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            What do you fancy today?
          </h1>
          <p className="mb-0" style={{ color: "rgba(255, 255, 255, 0.85)" }}>
            Fresh meals, made daily at the campus cafeteria.
          </p>
        </div>
      </section>

      <div className="filter-bar py-3">
        <div className="container">
          <div className="row g-3 align-items-center">
            <div className="col-lg-4">
              <div className="input-group">
                <span className="input-group-text bg-white"><i className="bi bi-search" /></span>
                <input
                  className="form-control"
                  placeholder="Search meals..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search meals"
                />
              </div>
            </div>
            <div className="col-lg-8">
              <div className="pill-row">
                <button className={`pill ${!category ? "active" : ""}`} onClick={() => chooseCategory("")}>
                  All
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    className={`pill ${String(c.id) === category ? "active" : ""}`}
                    onClick={() => chooseCategory(c.id)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container py-4">
        {error && <div className="alert alert-danger">{error}</div>}

        {!loading && !error && (
          <p className="text-muted small">
            {items.length} {items.length === 1 ? "meal" : "meals"} found
          </p>
        )}

        <div className="row g-4">
          {loading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div className="col-12 col-md-6 col-lg-4" key={i}><SkeletonCard /></div>
              ))
            : items.map((item) => (
                <div className="col-12 col-md-6 col-lg-4" key={item.id}>
                  <FoodCard item={item} />
                </div>
              ))}
        </div>

        {!loading && !error && items.length === 0 && (
          <div className="text-center py-5">
            <i className="bi bi-emoji-frown display-4 text-muted" />
            <h5 className="mt-3">No meals found</h5>
            <p className="text-muted">Try a different search or category.</p>
            <button className="btn btn-ce-outline" onClick={() => { setSearch(""); chooseCategory(""); }}>
              Clear filters
            </button>
          </div>
        )}
      </div>
    </>
  );
}