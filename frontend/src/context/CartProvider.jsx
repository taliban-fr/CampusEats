import { useCallback, useEffect, useMemo, useState } from "react";
import { CartContext } from "./cart-context";
import { lineTotalCents, toCents } from "../utils/money";

const STORAGE_KEY = "campuseats.cart.v1";
const MAX_QTY = 20;

function loadCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    // keep only well-formed lines
    return parsed.filter(
      (l) => l && typeof l.key === "string" && Array.isArray(l.options)
        && Number.isFinite(l.unitCents) && Number.isInteger(l.quantity)
    );
  } catch {
    return [];
  }
}

// Same dish + same options + same note = same cart line (quantities merge)
function lineKey(itemId, options, note) {
  const ids = options.map((o) => o.id).sort((a, b) => a - b).join("-");
  return `${itemId}:${ids}:${note.toLowerCase()}`;
}

export default function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage full or blocked: the cart still works for this visit */
    }
  }, [items]);

  const addItem = useCallback((item, { options = [], quantity = 1, note = "" } = {}) => {
    const cleanOptions = options.map((o) => ({
      id: o.id, name: o.name, extraCents: toCents(o.extra_price),
    }));
    const cleanNote = note.trim();
    const key = lineKey(item.id, cleanOptions, cleanNote);

    setItems((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) =>
          l.key === key ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + quantity) } : l
        );
      }
      return [...prev, {
        key, itemId: item.id, name: item.name, image: item.image || "",
        unitCents: toCents(item.price), options: cleanOptions,
        quantity: Math.min(MAX_QTY, quantity), note: cleanNote,
      }];
    });
    setNotice({ id: Date.now(), message: `${item.name} added to your cart` });
  }, []);

  const updateQuantity = useCallback((key, quantity) => {
    const q = Math.max(1, Math.min(MAX_QTY, quantity));
    setItems((prev) => prev.map((l) => (l.key === key ? { ...l, quantity: q } : l)));
  }, []);

  const removeItem = useCallback((key) => {
    setItems((prev) => prev.filter((l) => l.key !== key));
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const dismissNotice = useCallback(() => setNotice(null), []);

  const value = useMemo(() => ({
    items,
    count: items.reduce((n, l) => n + l.quantity, 0),
    subtotalCents: items.reduce((sum, l) => sum + lineTotalCents(l), 0),
    addItem, updateQuantity, removeItem, clear, notice, dismissNotice,
  }), [items, notice, addItem, updateQuantity, removeItem, clear, dismissNotice]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}