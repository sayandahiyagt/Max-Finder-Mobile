export function normalizeDisplayName(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

export function isValidDisplayName(name: string) {
  return name.length > 0 && name.length <= 100 && !/[\r\n\0]/.test(name);
}
