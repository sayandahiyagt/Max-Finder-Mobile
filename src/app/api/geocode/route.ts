import { AddressLookupBusy, findPlaces, geocodingOrigin } from "../../../lib/geocoding";
import { parseCoordinates } from "../../../lib/location";

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ error: "Send JSON." }, { status: 415, headers });
  }
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !("publicLocation" in body) || body.publicLocation !== true) {
    return Response.json({ error: "Confirm this is a public place before looking it up." }, { status: 400, headers });
  }
  const input = "query" in body && typeof body.query === "string"
    ? body.query.trim()
    : "latitude" in body && "longitude" in body ? parseCoordinates(body.latitude, body.longitude) : null;
  if (!input || (typeof input === "string" && (input.length < 2 || input.length > 255))) {
    return Response.json({ error: "Enter a public place or valid coordinates." }, { status: 400, headers });
  }

  const origin = geocodingOrigin();
  if (!origin) {
    return Response.json({ error: "Address lookup is not configured." }, { status: 503, headers });
  }

  try {
    return Response.json({ places: await findPlaces(origin, input, request.signal) }, { headers });
  } catch (error) {
    if (error instanceof AddressLookupBusy) {
      return Response.json({ error: "Address lookup is busy. Try again shortly." }, { status: 429, headers });
    }
    return Response.json({ error: "Address lookup is temporarily unavailable." }, { status: 502, headers });
  }
}
