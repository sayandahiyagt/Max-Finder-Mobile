import { Suspense } from "react";
import { listReunions } from "../lib/reunions";
import { PhotoFrame } from "./photo-frame";
import styles from "./reunions-carousel.module.css";

const foundDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

async function ReunionCards() {
  const reunions = await listReunions().catch(() => null);
  if (!reunions) return <p role="status">Could not load reunions. Try refreshing this page.</p>;
  if (!reunions.length) return <p>No shared reunions yet.</p>;

  return (
    <div className={styles.viewport} role="group" aria-label="Reunion cards"
      tabIndex={reunions.length > 1 ? 0 : undefined}>
      <ul className={styles.cards} role="list">
        {reunions.map(({ id, petName, species, breed, description, locationLabel, foundAt, photo }) => (
          <li className="report-card" key={id}>
            <PhotoFrame src={photo?.src ?? null} framing={photo?.framing} alt={petName} />
            <div className={`report-card-details ${styles.details}`}>
              <h3>{petName}</h3>
              <p>{species}{breed && ` · ${breed}`}</p>
              <p className={styles.found}>Marked found <time dateTime={foundAt.toISOString()}>{foundDate.format(foundAt)}</time></p>
              {locationLabel && <p>Last seen: {locationLabel}</p>}
              <p className={styles.description}>{description}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReunionsCarousel() {
  return (
    <section className={styles.section} aria-labelledby="reunions-title">
      <h2 id="reunions-title">Reunited pets</h2>
      <Suspense fallback={<p role="status">Loading reunions…</p>}>
        <ReunionCards />
      </Suspense>
    </section>
  );
}
