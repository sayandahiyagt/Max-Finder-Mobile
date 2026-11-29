import assert from "node:assert/strict";
import test from "node:test";
import { formatLocalDateTime, localTimezoneOffset } from "../src/lib/local-date-time.ts";
import { parseCoordinates } from "../src/lib/location.ts";

test("local date and time use the browser zone and the edited time's offset", () => {
  process.env.TZ = "America/New_York";
  assert.equal(formatLocalDateTime(new Date("2026-01-01T01:02:45Z")), "2025-12-31T20:02");
  assert.equal(localTimezoneOffset("2026-01-01T20:02"), "300");
  assert.equal(localTimezoneOffset("2026-07-01T20:02"), "240");
  assert.equal(localTimezoneOffset("2026-03-08T02:30"), "");
  assert.equal(localTimezoneOffset("2026-02-31T20:02"), "");
  assert.equal(localTimezoneOffset(""), "");

  process.env.TZ = "Asia/Kolkata";
  assert.equal(formatLocalDateTime(new Date("2026-01-01T23:15:30Z")), "2026-01-02T04:45");
  assert.equal(localTimezoneOffset("2026-01-02T04:45"), "-330");
});

test("coordinates must be finite numbers in geographic bounds", () => {
  assert.deepEqual(parseCoordinates(0, 0), { latitude: 0, longitude: 0 });
  assert.deepEqual(parseCoordinates(-90, 180), { latitude: -90, longitude: 180 });
  for (const [lat, lon] of [[91, 0], [0, -181], ["0", 1], [null, 0], [Infinity, 0], [0, NaN]]) {
    assert.equal(parseCoordinates(lat, lon), null);
  }
});
