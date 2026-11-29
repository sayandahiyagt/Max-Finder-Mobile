import "server-only";

import { randomUUID } from "node:crypto";
import { getDatabase } from "./db";
import { readRecordId } from "./form-data";
import { AddressLookupBusy, findPlaces, geocodingOrigin } from "./geocoding";
import { storePhotoFraming } from "./photo-framing";
import { serverPhotos } from "./server-photos";
import { parseSpotting } from "./spotting-input";

export async function getSpotting(value: string) {
  const id = readRecordId(value);
  return id ? getDatabase().spotting.findUnique({
    where: { id },
    select: {
      species: true, breed: true, weightRange: true, description: true, distinguishingCharacteristics: true,
      spottedAt: true, latitude: true, longitude: true, locationLabel: true,
      photoPositionX: true, photoPositionY: true, photoZoom: true,
    },
  }) : null;
}

export async function readSpottingPhoto(value: string) {
  const id = readRecordId(value);
  if (!id) return null;
  const spotting = await getDatabase().spotting.findUnique({ where: { id }, select: { photoPath: true } });
  if (!spotting) return null;
  const { data } = await serverPhotos("spotting-images").download(spotting.photoPath);
  return data;
}

export async function publishSpotting(form: FormData) {
  const id = readRecordId(form.get("spottingId"));
  const error = (message: string) => ({ kind: "error", message }) as const;
  const failure = error("Could not publish the spotting. Try again.");
  if (!id) return failure;
  const parsed = await parseSpotting(form);
  if (parsed.kind === "error") return parsed;
  const { observation, image, framing } = parsed;
  const saved = { kind: "saved", id } as const;
  try {
    const spottings = getDatabase().spotting;
    const recordedPhoto = () => spottings.findUnique({ where: { id }, select: { photoPath: true } });
    if (await recordedPhoto()) return saved;
    if (form.get("publicLocation") !== "on") return error("Confirm the pin is a public place before publishing.");
    const origin = geocodingOrigin();
    if (!origin) return error("Address verification is unavailable. Try again later.");
    // Verify the exact submitted point; never persist the browser's address label or a snapped point.
    const lookup = await findPlaces(origin, observation).catch((error: unknown) =>
      error instanceof AddressLookupBusy ? "busy" : "unavailable"
    );
    if (lookup === "busy") return error("Address verification is busy. Try again shortly.");
    if (lookup === "unavailable") return error("Address verification is unavailable. Try again later.");
    const [verified] = lookup;
    if (!verified) return error("No address found for this pin. Choose another public place.");

    const photos = serverPhotos("spotting-images");
    const photoPath = `${id}/${randomUUID()}.${image.extension}`;
    const discard = () => photos.remove([photoPath]).catch(() => null);
    try {
      const { error: uploadError } = await photos.upload(photoPath, image.file, { contentType: image.file.type });
      if (uploadError) {
        await discard();
        return error("Could not upload the photo. Try again.");
      }
      const result = await spottings.createMany({
        data: { id, ...observation, locationLabel: verified.label, photoPath, ...storePhotoFraming(framing) },
        skipDuplicates: true,
      });
      if (!result.count) await discard();
      return saved;
    } catch {
      // A write may have committed before the connection failed. Do not delete its photo.
      const existing = await recordedPhoto();
      if (existing?.photoPath !== photoPath) await discard();
      return existing ? saved : failure;
    }
  } catch {
    return failure;
  }
}
