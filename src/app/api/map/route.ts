import { findMapPins } from "../../../lib/map-activity";
import { parseMapRequest } from "../../../lib/map-request";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const parsed = parseMapRequest(new URL(request.url).searchParams);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400, headers });
  try {
    return Response.json(await findMapPins(parsed.value), { headers });
  } catch {
    return Response.json({ error: "Map activity is temporarily unavailable." }, { status: 503, headers });
  }
}
