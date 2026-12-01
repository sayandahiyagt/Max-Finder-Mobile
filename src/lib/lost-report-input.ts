import { parseLocalDateTime } from "./local-date-time.ts";
import { readSelectedCoordinates, readTextField as text } from "./form-data.ts";
import { readSpecies, weightRanges } from "./pet-options.ts";

export const contactMethods = [["in_app", "In-app messages"], ["email", "Email"]] as const;

export function readContactMethod(value: unknown) {
  return contactMethods.find(([method]) => method === value)?.[0];
}

function invalid(message: string) {
  return { kind: "error", message } as const;
}

export function parseLostReport(form: FormData) {
  const petName = text(form, "petName", 100);
  if (!petName || /[\r\n]/.test(petName)) return invalid("Enter the pet’s name on one line.");
  const species = readSpecies(form.get("species"));
  if (!species) return invalid("Choose a species.");
  const breed = text(form, "breed", 100);
  if (breed === null || /[\r\n]/.test(breed)) return invalid("Enter the breed on one line, or leave it blank.");
  const weightRange = text(form, "weightRange", 30);
  if (weightRange === null || (weightRange && !weightRanges.includes(weightRange))) return invalid("Choose a valid estimated weight, or leave it blank.");
  const description = text(form, "description", 2000);
  if (description === null) return invalid("Keep the description to 2,000 characters.");
  const lastSeenAt = parseLocalDateTime(form.get("lastSeenAt"), form.get("lastSeenAtTimezoneOffset"));
  if (!lastSeenAt) return invalid("Enter a valid last-seen date and time.");
  const point = readSelectedCoordinates(form);
  if (!point) return invalid("Choose an address or place a pin for the pet’s last-seen location.");
  const locationLabel = text(form, "locationLabel", 255);
  if (locationLabel === null || /[\r\n]/.test(locationLabel)) return invalid("Choose a valid address or place a new pin.");

  const contactMethod = readContactMethod(form.get("contactMethod"));
  if (!contactMethod) return invalid("Choose Email or In-app messages.");
  const contactEmail = contactMethod === "email" ? text(form, "contactEmail", 254) : null;
  if (contactMethod === "email" && (!contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))) {
    return invalid("Enter a valid email address for this report.");
  }
  const contactInstructions = text(form, "contactInstructions", 2000);
  if (contactInstructions === null) return invalid("Keep contact instructions to 2,000 characters.");

  return {
    kind: "valid",
    report: {
      petName, species, breed: breed || null, weightRange: weightRange || "Unknown", description, lastSeenAt, ...point,
      locationLabel: locationLabel || null, contactMethod, contactEmail,
      contactInstructions: contactInstructions || null,
    },
  } as const;
}
