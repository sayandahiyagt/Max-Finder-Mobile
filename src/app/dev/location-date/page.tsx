import { notFound } from "next/navigation";
import { readEnvironment } from "../../../lib/environment";
import { PreviewForm } from "./preview-form";

export const metadata = { title: "Date and location preview" };

export default function LocationDatePreview() {
  if (readEnvironment().stage !== "local") notFound();

  return (
    <section className="form-page" style={{ maxWidth: 640 }}>
      <h1>Date and location preview</h1>
      <p>Try the shared report fields. This page does not save anything.</p>
      <PreviewForm />
    </section>
  );
}
