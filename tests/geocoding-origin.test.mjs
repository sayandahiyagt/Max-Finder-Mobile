import assert from "node:assert/strict";
import test from "node:test";
import { geocodingOrigin } from "../src/lib/geocoding-origin.ts";

const publicUrl = "https://nominatim.openstreetmap.org";

test("public Nominatim requires an explicit Preview pilot setting", () => {
  assert.equal(geocodingOrigin({ GEOCODING_URL: publicUrl, VERCEL_ENV: "preview" }), null);
  assert.equal(geocodingOrigin({
    GEOCODING_URL: publicUrl,
    VERCEL_ENV: "preview",
    PUBLIC_NOMINATIM_PREVIEW_PILOT: "1",
  })?.origin, publicUrl);
});

test("the Preview pilot setting cannot enable public Nominatim locally or in another stage", () => {
  for (const VERCEL_ENV of [undefined, "development", "local", "unknown"]) {
    assert.equal(geocodingOrigin({
      GEOCODING_URL: publicUrl,
      VERCEL_ENV,
      PUBLIC_NOMINATIM_PREVIEW_PILOT: "1",
    }), null);
  }
  for (const flag of ["", "0", "true"]) {
    assert.equal(geocodingOrigin({
      GEOCODING_URL: publicUrl,
      VERCEL_ENV: "preview",
      PUBLIC_NOMINATIM_PREVIEW_PILOT: flag,
    }), null);
  }
});

test("Production and alternate Nominatim origins retain their existing behavior", () => {
  assert.equal(geocodingOrigin({ GEOCODING_URL: publicUrl, VERCEL_ENV: "production" })?.origin, publicUrl);
  assert.equal(geocodingOrigin({ GEOCODING_URL: "https://geocoder.example.com" })?.origin, "https://geocoder.example.com");
  assert.equal(geocodingOrigin({ GEOCODING_URL: "http://127.0.0.1:8080" })?.origin, "http://127.0.0.1:8080");
});

test("invalid origins and public-host aliases cannot bypass the stage check", () => {
  for (const GEOCODING_URL of [
    "https://nominatim.openstreetmap.org.",
    "https://NOMINATIM.OPENSTREETMAP.ORG",
    "https://nominatim.openstreetmap.org:443",
  ]) {
    assert.equal(geocodingOrigin({ GEOCODING_URL, VERCEL_ENV: "preview" }), null);
  }
  for (const GEOCODING_URL of [
    "",
    "not a URL",
    `${publicUrl}/search`,
    `${publicUrl}/?key=test`,
    "https://test@example.com",
    "http://geocoder.example.com",
  ]) {
    assert.equal(geocodingOrigin({ GEOCODING_URL, VERCEL_ENV: "production" }), null);
  }
});
