import { parseCoordinates, type Coordinates } from "./location.ts";
import { speciesOptions } from "./pet-options.ts";

export const mapActivityTypes = ["all", "lost", "spotted"] as const;
export const mapTimeRangeDays = [1, 7, 30] as const;
export const minMapRadiusMiles = 1;
export const maxMapRadiusMiles = 50;

export function isMapRadiusMiles(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= minMapRadiusMiles && value <= maxMapRadiusMiles;
}

export type MapRequest = {
  bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  activityType: (typeof mapActivityTypes)[number];
  species: (typeof speciesOptions)[number] | null;
  breed: string;
  timeRangeDays: (typeof mapTimeRangeDays)[number];
  radius: { center: Coordinates; miles: number } | null;
};

type Result = { ok: true; value: MapRequest } | { ok: false; error: string };

function decimal(value: string | null) {
  const text = value?.trim();
  return text && /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text) ? Number(text) : null;
}

export function parseMapRequest(params: URLSearchParams): Result {
  if (new Set(params.keys()).size !== params.size) return { ok: false, error: "Use each map parameter once." };
  const southwest = parseCoordinates(decimal(params.get("minLat")), decimal(params.get("minLng")));
  const northeast = parseCoordinates(decimal(params.get("maxLat")), decimal(params.get("maxLng")));
  if (!southwest || !northeast || southwest.latitude >= northeast.latitude ||
    southwest.longitude === northeast.longitude || (southwest.longitude === 180 && northeast.longitude === -180)) {
    return { ok: false, error: "Invalid map bounds." };
  }

  const activityType = mapActivityTypes.find(value => value === (params.get("activityType") ?? "all"));
  if (!activityType) return { ok: false, error: "Invalid activity type." };
  const speciesText = params.get("species")?.trim().toLowerCase() ?? "";
  const species = speciesOptions.find(value => value.toLowerCase() === speciesText) ?? null;
  if (speciesText && !species) return { ok: false, error: "Invalid species." };
  const breed = params.get("breed")?.trim() ?? "";
  if (breed.length > 100 || breed.includes("\0")) return { ok: false, error: "Invalid breed filter." };

  const daysText = params.get("timeRangeDays") ?? "30";
  const timeRangeDays = mapTimeRangeDays.find(value => String(value) === daysText);
  if (!timeRangeDays) return { ok: false, error: "Invalid time range." };

  let radius: MapRequest["radius"] = null;
  if (params.has("centerLatitude") || params.has("centerLongitude") || params.has("radiusMiles")) {
    const center = parseCoordinates(decimal(params.get("centerLatitude")), decimal(params.get("centerLongitude")));
    const radiusText = params.get("radiusMiles");
    const miles = Number(radiusText);
    if (!center || !isMapRadiusMiles(miles) || String(miles) !== radiusText) return { ok: false, error: "Invalid radius search." };
    radius = { center, miles };
  }

  return {
    ok: true,
    value: {
      bounds: {
        minLat: southwest.latitude, maxLat: northeast.latitude,
        minLng: southwest.longitude, maxLng: northeast.longitude,
      },
      activityType, species, breed, timeRangeDays, radius,
    },
  };
}
