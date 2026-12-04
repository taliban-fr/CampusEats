import { Link } from "react-router-dom";
import aboutBannerImg from "../../assets/images/about1.jpg";
import aboutUsImg from "../../assets/images/about2.jpg";
import ctaBgImg from "../../assets/images/cta.jpg";

const values = [
  {
    icon: "bi-lightning-charge-fill",
    title: "Fast Ordering",
    text: "Order in seconds between lectures and skip long cafeteria queues during peak hours.",
  },
  {
    icon: "bi-heart-fill",
    title: "Freshly Prepared",
    text: "Every meal is cooked daily at the main campus cafeteria using wholesome ingredients.",
  },
  {
    icon: "bi-geo-alt-fill",
    title: "Campus Convenience",
    text: "Pick up right at the counter or enjoy free delivery straight to your campus residence.",
  },
];

const stats = [
  { figure: "10–15 min", label: "Average prep time" },
  { figure: "Free", label: "On-campus delivery" },
  { figure: "M-Pesa", label: "Instant STK checkout" },
];

export default function About() {
  return (
    <>
      {/* 1. Branded Header Banner */}
      <section className="menu-banner gold-rule py-5" style={{ "--banner-img": `url("${aboutBannerImg}")` }}>
        <div className="container position-relative">
          <p className="eyebrow mb-1">About us</p>
          <h1 className="text-white mb-2 hero-title">Skip the queue, not the flavour.</h1>
          <p className="mb-0 col-lg-7" style={{ color: "rgba(255, 255, 255, 0.85)" }}>
            Built for busy campus days—connecting students and staff directly to fresh cafeteria meals.
          </p>
        </div>
      </section>

      {/* 2. Story & Visual Split */}
      <section className="container py-5">
        <div className="row align-items-center g-5">
          <div className="col-lg-6">
            <span className="badge rounded-pill px-3 py-2 mb-3" style={{ background: "rgba(13, 79, 36, 0.1)", color: "#0d4f24", fontWeight: 700 }}>
              OUR STORY
            </span>
            <h2 className="fw-bold mb-3" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.02em" }}>
              Smart dining designed around your lecture timetable.
            </h2>
            <p className="text-muted">
              During breakfast, lunch, and the short breaks between lectures, campus cafeterias get crowded fast. Queues grow, orders get mixed up, and waiting times become hard to predict.
            </p>
            <p className="text-muted mb-4">
              <strong>CampusEats</strong> gives students and staff a simple way to browse daily menus online, pay seamlessly via M-Pesa, and follow their order from kitchen to table.
            </p>

            {/* Quick Stats Strip */}
            <div className="row g-3 pt-2 border-top">
              {stats.map((s) => (
                <div className="col-4" key={s.label}>
                  <div className="fw-bold fs-4" style={{ fontFamily: "'Outfit', sans-serif", color: "#0d4f24" }}>
                    {s.figure}
                  </div>
                  <div className="small text-muted">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="col-lg-6">
            <div className="rounded-4 overflow-hidden shadow-sm border">
              <img
                src={aboutUsImg}
                alt="Fresh meals served at the campus cafeteria"
                className="w-100"
                style={{ aspectRatio: "4 / 3", objectFit: "cover" }}
              />
            </div>
          </div>
        </div>

        {/* 3. Three Core Pillars in Elevated Cards */}
        <div className="row g-4 mt-4 pt-3">
          {values.map((v) => (
            <div className="col-md-4" key={v.title}>
              <div className="card food-card h-100 p-4">
                <div className="icon-circle mb-3">
                  <i className={`bi ${v.icon}`} />
                </div>
                <h5 className="mb-2">{v.title}</h5>
                <p className="text-muted mb-0">{v.text}</p>
              </div>
            </div>
          ))}
        </div>

        {/* 4. Bottom CTA Banner */}
        <div
          className="rounded-4 p-4 p-md-5 mt-5 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 text-white overflow-hidden"
          style={{
            background: `linear-gradient(95deg, rgba(6, 56, 15, 0.94) 0%, rgba(13, 79, 36, 0.82) 55%, rgba(6, 56, 15, 0.55) 100%), url(${ctaBgImg}) center/cover no-repeat`,
          }}
        >
          <div>
            <h3 className="fw-bold mb-1 text-white" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Ready to skip the lunch rush?
            </h3>
            <p className="mb-0" style={{ color: "rgba(255, 255, 255, 0.88)" }}>
              Explore today’s fresh menu and place your order in under a minute.
            </p>
          </div>
          <Link to="/menu" className="btn btn-ce btn-lg flex-shrink-0">
            Explore Menu <i className="bi bi-arrow-right ms-1" />
          </Link>
        </div>
      </section>
    </>
  );
}