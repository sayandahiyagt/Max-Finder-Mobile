export type Coordinates = { latitude: number; longitude: number };
export type Place = Coordinates & { label: string };
export const newYork = { latitude: 40.7128, longitude: -74.006 };
export const earthRadiusMiles = 3958.8;

export function parseCoordinates(latitude: unknown, longitude: unknown): Coordinates | null {
  if (
    typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
    typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > 180
  ) return null;
  return { latitude, longitude };
}
