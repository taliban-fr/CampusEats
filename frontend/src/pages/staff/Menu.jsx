import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  deleteCategory, errorMessage, getManageCategories, getManageItems, saveCategory, saveItem,
} from "../../services/api";
import { formatKSh, toCents } from "../../utils/money";

function StockBadge({ stock }) {
  if (!stock.tracked) return <span className="badge rounded-pill text-bg-secondary">Not tracked</span>;
  if (stock.quantity === 0) return <span className="badge rounded-pill text-bg-danger">Sold out</span>;
  if (stock.low) return <span className="badge rounded-pill text-bg-warning">Low: {stock.quantity}</span>;
  return <span className="badge rounded-pill text-bg-success">{stock.quantity} in stock</span>;
}

export default function StaffMenu() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("loading");
  const [error, setError] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [editing, setEditing] = useState(null);                 // { id, name } while renaming

  const loadItems = useCallback(async () => {
    try {
      const params = {};
      if (category) params.category = category;
      if (search.trim()) params.q = search.trim();
      setItems(await getManageItems(params));
      setView("ready");
    } catch {
      setView("error");
    }
  }, [category, search]);

  const loadCategories = useCallback(async () => {
    try { setCategories(await getManageCategories()); } catch { /* the items error covers it */ }
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadItems, 250);
    return () => clearTimeout(timer);
  }, [loadItems]);
  useEffect(() => { loadCategories(); }, [loadCategories]);

  async function run(action) {
    setError("");
    try { await action(); } catch (err) { setError(errorMessage(err)); }
  }

  const toggle = (item) =>
    run(async () => {
      const updated = await saveItem({ is_available: !item.is_available }, item.id);
      setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    });

  const addCategory = (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    run(async () => {
      await saveCategory({ name: newCategory.trim() });
      setNewCategory("");
      await loadCategories();
    });
  };

  const renameCategory = () =>
    run(async () => {
      await saveCategory({ name: editing.name.trim() }, editing.id);
      setEditing(null);
      await Promise.all([loadCategories(), loadItems()]);
    });

  const toggleCategory = (c) =>
    run(async () => {
      await saveCategory({ is_active: !c.is_active }, c.id);
      await loadCategories();
    });

  const removeCategory = (c) => {
    if (!window.confirm(`Delete the category "${c.name}"?`)) return;
    run(async () => {
      await deleteCategory(c.id);
      await loadCategories();
    });
  };

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
        <div>
          <p className="eyebrow mb-1">Manager</p>
          <h1 className="mb-0">Menu</h1>
        </div>
        <Link to="/staff/menu/items/new" className="btn btn-ce">
          <i className="bi bi-plus-lg me-1" /> Add item
        </Link>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <div className="row g-2 mb-3">
        <div className="col-md-6">
          <div className="input-group">
            <span className="input-group-text bg-white"><i className="bi bi-search" /></span>
            <input className="form-control" placeholder="Search items" value={search}
                   onChange={(e) => setSearch(e.target.value)} aria-label="Search items" />
          </div>
        </div>
        <div className="col-md-6">
          <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}
                  aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      {view === "error" && <div className="alert alert-danger">Couldn't load the menu.</div>}
      {view === "ready" && items.length === 0 && <p className="text-muted">No items match.</p>}

      {items.length > 0 && (
        <div className="panel p-0 table-responsive mb-5">
          <table className="table align-middle mb-0">
            <thead>
              <tr><th /><th>Item</th><th>Category</th><th className="text-end">Price</th><th>Available</th><th>Stock</th><th /></tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.image ? <img src={item.image} alt="" className="thumb-sm" /> : <div className="thumb-sm" />}
                  </td>
                  <td className="fw-semibold">{item.name}
                    {item.options.length > 0 && <div className="small text-muted fw-normal">{item.options.length} extra(s)</div>}
                  </td>
                  <td>{item.category_name}</td>
                  <td className="text-end">{formatKSh(toCents(item.price))}</td>
                  <td>
                    <div className="form-check form-switch">
                      <input className="form-check-input" type="checkbox" role="switch"
                             checked={item.is_available} onChange={() => toggle(item)}
                             aria-label={`${item.name} is available`} />
                    </div>
                  </td>
                  <td><StockBadge stock={item.stock} /></td>
                  <td className="text-end">
                    <Link to={`/staff/menu/items/${item.id}`} className="btn btn-ce-outline btn-sm">Edit</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="h4 mb-3">Categories</h2>
      <div className="panel">
        <form className="d-flex gap-2 mb-3" onSubmit={addCategory}>
          <input className="form-control" placeholder="New category name" value={newCategory}
                 onChange={(e) => setNewCategory(e.target.value)} aria-label="New category name" />
          <button className="btn btn-ce">Add</button>
        </form>

        {categories.map((c) => (
          <div key={c.id} className="d-flex flex-wrap align-items-center gap-3 py-2 border-top">
            <div className="flex-grow-1">
              {editing?.id === c.id ? (
                <div className="d-flex gap-2">
                  <input className="form-control form-control-sm" value={editing.name}
                         onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                         aria-label="Category name" />
                  <button type="button" className="btn btn-ce btn-sm" onClick={renameCategory}>Save</button>
                  <button type="button" className="btn btn-link btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                </div>
              ) : (
                <>
                  <strong>{c.name}</strong> <span className="text-muted small">{c.item_count} item(s)</span>
                </>
              )}
            </div>
            <div className="form-check form-switch mb-0">
              <input className="form-check-input" type="checkbox" role="switch" checked={c.is_active}
                     onChange={() => toggleCategory(c)} aria-label={`${c.name} is shown on the menu`} />
            </div>
            <button type="button" className="btn btn-sm btn-outline-secondary"
                    onClick={() => setEditing({ id: c.id, name: c.name })}>Rename</button>
            <button type="button" className="btn btn-sm btn-outline-danger"
                    onClick={() => removeCategory(c)}>Delete</button>
          </div>
        ))}
      </div>
    </>
  );
}