import { readSpottingPhoto } from "../../../../lib/spottings";

export async function GET(_request: Request, { params }: RouteContext<"/spottings/[id]/photo">) {
  const photo = await readSpottingPhoto((await params).id);
  if (!photo) return new Response(null, { status: 404 });
  return new Response(photo, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": photo.type,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
