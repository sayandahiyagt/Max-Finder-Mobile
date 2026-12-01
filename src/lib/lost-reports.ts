import "server-only";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getVerifiedUser } from "./auth";
import { getDatabase } from "./db";
import { readRecordId } from "./form-data";
import { parseLostReport } from "./lost-report-input";
import { lostReportPhotoView } from "./lost-report-photo-view";
import { centeredPhotoFraming, parsePhotoFraming, storePhotoFraming } from "./photo-framing";
import { parseReportPhoto } from "./report-photo";

const lostReportPhotoBucket = "lost-pet-images";

export type LostReportState =
  | { kind: "idle" }
  | { kind: "saved" }
  | { kind: "error"; message: string };

function editableReport(id: string, ownerId: string) {
  return { id, ownerId, status: "LOST" } as const;
}

function photoVersion(path: string | null) {
  return path?.split("/").at(-1) ?? "";
}

export async function requireReportUser(writable: boolean) {
  const session = await getVerifiedUser(writable);
  if (!session) redirect("/sign-in?notice=report");
  return { client: session.client, ownerId: session.user.id };
}

export async function getOwnedLostReport(value: string) {
  const { ownerId } = await requireReportUser(false);
  const id = readRecordId(value);
  if (!id) return null;
  const report = await getDatabase().lostPetReport.findUnique({
    where: { id, ownerId, status: { not: "REMOVED" } },
    select: {
      id: true, status: true, reunionConsentAt: true,
      petName: true, species: true, breed: true, weightRange: true, description: true,
      lastSeenAt: true, latitude: true, longitude: true, locationLabel: true, photoPath: true,
      photoPositionX: true, photoPositionY: true, photoZoom: true,
      contactMethod: true, contactEmail: true, contactInstructions: true,
    },
  });
  if (!report || report.status === "REMOVED") return null;
  const { status, lastSeenAt, photoPath, reunionConsentAt, ...fields } = report;
  if (status === "FOUND") return {
    status, id, petName: report.petName, reunionShared: reunionConsentAt !== null,
    photo: photoPath ? lostReportPhotoView(report) : null,
  };
  return { status, ...fields, lastSeenAt: lastSeenAt.toISOString(), photoVersion: photoVersion(photoPath) };
}

export async function readOwnedReportPhoto(value: string) {
  const id = readRecordId(value);
  if (!id) return null;
  const session = await getVerifiedUser(false);
  if (!session) return null;
  const report = await getDatabase().lostPetReport.findUnique({
    where: { id, ownerId: session.user.id },
    select: { photoPath: true },
  });
  if (!report?.photoPath) return null;
  const { data } = await session.client.storage.from(lostReportPhotoBucket).download(report.photoPath);
  return data;
}

export async function changeLostReportStatus(form: FormData): Promise<
  { kind: "saved"; id: string; intent: "found" | "remove" | "share" } | Extract<LostReportState, { kind: "error" }>
> {
  const { ownerId } = await requireReportUser(true);
  const id = readRecordId(form.get("reportId"));
  const intent = form.get("intent");
  const changed = { kind: "error", message: "The report changed or is no longer available. Reopen it to check its status." } as const;
  if (!id || (intent !== "found" && intent !== "remove" && intent !== "share")) return changed;

  const db = getDatabase();
  try {
    // Keep the ownership and previous status checks in the write, not in a preceding read.
    const count = intent === "found"
      ? await db.$executeRaw`
          update public.lost_pet_reports set status = 'FOUND', found_at = clock_timestamp()
          where id = ${id}::uuid and owner_id = ${ownerId}::uuid and status = 'LOST'`
      : intent === "remove"
        ? await db.$executeRaw`
            update public.lost_pet_reports set status = 'REMOVED', removed_at = clock_timestamp()
            where id = ${id}::uuid and owner_id = ${ownerId}::uuid and status in ('LOST', 'FOUND')`
        : await db.$executeRaw`
            update public.lost_pet_reports set reunion_consent_at = clock_timestamp()
            where id = ${id}::uuid and owner_id = ${ownerId}::uuid and status = 'FOUND'
              and found_at is not null and reunion_consent_at is null`;
    return count === 1 ? { kind: "saved", id, intent } : changed;
  } catch {
    return { kind: "error", message: "Could not update the report. Try again." };
  }
}

