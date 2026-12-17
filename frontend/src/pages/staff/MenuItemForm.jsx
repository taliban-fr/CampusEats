import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Field from "../../components/common/Field";
import {
  deleteItem, deleteOption, errorMessage, fieldErrors, getManageCategories, getManageItem,
  saveItem, saveOption,
} from "../../services/api";

const empty = { name: "", category: "", description: "", price: "", prep_minutes: 10, is_available: true };

function OptionRow({ option, onSaved, onDeleted }) {
  const [draft, setDraft] = useState({
    name: option.name, extra_price: option.extra_price, is_available: option.is_available,
  });
  const [error, setError] = useState("");
  const dirty =
    draft.name !== option.name ||
    Number(draft.extra_price) !== Number(option.extra_price) ||
    draft.is_available !== option.is_available;

  async function save() {
    setError("");
    try { onSaved(await saveOption(draft, option.id)); } catch (err) { setError(errorMessage(err)); }
  }
  async function remove() {
    setError("");
    try { await deleteOption(option.id); onDeleted(option.id); } catch (err) { setError(errorMessage(err)); }
  }

  return (
    <div className="py-2 border-top">
      <div className="d-flex flex-wrap gap-2 align-items-center">
        <input className="form-control form-control-sm w-auto flex-grow-1" value={draft.name}
               onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="Extra name" />
        <input className="form-control form-control-sm" style={{ width: 110 }} type="number" min="0" step="0.01"
               value={draft.extra_price} onChange={(e) => setDraft({ ...draft, extra_price: e.target.value })}
               aria-label="Extra price in KSh" />
        <div className="form-check form-switch mb-0">
          <input className="form-check-input" type="checkbox" role="switch" checked={draft.is_available}
                 onChange={(e) => setDraft({ ...draft, is_available: e.target.checked })} aria-label="Available" />
        </div>
        <button type="button" className="btn btn-ce btn-sm" disabled={!dirty} onClick={save}>Save</button>
        <button type="button" className="btn btn-outline-danger btn-sm" onClick={remove}>Remove</button>
      </div>
      {error && <div className="small text-danger mt-1">{error}</div>}
    </div>
  );
}

