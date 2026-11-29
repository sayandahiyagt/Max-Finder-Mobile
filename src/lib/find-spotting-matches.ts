import "server-only";

import { getDatabase } from "./db";
import { matchLatitudeDelta, matchWindowMs, rankSpottingMatches, type MatchReport } from "./spotting-matches";

export async function findSpottingMatches(report: MatchReport) {
  const now = new Date();
  // The latitude band safely includes the whole search circle, even across the dateline.
  const latest = new Date(Math.min(now.getTime(), report.lastSeenAt.getTime() + matchWindowMs));
  const candidates = await getDatabase().spotting.findMany({
    where: {
      species: report.species,
      latitude: { gte: report.latitude - matchLatitudeDelta, lte: report.latitude + matchLatitudeDelta },
      spottedAt: { gte: report.lastSeenAt, lte: latest },
    },
    select: {
      id: true, species: true, latitude: true, longitude: true, spottedAt: true, locationLabel: true,
      breed: true, weightRange: true, description: true, distinguishingCharacteristics: true,
    },
  });
  return rankSpottingMatches(report, candidates, now);
}
