import { parseCoordinates, type Coordinates, type Place } from "./location";

type DeviceLocation =
  | { point: Coordinates }
  | { error: "insecure" | "unsupported" | "invalid" | "blocked" | "timeout" | "unavailable" };

export const deviceLocationErrors: Record<Extract<DeviceLocation, { error: string }>["error"], string> = {
  insecure: "Open this page over HTTPS or on localhost to use device location.",
  unsupported: "Device location is unavailable in this browser. Try another browser or place a pin.",
  invalid: "The browser returned an invalid location. Try again or place a pin.",
  blocked: "Location access is blocked. Check your browser and device permissions, or place a pin.",
  timeout: "Timed out getting your location. Check that Location Services are on, then retry or try another browser.",
  unavailable: "The browser couldn’t determine your location. Check that Location Services are on, or place a pin.",
};

export function getDeviceCoordinates(options: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 }) {
  return new Promise<DeviceLocation>(resolve => {
    if (!window.isSecureContext) return resolve({ error: "insecure" });
    if (!navigator.geolocation) return resolve({ error: "unsupported" });
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const point = parseCoordinates(coords.latitude, coords.longitude);
      resolve(point ? { point } : { error: "invalid" });
    }, error => {
      resolve({ error: error.code === error.PERMISSION_DENIED ? "blocked"
        : error.code === error.TIMEOUT ? "timeout" : "unavailable" });
    }, options);
  });
}

export class AddressLookupNotConfigured extends Error {}
export class AddressLookupBusy extends Error {}

export async function lookupPlaces(input: { query: string } | Coordinates, signal?: AbortSignal): Promise<Place[]> {
  const timeout = AbortSignal.timeout(7_000);
  const response = await fetch("/api/geocode", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, publicLocation: true }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.status === 503) throw new AddressLookupNotConfigured();
  if (response.status === 429) throw new AddressLookupBusy();
  if (!response.ok) throw new Error("Address lookup failed.");
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || !("places" in data) || !Array.isArray(data.places)) {
    throw new Error("Invalid address lookup response.");
  }
  return data.places.flatMap((place: unknown) => {
    if (
      !place || typeof place !== "object" ||
      !("latitude" in place) || !("longitude" in place) ||
      !("label" in place) || typeof place.label !== "string" || !place.label
    ) return [];
    const point = parseCoordinates(place.latitude, place.longitude);
    return point ? [{ ...point, label: place.label }] : [];
  });
}
