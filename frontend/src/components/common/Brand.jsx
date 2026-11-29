import { Link } from "react-router-dom";
import logo from "../../assets/images/logo.png";

export default function Brand({ onClick }) {
  return (
    <Link to="/" className="brand" onClick={onClick} aria-label="CampusEats home">
      <span className="brand-mark">
        <img src={logo} alt="CampusEats logo" />
      </span>
      <span className="brand-text">
        <span className="brand-name">
          Campus<span className="text-gold">Eats</span>
        </span>
        <span className="brand-sub">Fresh & Fast</span>
      </span>
    </Link>
  );
}