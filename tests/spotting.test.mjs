import assert from "node:assert/strict";
import test from "node:test";
import { parseSpotting } from "../src/lib/spotting-input.ts";

function spotting(fields = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    species: "Dog",
    spottedAt: "2026-11-27T11:40",
    spottedAtTimezoneOffset: "300",
    latitude: "0",
    longitude: "-73.125",
    photo: new File([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)], "fixture.png", { type: "image/png" }),
    ...fields,
  })) {
    if (value !== null) form.set(key, value);
  }
  return form;
}

test("accepts the required observation and photo without account or contact data", async () => {
  const result = await parseSpotting(spotting({
    locationLabel: "Unverified label", ownerId: "not an owner", contactEmail: "ignored@example.test",
  }));
  assert.equal(result.kind, "valid");
  assert.deepEqual(result.observation, {
    species: "Dog", latitude: 0, longitude: -73.125, spottedAt: new Date("2026-11-27T16:40Z"),
    breed: null, weightRange: null, description: null, distinguishingCharacteristics: null,
  });
  assert.equal(result.image.extension, "png");
  assert.deepEqual(result.framing, { x: 50, y: 50, zoom: 100 });
});

test("keeps optional details and the same crop used by report photos", async () => {
  const result = await parseSpotting(spotting({
    breed: " Terrier ", weightRange: "10–25 lbs", description: "Near the entrance",
    distinguishingCharacteristics: "White paws", photoPositionX: "20", photoPositionY: "83", photoZoom: "200",
  }));
  assert.equal(result.kind, "valid");
  assert.equal(result.observation.breed, "Terrier");
  assert.equal(result.observation.weightRange, "10–25 lbs");
  assert.equal(result.observation.description, "Near the entrance");
  assert.equal(result.observation.distinguishingCharacteristics, "White paws");
  assert.deepEqual(result.framing, { x: 20, y: 83, zoom: 200 });
});

test("rejects missing or invalid species, time, explicitly selected point and supported photo", async () => {
  for (const fields of [
    { species: "" }, { species: "Rabbit" }, { spottedAt: null }, { spottedAt: "2026-02-30T14:00" },
    { spottedAtTimezoneOffset: "841" }, { latitude: "", longitude: "" }, { latitude: "91" },
    { longitude: "0x10" }, { weightRange: "Small" }, { breed: "Dog\nCat" },
    { description: "a".repeat(2001) }, { distinguishingCharacteristics: "\0" },
    { photo: null }, { photo: new File(["not an image"], "test.png", { type: "image/png" }) },
    { photoPositionX: "20", photoPositionY: "30", photoZoom: "401" },
  ]) assert.equal((await parseSpotting(spotting(fields))).kind, "error", Object.keys(fields).join(", "));
});
