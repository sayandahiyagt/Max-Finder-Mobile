import Link from "next/link";
import { Suspense } from "react";
import { findSpottingMatches } from "../lib/find-spotting-matches";
import { activityDetailHref } from "../lib/map-navigation";
import type { MatchReport } from "../lib/spotting-matches";

type MatchProps = { report: MatchReport; map?: string };

function elapsedLabel(elapsedMs: number) {
  const hours = Math.floor(elapsedMs / 3_600_000);
  if (!hours) return elapsedMs ? "Within an hour of last seen" : "At last-seen time";
  const [count, unit] = hours < 24 ? [hours, "hour"] : [Math.floor(hours / 24), "day"];
  return `${count} ${unit}${count === 1 ? "" : "s"} after last seen`;
}

async function MatchList({ report, map }: MatchProps) {
  const matches = await findSpottingMatches(report).catch(() => null);
  if (!matches) return <p>Could not load possible matches. Try refreshing this page.</p>;
  if (!matches.length) return <p>No matching Spottings yet.</p>;
  return (
    <ol className="report-list" role="list">
      {matches.map(({ id, species, locationLabel, spottedAt, miles, elapsedMs, factors }) => (
        <li key={id}>
          <Link className="report-card" prefetch={false} href={activityDetailHref("spotted", id, map)}>
            <span className="match-details">
              <strong>{species} spotted at {locationLabel}</strong>
              <span><time dateTime={spottedAt.toISOString()}>{spottedAt.toLocaleString("en-US", {
                dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
              })} UTC</time></span>
              <span>{miles < 0.1 ? "Under 0.1" : miles.toFixed(1)} mi from last-seen pin · {elapsedLabel(elapsedMs)}</span>
              <span>{factors.join(" · ")}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function SpottingMatches(props: MatchProps) {
  return (
    <section className="report-matches" aria-labelledby="report-matches-title">
      <h2 id="report-matches-title">Possible matches</h2>
      <p>Nearby Spottings after the pet was last seen, ranked by similarity. These are not confirmed matches.</p>
      <Suspense fallback={<p role="status">Loading possible matches…</p>}>
        <MatchList {...props} />
      </Suspense>
    </section>
  );
}
