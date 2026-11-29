import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoFrame } from "../../../components/photo-frame";
import { ReportLocationMap } from "../../../components/report-location-map";
import { mapHref } from "../../../lib/map-navigation";
import { readStoredPhotoFraming } from "../../../lib/photo-framing";
import { getSpotting } from "../../../lib/spottings";

export const metadata = { title: "Spotting" };

export default async function SpottingPage({ params, searchParams }: PageProps<"/spottings/[id]">) {
  const [{ id }, { map }] = await Promise.all([params, searchParams]);
  const spotting = await getSpotting(id);
  if (!spotting) notFound();
  const species = spotting.species.toLowerCase();

  return (
    <article className="form-page report-page public-detail">
      <h1>Spotted {species}</h1>
      <PhotoFrame src={`/spottings/${id}/photo`} framing={readStoredPhotoFraming(spotting)}
        alt={`Photo of the spotted ${species}`} eager />
      <ReportLocationMap point={{ latitude: spotting.latitude, longitude: spotting.longitude }} type="spotted" />
      <dl className="observation-details">
        <dt>Date and time spotted</dt>
        <dd><time dateTime={spotting.spottedAt.toISOString()}>{spotting.spottedAt.toLocaleString("en-US", {
          dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
        })} UTC</time></dd>
        <dt>Location</dt>
        <dd>{spotting.locationLabel}</dd>
        {spotting.breed && <><dt>Breed</dt><dd>{spotting.breed}</dd></>}
        {spotting.weightRange && <><dt>Estimated weight range</dt><dd>{spotting.weightRange}</dd></>}
        {spotting.description && <><dt>Description</dt><dd>{spotting.description}</dd></>}
        {spotting.distinguishingCharacteristics && (
          <><dt>Distinguishing characteristics</dt><dd>{spotting.distinguishingCharacteristics}</dd></>
        )}
      </dl>
      <div><Link className="action-link" href={mapHref(map)}>Back to map</Link></div>
    </article>
  );
}
