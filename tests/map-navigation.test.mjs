import assert from "node:assert/strict";
import test from "node:test";
import { readExplore, rememberExplore } from "../src/lib/map-navigation.ts";

const entries = new Map();
Object.defineProperty(globalThis, "sessionStorage", {
  configurable: true,
  value: {
    setItem(key, value) { entries.set(key, String(value)); },
    getItem(key) { return entries.get(key) ?? null; },
  },
});

const key = "test-view";
const view = {
  center: { latitude: 33.77, longitude: -84.39 },
  field: { text: "Public park", selected: true },
  miles: 5,
  filters: { activityType: "spotted", species: "Dog", breed: "Terrier", timeRangeDays: 7 },
  camera: { center: { latitude: 33.78, longitude: -84.38 }, zoom: 15.25, pitch: 45, bearing: -35 },
};

test("restores the complete search and perspective independently", () => {
  rememberExplore(key, view);
  assert.deepEqual(readExplore(key), view);
  assert.equal(readExplore("other-view"), null);
  assert.equal(readExplore(null), null);
});

test("restores legacy flat-map snapshots at the equivalent vector zoom", () => {
  rememberExplore(key, { ...view, camera: { center: view.camera.center, zoom: 15.25 } });
  assert.deepEqual(readExplore(key), {
    ...view, camera: { center: view.camera.center, zoom: 14.25, pitch: 0, bearing: 0 },
  });
});

test("rejects invalid saved camera values", () => {
  for (const invalid of [{ pitch: -1 }, { pitch: 61 }, { pitch: "45" }, { bearing: 181 },
    { bearing: -181 }, { zoom: 20 }, { zoom: -1 }, { pitch: null }, { bearing: null }]) {
    rememberExplore(key, { ...view, camera: { ...view.camera, ...invalid } });
    assert.equal(readExplore(key), null, JSON.stringify(invalid));
  }
});
