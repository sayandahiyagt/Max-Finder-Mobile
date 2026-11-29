import { randomUUID } from "node:crypto";
import { requireReportUser } from "../../../lib/lost-reports";
import { LostReportForm } from "../lost-report-form";

export const metadata = { title: "Report lost pet" };

export default async function NewLostReportPage() {
  await requireReportUser(false);
  return (
    <section className="form-page report-page">
      <h1>Report lost pet</h1>
      <LostReportForm kind="create" reportId={randomUUID()} />
    </section>
  );
}
