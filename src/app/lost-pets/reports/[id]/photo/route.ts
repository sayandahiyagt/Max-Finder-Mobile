import { readOwnedReportPhoto } from "../../../../../lib/lost-reports";
import { reportPhotoTypes } from "../../../../../lib/report-photo";

export async function GET(_request: Request, { params }: RouteContext<"/lost-pets/reports/[id]/photo">) {
  const { id } = await params;
  const photo = await readOwnedReportPhoto(id);
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!photo || !reportPhotoTypes.split(",").includes(photo.type)) {
    return new Response(null, { status: 404, headers });
  }
  return new Response(photo, { headers });
}
