import assert from "node:assert/strict";
import test from "node:test";
import { cameraPosition, mapPosition, mercatorLatitude, nearestLongitude, radiusBounds, radiusRing, viewportQuery, wrapLongitude } from "../src/lib/map-geography.ts";
import { earthRadiusMiles } from "../src/lib/location.ts";
import { parseMapRequest } from "../src/lib/map-request.ts";

const radians = Math.PI / 180;
function distance(center, [longitude, latitude]) {
  const a = Math.sin((latitude - center.latitude) * radians / 2) ** 2
    + Math.cos(latitude * radians) * Math.cos(center.latitude * radians)
    * Math.sin((longitude - center.longitude) * radians / 2) ** 2;
  return 2 * earthRadiusMiles * Math.asin(Math.min(1, Math.sqrt(a)));
}

test("converts coordinates without changing saved locations", () => {
  assert.deepEqual(mapPosition({ latitude: 40.7, longitude: -74 }), [-74, 40.7]);
  assert.deepEqual(cameraPosition({ latitude: 90, longitude: 0 }), [0, mercatorLatitude]);
  assert.deepEqual(cameraPosition({ latitude: -90, longitude: 0 }), [0, -mercatorLatitude]);
  assert.equal(wrapLongitude(541), -179);
  assert.equal(wrapLongitude(-541), 179);
  assert.equal(nearestLongitude(-179, 181), 181);
});

test("radius vertices agree with spherical distance at supported radii", () => {
  for (const center of [{ latitude: 0, longitude: 0 }, { latitude: 40.7, longitude: -74 },
    { latitude: 70, longitude: 179.9 }, { latitude: -80, longitude: -179.9 },
    { latitude: 89.9, longitude: 179 }, { latitude: -89.9, longitude: -179 },
    { latitude: 90, longitude: 0 }, { latitude: -90, longitude: 0 }]) {
    for (const miles of [1, 25, 50]) {
      const ring = radiusRing(center, miles);
      assert.deepEqual(ring[0], ring.at(-1));
      for (const vertex of ring.slice(0, 129)) assert.ok(Math.abs(distance(center, vertex) - miles) < 0.00001);
      for (let i = 1; i < 129; i++) assert.ok(Math.abs(ring[i][0] - ring[i - 1][0]) <= 180);
      const [sw, ne] = radiusBounds(center, miles);
      assert.ok(sw[1] >= -mercatorLatitude && ne[1] <= mercatorLatitude);
      assert.ok(sw[0] <= ne[0] && sw[1] <= ne[1]);
    }
  }
});

test("viewport queries preserve dateline crossings and full world views", () => {
  for (const [west, east, expectedWest, expectedEast] of [[179, 181, 179, -179],
    [-181, -179, 179, -179], [539, 541, 179, -179], [-200, 200, -180, 180],
    [170, 180, 170, 180], [-180, -170, -180, -170]]) {
    const result = parseMapRequest(new URLSearchParams(viewportQuery(-10, west, 10, east)));
    assert.equal(result.ok, true);
    assert.equal(result.value.bounds.minLng, expectedWest);
    assert.equal(result.value.bounds.maxLng, expectedEast);
  }
});