function NewOption({ itemId, onAdded }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");

  async function add(e) {
    e.preventDefault();
    setError("");
    try {
      onAdded(await saveOption({ food_item: itemId, name: name.trim(), extra_price: price || "0" }));
      setName("");
      setPrice("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <form className="pt-3 border-top" onSubmit={add}>
      <div className="d-flex flex-wrap gap-2">
        <input className="form-control form-control-sm w-auto flex-grow-1" placeholder="New extra, e.g. Extra cheese"
               value={name} onChange={(e) => setName(e.target.value)} required aria-label="New extra name" />
        <input className="form-control form-control-sm" style={{ width: 110 }} type="number" min="0" step="0.01"
               placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Extra price" />
        <button className="btn btn-ce btn-sm">Add extra</button>
      </div>
      {error && <div className="small text-danger mt-1">{error}</div>}
    </form>
  );
}

export default function StaffMenuItemForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState(empty);
  const [categories, setCategories] = useState([]);
  const [item, setItem] = useState(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(!isNew);

  useEffect(() => {
    let active = true;
    getManageCategories().then((c) => { if (active) setCategories(c); }).catch(() => {});
    if (id) {
      getManageItem(id)
        .then((data) => {
          if (!active) return;
          setItem(data);
          setForm({
            name: data.name, category: String(data.category), description: data.description,
            price: data.price, prep_minutes: data.prep_minutes, is_available: data.is_available,
          });
        })
        .catch(() => {})
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setSaved(false);
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    if (file) data.append("image", file);
    try {
      const result = await saveItem(data, id);
      if (isNew) {
        navigate(`/staff/menu/${result.id}`, { replace: true });
      } else {
        setItem(result);
        setFile(null);
        setSaved(true);
      }
    } catch (err) {
      const found = fieldErrors(err);
      setErrors(Object.keys(found).length ? found : { detail: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      await deleteItem(id);
      navigate("/staff/menu", { replace: true });
    } catch (err) {
      setErrors({ detail: errorMessage(err) });
    }
  }

  if (loading) return <p className="text-muted">Loading...</p>;
  if (!isNew && !item) {
    return (
      <div className="text-center py-5">
        <h1>Item not found</h1>
        <Link to="/staff/menu" className="btn btn-ce mt-3">Back to the menu</Link>
      </div>
    );
  }

  const photo = preview || item?.image;

  return (
    <>
      <Link to="/staff/menu" className="small"><i className="bi bi-arrow-left" /> Menu</Link>
      <h1 className="my-3">{isNew ? "New item" : item.name}</h1>

      {errors.detail && <div className="alert alert-danger" role="alert">{errors.detail}</div>}
      {saved && <div className="alert alert-success" role="status">Saved.</div>}

      <div className="row g-4">
        <div className="col-lg-7">
          <form className="panel" onSubmit={onSubmit}>
            <Field id="name" label="Name" required maxLength={150}
                   value={form.name} onChange={set("name")} error={errors.name} />

            <div className="mb-3">
              <label htmlFor="category" className="form-label fw-semibold">Category</label>
              <select id="category" required value={form.category} onChange={set("category")}
                      className={`form-select ${errors.category ? "is-invalid" : ""}`}>
                <option value="">Choose a category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {errors.category && <div className="invalid-feedback">{errors.category}</div>}
            </div>

            <div className="mb-3">
              <label htmlFor="description" className="form-label fw-semibold">Description</label>
              <textarea id="description" rows={3} className="form-control"
                        value={form.description} onChange={set("description")} />
            </div>

            <div className="row">
              <div className="col-md-6">
                <Field id="price" label="Price (KSh)" type="number" min="1" step="0.01" required
                       value={form.price} onChange={set("price")} error={errors.price} />
              </div>
              <div className="col-md-6">
                <Field id="prep" label="Preparation time (minutes)" type="number" min="1" required
                       value={form.prep_minutes} onChange={set("prep_minutes")} error={errors.prep_minutes} />
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="photo" className="form-label fw-semibold">Photo</label>
              {photo && <img src={photo} alt="" className="modal-img d-block mb-2" />}
              <input id="photo" type="file" accept="image/*" className="form-control"
                     onChange={(e) => setFile(e.target.files[0] || null)} />
              {errors.image && <div className="text-danger small mt-1">{errors.image}</div>}
              <div className="form-text">Bright, well-lit photos work best. They are shown at 4:3.</div>
            </div>

            <div className="form-check form-switch mb-3">
              <input id="available" className="form-check-input" type="checkbox" role="switch"
                     checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} />
              <label htmlFor="available" className="form-check-label">Available to order</label>
            </div>

            <button className="btn btn-ce" disabled={busy}>
              {busy ? "Saving..." : isNew ? "Create item" : "Save changes"}
            </button>
          </form>
        </div>

        <div className="col-lg-5">
          {isNew ? (
            <div className="panel text-muted">Save the item first, then you can add extras such as extra cheese.</div>
          ) : (
            <>
              <section className="panel mb-4">
                <h2 className="h5 mb-3">Extras</h2>
                {item.options.length === 0 && <p className="text-muted">No extras yet.</p>}
                {item.options.map((o) => (
                  <OptionRow
                    key={o.id} option={o}
                    onSaved={(updated) => setItem((p) => ({ ...p, options: p.options.map((x) => (x.id === updated.id ? updated : x)) }))}
                    onDeleted={(optionId) => setItem((p) => ({ ...p, options: p.options.filter((x) => x.id !== optionId) }))}
                  />
                ))}
                <NewOption itemId={item.id} onAdded={(o) => setItem((p) => ({ ...p, options: [...p.options, o] }))} />
              </section>

              <section className="panel">
                <h2 className="h5 mb-2">Stock</h2>
                <p className="small text-muted mb-2">
                  {item.stock.tracked ? `${item.stock.quantity} in stock.` : "Stock is not tracked for this item."}
                </p>
                <Link to="/staff/inventory" className="btn btn-ce-outline btn-sm">Manage stock</Link>
                <hr />
                <button type="button" className="btn btn-outline-danger btn-sm" onClick={remove}>Delete item</button>
                <div className="small text-muted mt-1">Items that were ordered before can only be switched off.</div>
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}