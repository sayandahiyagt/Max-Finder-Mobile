import { earthRadiusMiles, type Coordinates } from "./location.ts";

const radians = Math.PI / 180;
export const mercatorLatitude = 85.0511287798066;
export type MapPosition = [longitude: number, latitude: number];

export function wrapLongitude(longitude: number) {
  return ((longitude + 180) % 360 + 360) % 360 - 180;
}

export function nearestLongitude(longitude: number, reference: number) {
  return longitude + 360 * Math.round((reference - longitude) / 360);
}

export function mapPosition(point: Coordinates): MapPosition {
  return [point.longitude, point.latitude];
}

export function cameraPosition(point: Coordinates): MapPosition {
  return [point.longitude, Math.max(-mercatorLatitude, Math.min(mercatorLatitude, point.latitude))];
}

export function radiusBounds(center: Coordinates, miles: number): [MapPosition, MapPosition] {
  const arc = miles / earthRadiusMiles;
  const latitude = center.latitude * radians;
  const south = Math.max(-90, center.latitude - arc / radians);
  const north = Math.min(90, center.latitude + arc / radians);
  const width = south === -90 || north === 90 ? 180
    : Math.asin(Math.min(1, Math.sin(arc) / Math.cos(latitude))) / radians;
  return [[center.longitude - width, Math.max(-mercatorLatitude, Math.min(mercatorLatitude, south))],
    [center.longitude + width, Math.max(-mercatorLatitude, Math.min(mercatorLatitude, north))]];
}

export function radiusRing(center: Coordinates, miles: number): MapPosition[] {
  const arc = miles / earthRadiusMiles;
  const latitude = center.latitude * radians;
  const north = latitude + arc > Math.PI / 2;
  const south = latitude - arc < -Math.PI / 2;
  const ring: MapPosition[] = [];
  for (let i = 0; i <= 128; i++) {
    const bearing = 2 * Math.PI * i / 128 + (south ? Math.PI : 0);
    const lat = Math.asin(Math.max(-1, Math.min(1, Math.sin(latitude) * Math.cos(arc)
      + Math.cos(latitude) * Math.sin(arc) * Math.cos(bearing))));
    const offset = center.latitude === 90 ? Math.PI - bearing : center.latitude === -90 ? bearing
      : Math.atan2(Math.sin(bearing) * Math.sin(arc) * Math.cos(latitude), Math.cos(arc) - Math.sin(latitude) * Math.sin(lat));
    const longitude = nearestLongitude(center.longitude + offset / radians, ring.at(-1)?.[0] ?? center.longitude);
    ring.push([longitude, lat / radians]);
  }
  const first = ring[0];
  if (north || south) {
    const pole = north ? 90 : -90;
    ring.push([ring[ring.length - 1][0], pole], [first[0], pole]);
    ring.push(first);
  } else ring[ring.length - 1] = first;
  return ring;
}

export function viewportQuery(south: number, west: number, north: number, east: number) {
  const entireWorld = east - west >= 360;
  const wrappedEast = wrapLongitude(east);
  return new URLSearchParams({
    minLat: String(Math.max(-90, south)),
    maxLat: String(Math.min(90, north)),
    minLng: String(entireWorld ? -180 : wrapLongitude(west)),
    maxLng: String(entireWorld || wrappedEast === -180 ? 180 : wrappedEast),
  }).toString();
}
