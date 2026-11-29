import { readMapReportPhoto } from "../../../../../../lib/map-activity";
import { reportPhotoTypes } from "../../../../../../lib/report-photo";

export async function GET(_request: Request, { params }: RouteContext<"/api/map/reports/[id]/photo">) {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  const photo = await readMapReportPhoto((await params).id);
  if (!photo || !reportPhotoTypes.split(",").includes(photo.type)) {
    return new Response(null, { status: 404, headers });
  }
  return new Response(photo, { headers });
}
