import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoFrame } from "../../../../../components/photo-frame";
import { SpottingMatches } from "../../../../../components/spotting-matches";
import { getOwnedLostReport } from "../../../../../lib/lost-reports";
import { LostReportForm } from "../../../lost-report-form";
import { LostReportStatus } from "../../../lost-report-status";

export const metadata = { title: "Lost pet report" };

export default async function EditLostReportPage({ params }: PageProps<"/lost-pets/reports/[id]/edit">) {
  const { id } = await params;
  const report = await getOwnedLostReport(id);
  if (!report) notFound();

  return (
    <section className="form-page report-page">
      <h1>{report.status === "FOUND" ? report.petName : "Edit Lost Pet Report"}</h1>
      {report.status === "FOUND" && report.photo && (
        <div className="report-card"><PhotoFrame {...report.photo} eager /></div>
      )}
      <LostReportStatus key={`status-${report.id}`} id={report.id} found={report.status === "FOUND"}
        reunionShared={report.status === "FOUND" && report.reunionShared} />
      {report.status === "LOST" ? (
        <>
          <p>Fields marked * are required</p>
          <LostReportForm key={report.id} kind="edit" report={report} />
          <SpottingMatches report={{ ...report, lastSeenAt: new Date(report.lastSeenAt) }} />
        </>
      ) : (
        <div className="report-actions"><Link className="report-back" href="/account">Back to Account</Link></div>
      )}
    </section>
  );
}
