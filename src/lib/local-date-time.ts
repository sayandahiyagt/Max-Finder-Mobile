export function formatLocalDateTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export function localTimezoneOffset(value: string) {
  if (!value) return "";
  const date = new Date(value);
  // A time skipped when clocks move forward does not round trip.
  return Number.isFinite(date.getTime()) && formatLocalDateTime(date) === value
    ? String(date.getTimezoneOffset())
    : "";
}

export function parseLocalDateTime(value: unknown, rawOffset: unknown) {
  if (
    typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ||
    typeof rawOffset !== "string" || !/^-?\d{1,3}$/.test(rawOffset)
  ) return null;
  const offset = Number(rawOffset);
  if (Math.abs(offset) > 14 * 60) return null;

  const wallTime = new Date(`${value}:00.000Z`);
  if (!Number.isFinite(wallTime.getTime()) || wallTime.toISOString().slice(0, 16) !== value) return null;
  return new Date(wallTime.getTime() + offset * 60_000);
}
