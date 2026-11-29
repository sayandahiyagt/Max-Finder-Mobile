import { earthRadiusMiles, type Coordinates } from "./location.ts";
import { weightRanges } from "./pet-options.ts";

type PetDetails = { species: string; breed: string | null; weightRange: string | null; description: string | null };
export type MatchReport = Coordinates & PetDetails & { lastSeenAt: Date };
type Candidate = Coordinates & PetDetails & {
  id: string;
  spottedAt: Date;
  locationLabel: string;
  distinguishingCharacteristics: string | null;
};

export const matchRadiusMiles = 25;
export const matchWindowMs = 30 * 24 * 60 * 60 * 1000;
const mileTolerance = 1e-9;
const radians = Math.PI / 180;
export const matchLatitudeDelta = (matchRadiusMiles + mileTolerance) / earthRadiusMiles / radians;
const knownWeights = weightRanges.filter(range => range !== "Unknown");

function distanceInMiles(a: Coordinates, b: Coordinates) {
  const haversine = Math.sin((a.latitude - b.latitude) * radians / 2) ** 2 +
    Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) *
    Math.sin((a.longitude - b.longitude) * radians / 2) ** 2;
  return 2 * earthRadiusMiles * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

function words(value: string | null) {
  return value?.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

const commonWords = new Set(["and", "are", "cat", "dog", "has", "have", "its", "pet", "she", "the", "was", "with"]);

export function rankSpottingMatches(report: MatchReport, candidates: Candidate[], now: Date) {
  const breed = words(report.breed).join(" ");
  const weight = knownWeights.indexOf(report.weightRange ?? "");
  const traits = new Set(words(report.description).filter(word => word.length > 2 && !commonWords.has(word)));
  return candidates.flatMap(spotting => {
    const { id, species, locationLabel, spottedAt } = spotting;
    const elapsedMs = spottedAt.getTime() - report.lastSeenAt.getTime();
    if (species !== report.species || elapsedMs < 0 || elapsedMs > matchWindowMs || spottedAt > now) return [];
    const miles = distanceInMiles(report, spotting);
    if (miles > matchRadiusMiles + mileTolerance) return [];

    // Distance and time carry the most weight; absent or dissimilar traits add no points.
    let score = 35 * Math.max(0, 1 - miles / matchRadiusMiles) + 20 * (1 - elapsedMs / matchWindowMs);
    const factors = ["Same species"];
    if (breed && breed === words(spotting.breed).join(" ")) {
      score += 15;
      factors.push("Same breed");
    }
    const spottingTraits = new Set([...words(spotting.description), ...words(spotting.distinguishingCharacteristics)]);
    const shared = [...spottingTraits].filter(word => traits.has(word)).length;
    if (shared) {
      score += Math.min(shared, 3) * 6;
      factors.push("Shared physical description");
    }
    const observedWeight = knownWeights.indexOf(spotting.weightRange ?? "");
    if (weight >= 0 && observedWeight >= 0) {
      const gap = Math.abs(weight - observedWeight);
      const factor = ["Same estimated weight range", "Adjacent estimated weight ranges",
        "Estimated weight ranges two bands apart"][gap];
      if (factor) {
        score += 12 - 4 * gap;
        factors.push(factor);
      }
    }
    return [{ id, species, locationLabel, spottedAt, miles, elapsedMs, score, factors }];
  }).sort((a, b) => b.score - a.score || a.miles - b.miles ||
    a.elapsedMs - b.elapsedMs || a.id.localeCompare(b.id)).slice(0, 30);
}