export async function saveLostReport(mode: "create" | "edit", form: FormData): Promise<
  { kind: "saved"; id: string } | Extract<LostReportState, { kind: "error" }>
> {
  const { client, ownerId } = await requireReportUser(true);
  const id = readRecordId(form.get("reportId"));
  const failure = { kind: "error", message: "Could not save the report. Try again." } as const;
  if (!id) return failure;
  const saved = { kind: "saved", id } as const;
  const input = parseLostReport(form);
  if (input.kind === "error") return input;
  const photo = await parseReportPhoto(form.get("photo"));
  if (photo.kind === "error") return photo;
  const framing = parsePhotoFraming(form);
  if (framing === null) return { kind: "error", message: "Adjust the photo framing and try again." };

  const reports = getDatabase().lostPetReport;
  const images = client.storage.from(lostReportPhotoBucket);
  const discardPhoto = (path: string) => images.remove([path]).catch(() => null);
  const editable = editableReport(id, ownerId);
  const changed = { kind: "error", message: "The report changed or is no longer available. Reopen it before saving." } as const;
  let photoPath: string | null = null;
  try {
    const existing = await reports.findUnique({
      where: mode === "edit" ? editable : { id },
      select: { ownerId: true, photoPath: true, latitude: true, longitude: true },
    });
    if (mode === "create" && existing) return existing.ownerId === ownerId ? saved : failure;
    if (mode === "edit" && !existing) {
      return { kind: "error", message: "This report is no longer available to edit." };
    }

    const previousPhoto = existing?.photoPath ?? null;
    if (!previousPhoto && photo.kind === "none") {
      return { kind: "error", message: "Add a photo of the lost pet." };
    }
    const newFraming = photo.kind === "image" ? framing ?? centeredPhotoFraming : previousPhoto ? framing : undefined;
    const framingData = newFraming ? storePhotoFraming(newFraming) : {};
    if (mode === "edit" && newFraming && form.get("photoVersion") !== photoVersion(previousPhoto)) return changed;

    if (photo.kind === "image") {
      photoPath = `${ownerId}/${randomUUID()}.${photo.extension}`;
      const { error } = await images.upload(photoPath, photo.file, { contentType: photo.file.type });
      if (error) {
        await discardPhoto(photoPath);
        return { kind: "error", message: "Could not upload the photo. Try again." };
      }
    }

    if (mode === "edit") {
      const { latitude, longitude, ...details } = input.report;
      // Preserve the stored point when Postgres rounds its text representation on read.
      const point = existing?.latitude === latitude && existing.longitude === longitude
        ? {} : { latitude, longitude };
      // A framing change is valid only for the photo the user previewed.
      const result = await reports.updateMany({
        where: { ...editable, ...(newFraming ? { photoPath: previousPhoto } : {}) },
        data: { ...details, ...point, ...framingData, ...(photoPath ? { photoPath } : {}) },
      });
      if (!result.count) {
        if (photoPath) await discardPhoto(photoPath);
        return changed;
      }
      if (photoPath && previousPhoto) await discardPhoto(previousPhoto);
      return saved;
    }

    const result = await reports.createMany({
      data: { ...input.report, ...framingData, id, ownerId, photoPath },
      skipDuplicates: true,
    });
    if (result.count === 1) return saved;

    // A concurrent submit with the same ID may have won. This upload belongs only to this request.
    if (photoPath) await discardPhoto(photoPath);
    const existingReport = await reports.findFirst({ where: { id, ownerId }, select: { id: true } });
    return existingReport ? saved : failure;
  } catch {
    if (photoPath) await discardPhoto(photoPath);
    return failure;
  }
}
