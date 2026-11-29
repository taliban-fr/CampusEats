import { Link } from "react-router-dom";
import Brand from "../common/Brand";

export default function Footer() {
  return (
    <footer className="bg-ce-deep pt-5 pb-3 mt-5">
      <div className="container">
        <div className="row g-4">
          <div className="col-lg-4">
            <div className="mb-3">
              <Brand />
            </div>
            <p className="small opacity-75">
              Order smart. Eat fresh. Skip the queue. Your campus cafeteria,
              one tap away.
            </p>
          </div>

          <div className="col-6 col-lg-2">
            <h6 className="text-gold">Quick links</h6>
            <ul className="list-unstyled small">
              <li><Link className="footer-link" to="/menu">Menu</Link></li>
              <li><Link className="footer-link" to="/about">About Us</Link></li>
              <li><Link className="footer-link" to="/contact">Contact Us</Link></li>
            </ul>
          </div>

          <div className="col-6 col-lg-3">
            <h6 className="text-gold">Ordering</h6>
            <ul className="list-unstyled small opacity-75">
              <li>Collect at the cafeteria</li>
              <li>Free delivery to campus residences</li>
              <li>Pay with M-Pesa or cash</li>
            </ul>
          </div>

          <div className="col-lg-3">
            <h6 className="text-gold">Visit us</h6>
            <ul className="list-unstyled small opacity-75">
              <li><i className="bi bi-geo-alt me-2" />University Cafeteria, Main Campus</li>
              <li><i className="bi bi-clock me-2" />Mon–Fri, 7:00 am – 6:00 pm</li>
              <li><i className="bi bi-envelope me-2" />cafeteria@university.ac.ke</li>
            </ul>
          </div>
        </div>

        <hr className="border-secondary mt-4" />
        <small className="opacity-75">
          © {new Date().getFullYear()} CampusEats. All rights reserved.
        </small>
      </div>
    </footer>
  );
}