import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PhotoFrame } from "../../../../components/photo-frame";
import { ReportLocationMap } from "../../../../components/report-location-map";
import { SpottingMatches } from "../../../../components/spotting-matches";
import { getVerifiedUser } from "../../../../lib/auth";
import { getDatabase } from "../../../../lib/db";
import { readRecordId } from "../../../../lib/form-data";
import { mapHref } from "../../../../lib/map-navigation";
import { readStoredPhotoFraming } from "../../../../lib/photo-framing";
import { MessageOwnerForm } from "../../../messages/message-owner-form";

export const metadata = { title: "Lost pet report" };

export default async function LostPetReportPage({ params, searchParams }: PageProps<"/lost-pets/reports/[id]">) {
  const [route, { map, view }] = await Promise.all([params, searchParams]);
  const id = readRecordId(route.id);
  if (!id) notFound();
  const viewer = (await getVerifiedUser(false))?.user.id;
  const report = await getDatabase().lostPetReport.findUnique({
    where: { id, ...(viewer
      ? { OR: [{ status: "LOST" }, { status: "FOUND", ownerId: viewer }] }
      : { status: "LOST" }) },
    select: {
      ownerId: true, status: true,
      petName: true, species: true, breed: true, lastSeenAt: true, locationLabel: true,
      weightRange: true, description: true, latitude: true, longitude: true,
      photoPath: true, photoPositionX: true, photoPositionY: true, photoZoom: true,
      contactMethod: Boolean(viewer), contactEmail: Boolean(viewer), contactInstructions: Boolean(viewer),
    },
  });
  if (!report) notFound();
  const isOwner = report.ownerId === viewer;
  const editPath = `/lost-pets/reports/${id}/edit`;
  if (isOwner && (view !== "details" || report.status !== "LOST")) redirect(editPath);
  const signIn = new URLSearchParams({ report: id });
  const returnKey = readRecordId(map);
  if (returnKey) signIn.set("map", returnKey);

  return (
    <article className="form-page report-page public-detail">
      <header>
        <p className="eyebrow">Lost pet report</p>
        <h1>{report.petName}</h1>
      </header>
      <PhotoFrame src={report.photoPath ? `/api/map/reports/${id}/photo` : null}
        framing={readStoredPhotoFraming(report)} alt={`Photo of ${report.petName}`} eager />
      <ReportLocationMap point={{ latitude: report.latitude, longitude: report.longitude }} type="lost" />
      <dl className="observation-details">
        <dt>Species</dt><dd>{report.species}</dd>
        {report.breed && <><dt>Breed</dt><dd>{report.breed}</dd></>}
        <dt>Estimated weight range</dt><dd>{report.weightRange}</dd>
        {report.description && <><dt>Physical characteristics</dt><dd>{report.description}</dd></>}
        <dt>Last seen</dt>
        <dd><time dateTime={report.lastSeenAt.toISOString()}>{report.lastSeenAt.toLocaleString("en-US", {
          dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
        })} UTC</time></dd>
        <dt>Last known location</dt><dd>{report.locationLabel || "See pin on the map"}</dd>
      </dl>
      {!isOwner && (
        <section className="report-contact" aria-labelledby="report-contact-title">
          <h2 id="report-contact-title">Contact owner</h2>
          {!viewer ? <p><Link href={`/sign-in?${signIn}`}>Sign in to see how to contact the owner.</Link></p> : (
            <>
              {report.contactMethod === "email" && report.contactEmail && (
                <p><a href={`mailto:${encodeURIComponent(report.contactEmail).replace("%40", "@")}`}>Email owner</a>
                  {" · "}{report.contactEmail}</p>
              )}
              {report.contactMethod === "in_app" && <MessageOwnerForm reportId={id} />}
              {report.contactInstructions && <p>{report.contactInstructions}</p>}
            </>
          )}
        </section>
      )}
      <div className="report-actions">
        <Link className="action-link" href={mapHref(map)}>Back to map</Link>
        {isOwner && <Link className="action-link" href={editPath}>Edit report</Link>}
      </div>
      <SpottingMatches report={report} map={returnKey ?? undefined} />
    </article>
  );
}
