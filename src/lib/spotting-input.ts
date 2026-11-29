import { readSelectedCoordinates, readTextField } from "./form-data.ts";
import { parseLocalDateTime } from "./local-date-time.ts";
import { readSpecies, weightRanges } from "./pet-options.ts";
import { centeredPhotoFraming, parsePhotoFraming } from "./photo-framing.ts";
import { parseReportPhoto } from "./report-photo.ts";

function invalid(message: string) {
  return { kind: "error", message } as const;
}

export async function parseSpotting(form: FormData) {
  const species = readSpecies(form.get("species"));
  if (!species) return invalid("Choose whether you spotted a dog or cat.");
  const spottedAt = parseLocalDateTime(form.get("spottedAt"), form.get("spottedAtTimezoneOffset"));
  if (!spottedAt) return invalid("Enter a valid observation date and time.");
  const point = readSelectedCoordinates(form);
  if (!point) return invalid("Choose an address or explicitly place the pin where you saw the pet.");

  const breed = readTextField(form, "breed", 100);
  if (breed === null || /[\r\n]/.test(breed)) return invalid("Enter the breed on one line, or leave it blank.");
  const weightRange = readTextField(form, "weightRange", 30);
  if (weightRange === null || (weightRange && !weightRanges.includes(weightRange))) return invalid("Choose a valid weight range.");
  const description = readTextField(form, "description", 2000);
  const distinguishingCharacteristics = readTextField(form, "distinguishingCharacteristics", 2000);
  if (description === null || distinguishingCharacteristics === null) {
    return invalid("Keep the description and distinguishing characteristics to 2,000 characters each.");
  }
  const image = await parseReportPhoto(form.get("photo"));
  if (image.kind === "error") return image;
  if (image.kind === "none") return invalid("Add a photo of the pet you spotted.");
  const framing = parsePhotoFraming(form);
  if (framing === null) return invalid("Adjust the photo framing and try again.");

  return {
    kind: "valid",
    observation: {
      species, spottedAt, ...point, breed: breed || null, weightRange: weightRange || null,
      description: description || null, distinguishingCharacteristics: distinguishingCharacteristics || null,
    },
    image,
    framing: framing ?? centeredPhotoFraming,
  } as const;
}
