import "server-only";

import type { Prisma } from "@prisma/client";
import { getDatabase } from "./db";
import { readRecordId } from "./form-data";
import { readStoredPhotoFraming } from "./photo-framing";
import { serverPhotos } from "./server-photos";

const publicReunion = {
  status: "FOUND",
  foundAt: { not: null },
  reunionConsentAt: { not: null },
} satisfies Prisma.LostPetReportWhereInput;

export async function listReunions() {
  const reports = await getDatabase().lostPetReport.findMany({
    where: publicReunion,
    orderBy: [{ foundAt: "desc" }, { id: "asc" }],
    take: 12,
    select: {
      id: true, petName: true, species: true, breed: true, description: true,
      locationLabel: true, foundAt: true, photoPath: true,
      photoPositionX: true, photoPositionY: true, photoZoom: true,
    },
  });
  return reports.flatMap(report => {
    const { id, petName, species, breed, description, locationLabel, foundAt, photoPath } = report;
    if (!foundAt) return [];
    return [{
      id, petName, species, breed, description, locationLabel, foundAt,
      photo: photoPath ? { src: `/api/reunions/${id}/photo`, framing: readStoredPhotoFraming(report) } : null,
    }];
  });
}

export async function readReunionPhoto(value: string) {
  const id = readRecordId(value);
  if (!id) return null;
  const report = await getDatabase().lostPetReport.findUnique({
    where: { id, ...publicReunion },
    select: { photoPath: true },
  });
  if (!report?.photoPath) return null;
  const { data } = await serverPhotos("lost-pet-images").download(report.photoPath);
  return data;
}
