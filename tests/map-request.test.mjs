import assert from "node:assert/strict";
import test from "node:test";
import { parseMapRequest } from "../src/lib/map-request.ts";

const viewport = { minLat: "40.7", maxLat: "40.8", minLng: "-74.1", maxLng: "-73.9" };
const parse = (params = {}) => parseMapRequest(new URLSearchParams({ ...viewport, ...params }));

test("requires current viewport bounds and caps the default lookback at 30 days", () => {
  assert.equal(parseMapRequest(new URLSearchParams()).ok, false);
  assert.deepEqual(parse(), {
    ok: true, value: {
      bounds: { minLat: 40.7, maxLat: 40.8, minLng: -74.1, maxLng: -73.9 },
      activityType: "all", species: null, breed: "", timeRangeDays: 30, radius: null,
    },
  });
});

test("parses the filters together and accepts each supported distance and time", () => {
  const center = { centerLatitude: "40.71", centerLongitude: "-74" };
  assert.deepEqual(parse({ ...center, radiusMiles: "5", timeRangeDays: "7", activityType: "spotted", species: " cat ", breed: " Domestic Short " }), {
    ok: true, value: {
      bounds: { minLat: 40.7, maxLat: 40.8, minLng: -74.1, maxLng: -73.9 },
      activityType: "spotted", species: "Cat", breed: "Domestic Short", timeRangeDays: 7,
      radius: { center: { latitude: 40.71, longitude: -74 }, miles: 5 },
    },
  });
  for (let miles = 1; miles <= 50; miles++) {
    for (const days of [1, 7, 30]) {
      const result = parse({ ...center, radiusMiles: String(miles), timeRangeDays: String(days) });
      assert.equal(result.ok, true);
      assert.equal(result.value.radius.miles, miles);
      assert.equal(result.value.timeRangeDays, days);
    }
  }
});

test("rejects malformed bounds, filters, and incomplete radius searches", () => {
  for (const value of [
    { maxLat: "" }, { minLat: "20", maxLat: "10" }, { minLat: "-91" }, { maxLat: "91" },
    { maxLat: "Infinity" }, { minLat: "0x20" }, { minLng: "-181" }, { maxLng: "181" },
    { minLng: "10", maxLng: "10" }, { minLng: "180", maxLng: "-180" },
    { activityType: "messages" }, { species: "Rabbit" }, { breed: "a".repeat(101) }, { breed: "\0" },
    { timeRangeDays: "0" }, { timeRangeDays: "31" }, { timeRangeDays: "any" }, { timeRangeDays: "" },
    { centerLatitude: "40.7", radiusMiles: "5" }, { centerLatitude: "40.7", centerLongitude: "-74" },
    { centerLatitude: "91", centerLongitude: "-74", radiusMiles: "5" },
    ...["0", "51", "3.5", "1e1", " 5 ", ""].map(radiusMiles => ({
      centerLatitude: "40.7", centerLongitude: "-74", radiusMiles,
    })), { radiusMiles: "1" },
  ]) assert.equal(parse(value).ok, false, JSON.stringify(value));

  const duplicates = new URLSearchParams(viewport);
  duplicates.append("minLat", "30");
  assert.equal(parseMapRequest(duplicates).ok, false);
});

test("accepts a viewport crossing the antimeridian and a radius centered at zero", () => {
  assert.equal(parse({ minLng: "179.9", maxLng: "-179.9" }).ok, true);
  assert.equal(parse({ centerLatitude: "0", centerLongitude: "0", radiusMiles: "1" }).ok, true);
});
