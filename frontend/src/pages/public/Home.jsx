import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMenuItems, getCategories } from "../../services/api";
import FoodCard from "../../components/food/FoodCard";
import heroImg from "../../assets/images/hero.jpg";
import deliveryImg from "../../assets/images/delivery.jpg";

const perks = [
  ["bi-egg-fried", "Fresh Meals", "Always fresh"],
  ["bi-lightning-charge-fill", "Fast Service", "Quick & reliable"],
  ["bi-truck", "Free Delivery", "To your residence"],
  ["bi-shield-check", "Secure Payment", "M-Pesa & Cash"],
];

const steps = [
  ["bi-search", "1. Pick your meal", "Browse the menu and customise your order."],
  ["bi-geo-alt", "2. Collect or get it delivered", "Choose cafeteria collection or free delivery to your residence."],
  ["bi-phone", "3. Pay and track", "Pay with M-Pesa or cash and follow your order's progress."],
];

const deliveryPoints = [
  "Free delivery to campus residences",
  "Follow your order status online",
  "Fast and reliable service",
];

export default function Home() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    getMenuItems().then(setItems).catch(() => {});
    getCategories().then(setCategories).catch(() => {});
  }, []);

  const popular = items.filter((i) => i.is_available).slice(0, 4);

  return (
    <>
      {/* HERO */}
      <section className="hero-photo" style={{ backgroundImage: `url(${heroImg})` }}>
        <div className="container">
          <div className="hero-stamp d-none d-lg-block">
            Free Delivery <span>on Campus</span>
          </div>

          <span className="hero-tag hero-anim" style={{ "--d": "0.05s" }}>
            <span aria-hidden="true">🌿</span>
            Fresh Food • Healthy Choices • Better Learning
          </span>

          <h1 className="hero-title">
            <span className="hero-line-1 hero-anim" style={{ "--d": "0.15s" }}>
              Fresh Campus Meals
            </span>
            <span className="hero-line-2 hero-anim" style={{ "--d": "0.3s" }}>
              Made with perfection.
            </span>
          </h1>

          <p className="lead hero-lead hero-anim col-lg-6" style={{ "--d": "0.45s" }}>
            Order your favourite meals from our campus cafeteria and enjoy free
            delivery to your residence.
          </p>

          <div className="d-flex flex-wrap gap-3 hero-anim" style={{ "--d": "0.6s" }}>
            <Link to="/menu" className="btn btn-ce btn-lg">
              Order Now <i className="bi bi-arrow-right ms-1" />
            </Link>
            <a href="#how-it-works" className="btn btn-outline-light btn-lg rounded-pill">
              How it works
            </a>
          </div>
        </div>
      </section>

      {/* PERKS BAR (overlaps the hero) */}
      <div className="container">
        <div className="perks-bar row g-0">
          {perks.map(([icon, title, text]) => (
            <div className="col-6 col-lg-3" key={title}>
              <div className="perk">
                <i className={`bi ${icon}`} />
                <div className="lh-sm">
                  <strong className="d-block">{title}</strong>
                  <small>{text}</small>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* POPULAR MENU */}
      <section className="container py-5">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <p className="eyebrow mb-1">Our menu</p>
            <h2 className="mb-1">Popular Menu</h2>
            <p className="text-muted mb-0">Delicious meals, crafted with care.</p>
          </div>
          <Link to="/menu" className="btn btn-ce-outline">
            View Full Menu <i className="bi bi-arrow-right ms-1" />
          </Link>
        </div>

        <div className="row g-4">
          {popular.map((item) => (
            <div className="col-12 col-md-6 col-lg-3" key={item.id}>
              <FoodCard item={item} />
            </div>
          ))}
        </div>

        {categories.length > 0 && (
          <div className="mt-4 d-flex flex-wrap align-items-center gap-2">
            <span className="text-muted">Browse by category:</span>
            {categories.map((c) => (
              <Link key={c.id} to={`/menu?category=${c.id}`} className="pill text-decoration-none">
                {c.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="bg-ce-sand py-5">
        <div className="container">
          <p className="eyebrow mb-1">Simple as 1-2-3</p>
          <h2 className="mb-4">How it works</h2>
          <div className="row g-4">
            {steps.map(([icon, title, text]) => (
              <div className="col-md-4" key={title}>
                <div className="icon-circle bg-white mb-3"><i className={`bi ${icon}`} /></div>
                <h5 className="fw-bold">{title}</h5>
                <p className="text-muted mb-0">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DELIVERY BANNER */}
      <section className="container py-5">
          <div className="delivery-banner" style={{ "--banner-img": `url(${deliveryImg})` }}>
          <div className="row align-items-center g-4">
            <div className="col-lg-5 d-flex align-items-center gap-4">
              <i className="bi bi-truck delivery-icon" />
              <div>
                <h3 className="mb-0">Craving something?</h3>
                <h2 className="display-6 fw-bold mb-0">We'll deliver it.</h2>
              </div>
            </div>
            <div className="col-lg-4">
              <ul className="list-unstyled mb-0 delivery-checks">
                {deliveryPoints.map((t) => (
                  <li key={t}><i className="bi bi-check-circle-fill" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="col-lg-3 text-lg-end">
              <Link to="/menu" className="btn btn-ce btn-lg">
                Order Now <i className="bi bi-arrow-right ms-1" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}