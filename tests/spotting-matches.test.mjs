import assert from "node:assert/strict";
import test from "node:test";
import { rankSpottingMatches } from "../src/lib/spotting-matches.ts";

const report = {
  species: "Dog", breed: null, weightRange: "10–25 lbs", description: "White paws and a crooked tail",
  latitude: 0, longitude: 0, lastSeenAt: new Date("2025-01-01T12:00Z"),
};
const now = new Date("2025-02-04T12:00Z");
const spotting = (id, changes = {}) => ({
  id, species: "Dog", breed: null, weightRange: null, description: null, distinguishingCharacteristics: null,
  latitude: 0, longitude: 0, spottedAt: new Date("2025-01-02T12:00Z"), locationLabel: "Public park",
  ...changes,
});

test("exact and adjacent weight ranges beat more distant ranges without excluding them", () => {
  const matches = rankSpottingMatches(report, [
    spotting("far", { weightRange: "Over 75 lbs" }),
    spotting("adjacent", { weightRange: "26–50 lbs" }),
    spotting("exact", { weightRange: "10–25 lbs" }),
    spotting("two-apart", { weightRange: "51–75 lbs" }),
  ], now);
  assert.deepEqual(matches.map(match => match.id), ["exact", "adjacent", "two-apart", "far"]);
  assert.ok(matches[0].factors.includes("Same estimated weight range"));
  assert.ok(matches[1].factors.includes("Adjacent estimated weight ranges"));
  assert.ok(matches[2].factors.includes("Estimated weight ranges two bands apart"));
  assert.ok(matches[3].factors.every(factor => !factor.includes("weight")));
  const unknown = rankSpottingMatches({ ...report, weightRange: "Unknown" }, [
    spotting("unknown", { weightRange: "Unknown" }), spotting("missing"),
  ], now);
  assert.equal(unknown.length, 2);
  assert.ok(unknown.every(match => match.factors.every(factor => !factor.includes("weight"))));
});

test("closer, earlier and more similar Spottings rank higher and say why", () => {
  const ranked = rankSpottingMatches({ ...report, breed: "Cão da Serra" }, [
    spotting("base"),
    spotting("breed", { breed: "CAO DA SERRA" }),
    spotting("description", { description: "White paws", distinguishingCharacteristics: "Crooked tail, white paws" }),
    spotting("closer-time", { spottedAt: new Date("2025-01-01T15:00Z") }),
    spotting("farther", { longitude: 0.1 }), // About 7 miles east on the equator.
  ], now);
  assert.deepEqual(ranked.map(match => match.id), ["description", "breed", "closer-time", "base", "farther"]);
  assert.ok(ranked[0].factors.includes("Shared physical description"));
  assert.ok(ranked[1].factors.includes("Same breed"));
  assert.ok(ranked.every(match => match.factors.includes("Same species")));
  assert.ok(ranked[4].miles > 6.9 && ranked[4].miles < 7);
});

test("only same-species Spottings at or after last seen, within 30 days and 25 miles qualify", () => {
  const ranked = rankSpottingMatches(report, [
    spotting("other-species", { species: "Cat" }),
    spotting("before", { spottedAt: new Date("2025-01-01T11:59:59.999Z") }),
    spotting("start", { spottedAt: report.lastSeenAt }),
    spotting("end", { spottedAt: new Date("2025-01-31T12:00Z") }),
    spotting("old", { spottedAt: new Date("2025-01-31T12:00:00.001Z") }),
    spotting("edge", { latitude: 0.361822 }),
    spotting("outside", { latitude: 0.362 }),
  ], now);
  assert.deepEqual(ranked.map(match => match.id), ["start", "end", "edge"]);
  assert.deepEqual(rankSpottingMatches(report, [spotting("future")], report.lastSeenAt), []);
  assert.deepEqual(rankSpottingMatches({ ...report, longitude: 179.99 }, [
    spotting("across", { longitude: -179.99 }),
  ], now).map(match => match.id), ["across"]);
});

test("at most 30 matches return in deterministic order, regardless of candidate order", () => {
  const ids = Array.from({ length: 35 }, (_, i) => `spot-${String(i).padStart(2, "0")}`);
  assert.deepEqual(rankSpottingMatches(report, ids.toReversed().map(id => spotting(id)), now)
    .map(match => match.id), ids.slice(0, 30));
});
