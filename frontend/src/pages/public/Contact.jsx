import { useState } from "react";
import Field from "../../components/common/Field";
import contactBannerImg from "../../assets/images/contactus.jpeg";

const details = [
  { icon: "bi-geo-alt-fill", title: "Visit us", text: "University Cafeteria, Main Campus", sub: "Ground Floor, Student Centre" },
  { icon: "bi-clock-fill", title: "Opening hours", text: "Mon–Fri, 7:00 am – 6:00 pm", sub: "Sat: 8:00 am – 3:00 pm" },
  { icon: "bi-envelope-fill", title: "Email", text: "cafeteria@university.ac.ke", sub: "Replies within 2 hours" },
  { icon: "bi-telephone-fill", title: "Phone & WhatsApp", text: "+254 700 000 000", sub: "For urgent order support" },
];

export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", topic: "Order inquiry", message: "" });
  const [sent, setSent] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function handleSubmit(e) {
    e.preventDefault();
    setSent(true);
    setForm({ name: "", email: "", topic: "Order inquiry", message: "" });
  }

  return (
    <>
      {/* 1. Branded Header Banner */}
      <section className="menu-banner gold-rule py-5" style={{ "--banner-img": `url("${contactBannerImg}")` }}>
        <div className="container position-relative">
          <p className="eyebrow mb-1">Contact us</p>
          <h1 className="text-white mb-2 fw-bold fs-25" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            We’d love to hear from you.
          </h1>
          <p className="mb-0 col-lg-7" style={{ color: "rgba(255, 255, 255, 0.85)" }}>
            Questions about an active order, campus residence delivery, or dietary requests? Reach out anytime.
          </p>
        </div>
      </section>

      <section className="container py-5">
        {/* 2. Top 4 Contact Cards */}
        <div className="row g-4 mb-5">
          {details.map((d) => (
            <div className="col-md-6 col-lg-3" key={d.title}>
              <div className="card food-card h-100 p-4">
                <div className="icon-circle mb-3">
                  <i className={`bi ${d.icon}`} />
                </div>
                <h5 className="mb-1">{d.title}</h5>
                <p className="fw-semibold text-dark mb-1 small">{d.text}</p>
                <span className="text-muted small">{d.sub}</span>
              </div>
            </div>
          ))}
        </div>

        {/* 3. Message Form + Quick Help Panel */}
        <div className="row g-4 align-items-stretch">
          <div className="col-lg-7">
            <div className="card food-card h-100 p-4 p-md-5">
              <h3 className="fw-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.02em" }}>
                Send us a message
              </h3>
              <p className="text-muted small mb-4">
                Fill in the form below and our cafeteria support team will get back to you shortly.
              </p>

              {sent && (
                <div className="alert alert-success d-flex align-items-center gap-2 py-2 small" role="alert">
                  <i className="bi bi-check-circle-fill" />
                  <span>Thank you! Your message has been received by the cafeteria team.</span>
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="row">
                  <div className="col-md-6">
                    <Field
                      id="contact_name"
                      label="Full name"
                      placeholder="Jane Wanjiku"
                      value={form.name}
                      onChange={set("name")}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <Field
                      id="contact_email"
                      label="Email address"
                      type="email"
                      placeholder="jane@students.ac.ke"
                      value={form.email}
                      onChange={set("email")}
                      required
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="contact_topic" className="form-label fw-semibold">Topic</label>
                  <select
                    id="contact_topic"
                    className="form-select"
                    value={form.topic}
                    onChange={set("topic")}
                  >
                    <option value="Order inquiry">Active order / delivery inquiry</option>
                    <option value="M-Pesa payment">M-Pesa payment support</option>
                    <option value="Menu & allergens">Menu & allergen information</option>
                    <option value="Feedback">General feedback</option>
                  </select>
                </div>

                <div className="mb-4">
                  <label htmlFor="contact_message" className="form-label fw-semibold">Message</label>
                  <textarea
                    id="contact_message"
                    rows="4"
                    className="form-control"
                    placeholder="How can we help you today?"
                    value={form.message}
                    onChange={set("message")}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-ce px-4 py-2 fw-bold">
                  Send Message <i className="bi bi-send ms-1" />
                </button>
              </form>
            </div>
          </div>

          {/* Right Quick Campus Support Card */}
          <div className="col-lg-5">
            <div
              className="rounded-4 p-4 p-md-5 h-100 text-white d-flex flex-column justify-content-between"
              style={{ background: "linear-gradient(165deg, #06380f 0%, #0d4f24 100%)" }}
            >
              <div>
                <span className="badge rounded-pill px-3 py-2 mb-3" style={{ background: "rgba(244, 221, 87, 0.18)", color: "#f4dd57", fontWeight: 700 }}>
                  QUICK HELP
                </span>
                <h3 className="fw-bold mb-3 text-white" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Need help with an order right now?
                </h3>
                <p className="small mb-4" style={{ color: "rgba(255, 255, 255, 0.82)" }}>
                  For immediate updates on a meal currently in preparation or out for residence delivery, call our counter desk directly with your order number.
                </p>

                <div className="d-grid gap-3 small">
                  <div className="p-3 rounded-3" style={{ background: "rgba(255, 255, 255, 0.08)" }}>
                    <div className="fw-bold text-gold mb-1">Where do you deliver?</div>
                    <div style={{ color: "rgba(255, 255, 255, 0.85)" }}>
                      All on-campus hostels, residence halls, and academic blocks free of charge.
                    </div>
                  </div>
                  <div className="p-3 rounded-3" style={{ background: "rgba(255, 255, 255, 0.08)" }}>
                    <div className="fw-bold text-gold mb-1">M-Pesa prompt delayed?</div>
                    <div style={{ color: "rgba(255, 255, 255, 0.85)" }}>
                      Ensure your phone screen is unlocked and SIM toolkit is active, then retry from your order page.
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-4 border-top border-white border-opacity-10 small" style={{ color: "rgba(255, 255, 255, 0.78)" }}>
                <i className="bi bi-shield-check text-gold me-2" />
                Verified Campus Cafeteria Service
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}