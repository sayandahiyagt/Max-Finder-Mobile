import { randomUUID } from "node:crypto";
import { SpottingForm } from "../spotting-form";

export const metadata = { title: "Report spotting" };

export default function NewSpottingPage() {
  return (
    <section className="form-page report-page">
      <h1>Report spotting</h1>
      <p>The photo, observation details, and selected location will be public. No account is needed.</p>
      <SpottingForm spottingId={randomUUID()} />
    </section>
  );
}
