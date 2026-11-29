import "server-only";

import { createHash } from "node:crypto";
import { getDatabase } from "./db";
import { parseCoordinates, type Coordinates, type Place } from "./location";

export { geocodingOrigin } from "./geocoding-origin";

export class AddressLookupBusy extends Error {}

function parsePlace(value: unknown): Place | null {
  if (!value || typeof value !== "object" ||
    !("lat" in value) || typeof value.lat !== "string" || !value.lat.trim() ||
    !("lon" in value) || typeof value.lon !== "string" || !value.lon.trim() ||
    !("display_name" in value) || typeof value.display_name !== "string") return null;
  const point = parseCoordinates(Number(value.lat), Number(value.lon));
  const label = value.display_name.trim().slice(0, 255);
  return point && label ? { ...point, label } : null;
}

export async function findPlaces(origin: URL, input: string | Coordinates, signal?: AbortSignal) {
  const search = typeof input === "string";
  const url = new URL(search ? "/search" : "/reverse", origin);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("accept-language", "en");
  if (search) {
    url.searchParams.set("q", input.replace(/\s+/gu, " "));
    url.searchParams.set("limit", "5");
  } else {
    url.searchParams.set("lat", String(input.latitude));
    url.searchParams.set("lon", String(input.longitude));
    url.searchParams.set("zoom", "16"); // Street-level labels, not house numbers.
    url.searchParams.set("layer", "address");
  }

  const key = createHash("sha256").update(url.href).digest("hex");
  const db = getDatabase();
  const [cached] = await db.$queryRaw<{ places: Place[] }[]>`
    select places from public.geocoding_cache where key = ${key} and expires_at > clock_timestamp()
  `;
  signal?.throwIfAborted();
  if (cached) return cached.places;

  // Persist the lease before sending. Even if a function stops mid-lookup, the
  // slot stays closed longer than the entire request budget.
  const deadline = performance.now() + 4_000;
  const [slot] = await db.$queryRaw<{ available_at: Date }[]>`
    update public.geocoding_gate set available_at = clock_timestamp() + interval '6 seconds'
    where id and available_at <= clock_timestamp() returning available_at
  `;
  if (!slot) throw new AddressLookupBusy();

  let throttled = false;
  try {
    signal?.throwIfAborted();
    const remaining = Math.floor(deadline - performance.now());
    if (remaining <= 0) throw new Error("Address lookup timed out.");
    const timeout = AbortSignal.timeout(remaining);
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "MaxFinder-Version-A/1.0" },
      cache: "no-store",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (response.status === 429) {
      throttled = true;
      throw new AddressLookupBusy();
    }
    if (!response.ok && (search || response.status !== 404)) throw new Error("Address lookup unavailable.");
    const data: unknown = response.ok ? await response.json() : null;
    const candidates = search ? data : data === null ? [] : [data];
    if (!Array.isArray(candidates)) throw new Error("Invalid address lookup response.");
    const places = candidates.slice(0, 5).flatMap(value => {
      const place = parsePlace(value);
      return place ? [place] : [];
    });
    if (candidates.length && !places.length) throw new Error("Invalid address lookup response.");

    await db.$executeRaw`delete from public.geocoding_cache where expires_at <= clock_timestamp()`;
    await db.$executeRaw`
      insert into public.geocoding_cache (key, places, expires_at)
      values (${key}, ${JSON.stringify(places)}::jsonb, clock_timestamp() + interval '1 hour')
      on conflict (key) do update set places = excluded.places, expires_at = excluded.expires_at
    `;
    return places;
  } finally {
    // Count failed and cancelled lookups too. No automatic retry or queue.
    await db.$executeRaw`
      update public.geocoding_gate
      set available_at = clock_timestamp() +
        case when ${throttled} then interval '1 minute' else interval '1100 milliseconds' end
      where id and available_at = ${slot.available_at}
    `;
  }
}
