import { randomUUID } from "node:crypto";
import { requireReportUser } from "../../../lib/lost-reports";
import { LostReportForm } from "../lost-report-form";

export const metadata = { title: "Report A Lost Pet" };

export default async function NewLostReportPage() {
  await requireReportUser(false);
  return (
    <section className="form-page report-page">
      <h1>Report A Lost Pet</h1>
      <p>Fields marked * are required</p>
      <LostReportForm kind="create" reportId={randomUUID()} />
    </section>
  );
}
