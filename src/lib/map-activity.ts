import "server-only";

import { Prisma } from "@prisma/client";
import { getDatabase } from "./db";
import { readRecordId } from "./form-data";
import { earthRadiusMiles } from "./location";
import type { MapRequest } from "./map-request";
import { readStoredPhotoFraming, type PhotoFraming } from "./photo-framing";
import { serverPhotos } from "./server-photos";

export type MapPin = {
  id: string;
  type: "lost" | "spotted";
  name: string;
  species: string;
  breed: string | null;
  locationLabel: string | null;
  timestamp: string;
  position: [latitude: number, longitude: number];
  imageUrl: string | null;
  photoFraming: PhotoFraming | null;
};

export type MapActivity = { reports: MapPin[]; spottings: MapPin[] };

type PinRow = Omit<MapPin, "timestamp" | "position" | "imageUrl" | "photoFraming"> &
  Parameters<typeof readStoredPhotoFraming>[0] & {
    timestamp: Date;
    latitude: Uint8Array;
    longitude: Uint8Array;
    hasPhoto: boolean;
  };

function radiusFilter({ center, miles }: NonNullable<MapRequest["radius"]>) {
  // Compare the haversine directly. The micrometer allowance keeps edges inclusive under float rounding.
  const limit = Math.sin((miles + 1e-9) / (2 * earthRadiusMiles)) ** 2;
  return Prisma.sql`and (
    power(sin(radians(latitude - ${center.latitude}::float8) / 2), 2)
    + cos(radians(latitude)) * cos(radians(${center.latitude}::float8))
      * power(sin(radians(longitude - ${center.longitude}::float8) / 2), 2)
  ) <= ${limit}`;
}

function mapReportPhotoUrl(id: string) {
  return `/api/map/reports/${id}/photo`;
}

function decodeCoordinate(bytes: Uint8Array) {
  // PostgreSQL may print fewer digits than float8 stores. Read the exact value from its binary form.
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getFloat64(0);
}

export async function findMapPins({ bounds, activityType, species, breed, timeRangeDays, radius }: MapRequest) {
  const { minLat, maxLat, minLng, maxLng } = bounds;
  const longitude = minLng > maxLng
    ? Prisma.sql`longitude >= ${minLng} or longitude <= ${maxLng}`
    : Prisma.sql`longitude between ${minLng} and ${maxLng}
      ${minLng === -180 ? Prisma.sql`or longitude = 180` : Prisma.empty}
      ${maxLng === 180 ? Prisma.sql`or longitude = -180` : Prisma.empty}`;
  const filters = Prisma.sql`
    latitude between ${minLat} and ${maxLat} and (${longitude})
    ${species ? Prisma.sql`and species = ${species}` : Prisma.empty}
    ${breed ? Prisma.sql`and strpos(lower(breed), lower(${breed})) > 0` : Prisma.empty}
    ${radius ? radiusFilter(radius) : Prisma.empty}
  `;
  const timeWindow = Prisma.sql`between statement_timestamp() - (${timeRangeDays} * interval '24 hours') and statement_timestamp()`;
  const fields = Prisma.sql`
    id, species, breed, location_label as "locationLabel", photo_path is not null as "hasPhoto",
    photo_position_x as "photoPositionX", photo_position_y as "photoPositionY", photo_zoom as "photoZoom",
    float8send(latitude) as latitude, float8send(longitude) as longitude
  `;
  const queries: Prisma.Sql[] = [];
  if (activityType !== "spotted") queries.push(Prisma.sql`
    select ${fields}, 'lost' as type, pet_name as name, last_seen_at as timestamp
    from public.lost_pet_reports where status = 'LOST' and last_seen_at ${timeWindow} and ${filters}
  `);
  if (activityType !== "lost") queries.push(Prisma.sql`
    select ${fields}, 'spotted' as type, '' as name, spotted_at as timestamp
    from public.spottings where spotted_at ${timeWindow} and ${filters}
  `);
  const rows = await getDatabase().$queryRaw<PinRow[]>`
    ${Prisma.join(queries, " union all ")} order by timestamp desc, id, type
  `;
  const activity: MapActivity = { reports: [], spottings: [] };
  for (const row of rows) {
    const { id, type, name, species, breed, locationLabel, timestamp, latitude, longitude, hasPhoto } = row;
    activity[type === "lost" ? "reports" : "spottings"].push({
      id, type, name, species, breed, locationLabel,
      timestamp: timestamp.toISOString(),
      position: [decodeCoordinate(latitude), decodeCoordinate(longitude)],
      imageUrl: hasPhoto ? (type === "lost" ? mapReportPhotoUrl(id) : `/spottings/${id}/photo`) : null,
      photoFraming: hasPhoto ? readStoredPhotoFraming(row) : null,
    });
  }
  return activity;
}

export async function readMapReportPhoto(value: string) {
  const id = readRecordId(value);
  if (!id) return null;
  const report = await getDatabase().lostPetReport.findUnique({
    where: { id, status: "LOST" },
    select: { photoPath: true },
  });
  if (!report?.photoPath) return null;
  const { data } = await serverPhotos("lost-pet-images").download(report.photoPath);
  return data;
}
