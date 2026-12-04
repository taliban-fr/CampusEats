import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMenuItems, getCategories } from "../../services/api";
import FoodCard from "../../components/food/FoodCard";
import heroImg from "../../assets/images/hero.jpg";
import deliveryImg from "../../assets/images/delivery.jpg";

const perks = [
  ["bi-egg-fried", "Fresh Meals", "Always fresh"],
  ["bi-lightning-charge-fill", "Fast Service", "Quick & reliable"],
  ["bi bi-bicycle", "Free Delivery", "To your residence"],
  ["bi-shield-check", "Secure Payment", "M-Pesa & Cash"],
];

const steps = [
  {
    num: "STEP 01",
    icon: "bi-person-plus",
    title: "Create an account",
    text: "Sign up in seconds with your campus email and M-Pesa phone number—or log in if you already have one.",
    to: "/register",
    cta: "Sign up now",
  },
  {
    num: "STEP 02",
    icon: "bi-search",
    title: "Pick your meal",
    text: "Browse today’s fresh campus cafeteria menu, filter by category, and customise your order.",
    to: "/menu",
    cta: "Browse menu",
  },
  {
    num: "STEP 03",
    icon: "bi-geo-alt",
    title: "Collect or get it delivered",
    text: "Choose quick counter collection or enjoy free delivery straight to your campus residence.",
  },
  {
    num: "STEP 04",
    icon: "bi-phone",
    title: "Pay and track",
    text: "Pay securely via M-Pesa or cash and follow your meal’s preparation status in real time.",
  },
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
            <h2 className="fw-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif"}}>
              Our Signature Meals
            </h2>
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
      <section id="how-it-works" className="container py-5">
        <div className="text-center mx-auto mb-5" style={{ maxWidth: "560px" }}>
          <p className="eyebrow mb-1" style={{ color: "var(--ce-green-700)" }}>Simple as 1 · 2 · 3 · 4</p>
          <h2 className="fw-bold mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.02em", color: "#0f172a" }}>
            How it works
          </h2>
          <p className="text-muted mb-0">
            From sign-up to campus delivery in four quick steps.
          </p>
        </div>

        <div className="row g-4">
        {steps.map((s) => {
          const content = (
            <>
              <div className="step-header">
                <div className="icon-circle mb-0">
                  <i className={`bi ${s.icon}`} />
                </div>
                <span className="step-number">{s.num}</span>
              </div>
              <h5 className="step-title">{s.title}</h5>
              <p className="step-desc">{s.text}</p>
              {s.cta && (
                <span className="d-inline-flex align-items-center gap-1 mt-3 small fw-bold" style={{ color: "var(--ce-green-700)" }}>
                  {s.cta} <i className="bi bi-arrow-right" />
                </span>
              )}
            </>
          );

          return (
            <div className="col-md-6 col-lg-3" key={s.num}>
              {s.to ? (
                <Link to={s.to} className="step-card d-flex flex-column text-decoration-none">
                  {content}
                </Link>
              ) : (
                <div className="step-card d-flex flex-column">{content}</div>
              )}
            </div>
          );
        })}
      </div>
      </section>

      {/* DELIVERY BANNER */}
      <section className="container py-5">
          <div className="delivery-banner" style={{ "--banner-img": `url(${deliveryImg})` }}>
          <div className="row align-items-center g-4">
            <div className="col-lg-5 d-flex align-items-center gap-4">
              <i className="bi bi-bicycle delivery-icon" />
              <div>
                <h3 className="mb-0">Craving something?</h3>
                <h2 className="display-6 fw-bold mb-0" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  We'll deliver it.
                </h2>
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