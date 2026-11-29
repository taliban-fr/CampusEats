export default function About() {
  return (
    <div className="container py-5">
      <div className="col-lg-8">
        <p className="eyebrow mb-1">About us</p>
        <h1 className="mb-3">Skip the queue, not the flavour</h1>
        <p>
          During breakfast, lunch and the short breaks between lectures, campus
          cafeterias get busy. Queues grow, orders get mixed up and waiting times
          are hard to predict.
        </p>
        <p>
          CampusEats gives students and staff a simple way to order online,
          choose cafeteria collection or free delivery to campus residences,
          and follow their order from kitchen to table.
        </p>
        <div className="row g-4 mt-2">
          {[
            ["bi-lightning-charge", "Fast", "Order in seconds between lectures."],
            ["bi-heart", "Fresh", "Meals prepared daily by the cafeteria."],
            ["bi-geo-alt", "Convenient", "Collect on campus or get it delivered free."],
          ].map(([icon, title, text]) => (
            <div className="col-md-4" key={title}>
              <div className="icon-circle mb-2"><i className={`bi ${icon}`} /></div>
              <strong>{title}</strong>
              <p className="text-muted small mb-0">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}