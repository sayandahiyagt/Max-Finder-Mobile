import { randomUUID } from "node:crypto";
import { SpottingForm } from "../spotting-form";

export const metadata = { title: "Report A Spotting" };

export default function NewSpottingPage() {
  return (
    <section className="form-page report-page">
      <h1>Report A Spotting</h1>
      <p>Fields marked * are required</p>
      <SpottingForm spottingId={randomUUID()} />
    </section>
  );
}
