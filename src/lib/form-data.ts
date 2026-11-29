import { parseCoordinates } from "./location.ts";

export function readTextField(form: FormData, field: string, max: number) {
  const value = form.get(field);
  if (value === null) return "";
  if (typeof value !== "string" || value.length > max || value.includes("\0")) return null;
  return value.trim();
}

function coordinate(value: FormDataEntryValue | null) {
  return typeof value === "string" && /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)
    ? Number(value) : null;
}

export function readSelectedCoordinates(form: FormData) {
  return parseCoordinates(coordinate(form.get("latitude")), coordinate(form.get("longitude")));
}

export function readRecordId(value: unknown) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)
    ? value : null;
}
