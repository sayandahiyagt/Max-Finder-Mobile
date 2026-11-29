import { reportPhotoTypes } from "../../../../../lib/report-photo";
import { readReunionPhoto } from "../../../../../lib/reunions";

export async function GET(_request: Request, { params }: RouteContext<"/api/reunions/[id]/photo">) {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  const photo = await readReunionPhoto((await params).id);
  if (!photo || !reportPhotoTypes.split(",").includes(photo.type)) {
    return new Response(null, { status: 404, headers });
  }
  return new Response(photo, { headers });
}
