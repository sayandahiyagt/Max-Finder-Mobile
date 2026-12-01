import assert from "node:assert/strict";
import test from "node:test";
import { parseLostReport } from "../src/lib/lost-report-input.ts";
import { parseReportPhoto, reportPhotoMaxBytes } from "../src/lib/report-photo.ts";

function draft(fields = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    petName: "  Clover  ",
    species: "Cat",
    breed: "",
    weightRange: "Unknown",
    description: "White paws and a red collar.",
    lastSeenAt: "2026-11-26T23:45",
    lastSeenAtTimezoneOffset: "300",
    latitude: "0",
    longitude: "-73.125",
    contactMethod: "in_app",
    contactInstructions: "  Ask about the collar.  ",
    ...fields,
  })) form.set(key, value);
  return form;
}

test("accepts a selected pin without an address and converts the last-seen time to UTC", () => {
  const result = parseLostReport(draft({ locationLabel: "", contactEmail: "not-stored@example.test" }));
  assert.equal(result.kind, "valid");
  assert.equal(result.report.lastSeenAt.toISOString(), "2026-11-27T04:45:00.000Z");
  assert.equal(result.report.latitude, 0);
  assert.equal(result.report.longitude, -73.125);
  assert.equal(result.report.locationLabel, null);
  assert.equal(result.report.breed, null);
  assert.equal(result.report.contactEmail, null);
  assert.equal(result.report.petName, "Clover");
  assert.equal(result.report.contactInstructions, "Ask about the collar.");
});

test("email requires an address and accepts a chosen label without changing coordinates", () => {
  const email = { contactMethod: "email" };
  assert.match(parseLostReport(draft(email)).message, /valid email/);
  assert.match(parseLostReport(draft({ ...email, contactEmail: "bad-address" })).message, /valid email/);
  const valid = parseLostReport(draft({
    ...email, contactEmail: " report@example.test ", locationLabel: "Library, Example City",
  }));
  assert.equal(valid.kind, "valid");
  assert.equal(valid.report.contactEmail, "report@example.test");
  assert.equal(valid.report.locationLabel, "Library, Example City");
  assert.equal(valid.report.longitude, -73.125);
});

test("accepts omitted or blank estimated weight and description", () => {
  const omitted = draft();
  omitted.delete("weightRange");
  omitted.delete("description");
  for (const form of [omitted, draft({ weightRange: "", description: " \n " })]) {
    const result = parseLostReport(form);
    assert.equal(result.kind, "valid");
    assert.equal(result.report.weightRange, "Unknown");
    assert.equal(result.report.description, "");
  }
});

test("rejects blank and invalid required report inputs", () => {
  for (const fields of [
    { petName: "" }, { petName: "a".repeat(101) }, { species: "Unknown" },
    { description: "a".repeat(2001) }, { weightRange: "invalid" },
    { latitude: "" }, { longitude: "NaN" }, { latitude: "91" }, { longitude: "0x10" },
    { lastSeenAt: "2026-02-30T12:45" }, { lastSeenAtTimezoneOffset: "" },
    { lastSeenAtTimezoneOffset: "841" }, { contactMethod: "phone" },
    { contactInstructions: "\0" },
  ]) assert.equal(parseLostReport(draft(fields)).kind, "error");
});

test("optional report photos accept JPEG, PNG and WebP signatures and reject mismatches or oversize files", async () => {
  assert.equal((await parseReportPhoto(null)).kind, "none");
  assert.equal((await parseReportPhoto(new File([], ""))).kind, "none");
  assert.equal((await parseReportPhoto(new File([], "empty.png", { type: "image/png" }))).kind, "error");
  for (const [type, extension, signature] of [
    ["image/jpeg", "jpg", [0xff, 0xd8, 0xff]],
    ["image/png", "png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ["image/webp", "webp", [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]],
  ]) {
    const valid = await parseReportPhoto(new File([new Uint8Array(signature)], "test", { type }));
    assert.equal(valid.kind, "image");
    assert.equal(valid.extension, extension);
    assert.equal((await parseReportPhoto(new File(["not an image"], "test", { type }))).kind, "error");
  }
  assert.equal((await parseReportPhoto(new File([new Uint8Array(reportPhotoMaxBytes + 1)], "large.png", { type: "image/png" }))).kind, "error");
});
