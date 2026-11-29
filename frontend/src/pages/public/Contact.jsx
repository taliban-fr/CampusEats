const details = [
  ["bi-geo-alt", "Visit us", "University Cafeteria, Main Campus"],
  ["bi-clock", "Opening hours", "Mon–Fri, 7:00 am – 6:00 pm"],
  ["bi-envelope", "Email", "cafeteria@university.ac.ke"],
  ["bi-telephone", "Phone", "+254 700 000 000"],
];

export default function Contact() {
  return (
    <div className="container py-5">
      <p className="eyebrow mb-1">Contact</p>
      <h1 className="mb-4">We'd love to hear from you</h1>
      <div className="row g-4">
        {details.map(([icon, title, text]) => (
          <div className="col-md-6 col-lg-3" key={title}>
            <div className="card food-card h-100 p-3">
              <div className="icon-circle mb-3"><i className={`bi ${icon}`} /></div>
              <strong>{title}</strong>
              <span className="text-muted">{text}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}