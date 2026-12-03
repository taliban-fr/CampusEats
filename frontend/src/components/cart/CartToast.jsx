import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../../hooks/useCart";

export default function CartToast() {
  const { notice, dismissNotice } = useCart();

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(dismissNotice, 3500);
    return () => clearTimeout(timer);
  }, [notice, dismissNotice]);

  return (
    <div className="cart-toast-wrap" role="status" aria-live="polite">
      {notice && (
        <div className="cart-toast">
          <i className="bi bi-check-circle-fill text-gold" />
          <span>{notice.message}</span>
          <Link to="/cart" className="cart-toast-link" onClick={dismissNotice}>View cart</Link>
        </div>
      )}
    </div>
  );
}