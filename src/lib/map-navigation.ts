import { readRecordId } from "./form-data.ts";
import { parseCoordinates, type Coordinates } from "./location.ts";
import { isMapRadiusMiles, mapActivityTypes, mapTimeRangeDays, type MapRequest } from "./map-request.ts";
import { readSpecies } from "./pet-options.ts";

type MapActivity = Exclude<MapRequest["activityType"], "all">;
export type ExploreFilters = Pick<MapRequest, "activityType" | "timeRangeDays" | "breed"> & { species: string };
export type MapCamera = { center: Coordinates; zoom: number; pitch: number; bearing: number };
export type ExploreSnapshot = {
  center: Coordinates;
  field: { text: string; selected: boolean };
  miles: number;
  filters: ExploreFilters;
  camera: MapCamera;
};

const snapshotKey = "maxfinder:explore";

export function mapHref(map: unknown) {
  const key = readRecordId(map);
  return key ? `/?map=${key}` : "/";
}

export function activityDetailHref(type: MapActivity, id: string, map: unknown) {
  const key = readRecordId(map);
  return `${type === "lost" ? "/lost-pets/reports" : "/spottings"}/${id}${key ? `?map=${key}` : ""}`;
}

export function rememberExplore(key: string, view: ExploreSnapshot) {
  try { sessionStorage.setItem(snapshotKey, JSON.stringify({ key, view })); }
  catch { /* With storage disabled, Back to map still opens Explore. */ }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function point(value: unknown) {
  return isRecord(value) ? parseCoordinates(value.latitude, value.longitude) : null;
}

export function readExplore(key: string | null): ExploreSnapshot | null {
  if (!key) return null;
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(snapshotKey) ?? "null");
    if (!isRecord(saved) || saved.key !== key || !isRecord(saved.view)) return null;
    const { center, field, miles, filters, camera } = saved.view;
    const searchCenter = point(center);
    if (!searchCenter || !isMapRadiusMiles(miles) || !isRecord(field) || typeof field.text !== "string" ||
      field.text.length > 255 || typeof field.selected !== "boolean" || !isRecord(filters) || !isRecord(camera)) return null;
    const activityType = mapActivityTypes.find(value => value === filters.activityType);
    const timeRangeDays = mapTimeRangeDays.find(value => value === filters.timeRangeDays);
    const species = filters.species === "" ? "" : readSpecies(filters.species);
    const { breed } = filters;
    const viewCenter = point(camera.center);
    const { zoom, pitch = 0, bearing = 0 } = camera;
    if (!activityType || !timeRangeDays || species === undefined || typeof breed !== "string" ||
      breed.length > 100 || breed.includes("\0") || !viewCenter || typeof zoom !== "number" ||
      !Number.isFinite(zoom) || zoom < 0 || zoom > 19 || typeof pitch !== "number" ||
      !Number.isFinite(pitch) || pitch < 0 || pitch > 60 || typeof bearing !== "number" ||
      !Number.isFinite(bearing) || Math.abs(bearing) > 180) return null;
    // Legacy snapshots used 256-pixel tiles; MapLibre uses a 512-pixel zoom scale.
    const restoredZoom = camera.pitch === undefined && camera.bearing === undefined ? Math.max(0, zoom - 1) : zoom;
    return {
      center: searchCenter, field: { text: field.text, selected: field.selected }, miles,
      filters: { activityType, timeRangeDays, species, breed },
      camera: { center: viewCenter, zoom: restoredZoom, pitch, bearing },
    };
  } catch {
    return null;
  }
}
