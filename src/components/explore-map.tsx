"use client";

import type { Map as LeafletMap } from "leaflet";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { newYork, type Coordinates, type Place } from "../lib/location";
import { deviceLocationErrors, getDeviceCoordinates } from "../lib/location-client";
import type { MapActivity, MapPin } from "../lib/map-activity";
import { readExplore, rememberExplore, type ExploreFilters } from "../lib/map-navigation";
import { mapActivityTypes, mapTimeRangeDays, maxMapRadiusMiles, minMapRadiusMiles } from "../lib/map-request";
import { speciesOptions } from "../lib/pet-options";
import { ExploreLayers } from "./explore-layers";
import styles from "./explore-map.module.css";
import { MapSurface, wrappedCoordinates } from "./map-surface";
import { PinPreview, type PinPreviewSelection } from "./pin-preview";
import { PublicAddressDialog, PublicPlaceSearch, usePlaceLookup, type PublicAddressDialogHandle } from "./public-place-search";

type ActivityResult = { kind: "ready"; activity: MapActivity } | { kind: "error" };
const activityOptions = { all: "All activity", lost: "Lost pet reports", spotted: "Spottings" } as const;
const timeText = { 1: "24 hours", 7: "7 days", 30: "30 days" } as const;
const emptyPins: MapPin[] = [];

function useMapActivity(query: string | undefined, attempt: number) {
  const request = useMemo(() => ({ query, attempt }), [query, attempt]);
  const [response, setResponse] = useState<{ request: typeof request; result: ActivityResult }>();
  useEffect(() => {
    if (!request.query) return;
    const controller = new AbortController();
    // Wait for rapid slider changes before fetching the visible pins.
    const timer = setTimeout(() => {
      void fetch(`/api/map?${request.query}`, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8_000)]),
      }).then(async response => {
        if (!response.ok) throw new Error("Map request failed.");
        return await response.json() as MapActivity;
      }).then(activity => {
        if (!controller.signal.aborted) setResponse({ request, result: { kind: "ready", activity } });
      }).catch(() => {
        if (!controller.signal.aborted) setResponse({ request, result: { kind: "error" } });
      });
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request]);
  return response?.request === request ? response.result : null;
}

export function ExploreMap({ returnKey }: { returnKey: string | null }) {
  const hint = useId();
  const map = useRef<LeafletMap>(null);
  const address = useRef<HTMLInputElement>(null);
  const consentDialog = useRef<PublicAddressDialogHandle>(null);
  const [restored] = useState(() => readExplore(returnKey));
  const [mapKey] = useState(() => restored && returnKey ? returnKey : crypto.randomUUID());
  const [center, setCenter] = useState<Coordinates>(restored?.center ?? newYork);
  const [miles, setMiles] = useState(restored?.miles ?? minMapRadiusMiles);
  const [camera, setCamera] = useState(restored?.camera);
  const [bounds, setBounds] = useState<{ view: string; value: string }>();
  const [filters, setFilters] = useState<ExploreFilters>(
    restored?.filters ?? { activityType: "all", species: "", breed: "", timeRangeDays: 30 },
  );
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<PinPreviewSelection>();
  const previewCard = useRef<HTMLElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const restoringFocus = useRef(false);
  const lookup = usePlaceLookup(restored?.field.text ?? "New York City", restored?.field.selected);
  const { revise, isCurrent, replace, setFeedback } = lookup;
  const radiusText = `${miles} ${miles === 1 ? "mile" : "miles"}`;
  const view = `${center.latitude},${center.longitude},${miles}`;
  const onBounds = useCallback((value: string) => {
    setBounds(previous => previous?.view === view && previous.value === value ? previous : { view, value });
  }, [view]);
  const activity = useMapActivity(bounds?.view === view ? `${bounds.value}&${new URLSearchParams({
    ...filters, timeRangeDays: String(filters.timeRangeDays),
    centerLatitude: String(center.latitude), centerLongitude: String(center.longitude), radiusMiles: String(miles),
  })}` : undefined, attempt);
  const reports = activity?.kind === "ready" ? activity.activity.reports : emptyPins;
  const spottings = activity?.kind === "ready" ? activity.activity.spottings : emptyPins;
  const pins = useMemo(() => [...reports, ...spottings], [reports, spottings]);
  const shownPreview = preview && pins.includes(preview.pin) ? preview : undefined;
  const keepPreview = useCallback(() => clearTimeout(closeTimer.current), []);
  const closePreview = useCallback(() => {
    keepPreview();
    setPreview(undefined);
  }, [keepPreview]);
  const leavePreview = useCallback(() => {
    keepPreview();
    // Give the pointer time to reach the card without closing it between targets.
    closeTimer.current = setTimeout(() => {
      const activeCard = previewCard.current;
      const stay = activeCard?.matches(":hover") || activeCard?.contains(document.activeElement);
      if (!stay) setPreview(current => current?.trigger === "click" ||
        current?.anchor.matches(":hover, :focus-visible") ? current : undefined);
    }, 240);
  }, [keepPreview]);
  const showPreview = useCallback((selection: PinPreviewSelection) => {
    const { anchor, trigger } = selection;
    if (restoringFocus.current || (trigger === "hover" && previewCard.current?.contains(document.activeElement))) return;
    keepPreview();
    setPreview(current => {
      if (current?.anchor !== anchor) return selection;
      if (trigger === "hover") return current;
      if (trigger === "click" && current.trigger === "click") return undefined;
      return selection;
    });
  }, [keepPreview]);

  useEffect(() => keepPreview, [keepPreview]);
  useEffect(() => {
    if (!shownPreview) return;
    const { anchor } = shownPreview;
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (previewCard.current?.contains(document.activeElement)) {
        restoringFocus.current = true;
        anchor.focus({ preventScroll: true });
        restoringFocus.current = false;
      }
      closePreview();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [closePreview, shownPreview]);
  useEffect(() => {
    if (restored) return;
    const version = revise();
    void getDeviceCoordinates({ timeout: 8_000, maximumAge: 60_000 }).then(result => {
      if (!isCurrent(version)) return;
      if ("point" in result) {
        setCenter(result.point);
        replace("Current location", true);
      } else {
        setFeedback({ kind: "status", text: "Browsing New York City. Search for a place or move the search pin." });
      }
    });
  }, [isCurrent, replace, restored, revise, setFeedback]);

  function choose(point: Coordinates, label: string) {
    closePreview();
    setCamera(undefined);
    setCenter(point);
    replace(label, true);
  }

  function pickPin(point: Coordinates) {
    if (consentDialog.current?.open(() => lookup.reverse(point, undefined, true))) {
      choose(point, "Dropped pin");
    }
  }

  async function locateDevice() {
    const version = revise();
    setFeedback({ kind: "status", text: "Getting device location…" });
    const result = await getDeviceCoordinates();
    if (!isCurrent(version)) return;
    if ("point" in result) {
      choose(result.point, "Current location");
      lookup.reverse(result.point, undefined, true);
    } else setFeedback({ kind: "error", text: deviceLocationErrors[result.error] });
  }

  function rememberMap() {
    const instance = map.current;
    if (!instance) return;
    rememberExplore(mapKey, {
      center, miles, filters, field: lookup.field,
      camera: { center: wrappedCoordinates(instance, instance.getCenter()), zoom: instance.getZoom() },
    });
  }

  return (
    <div className={styles.explore}>
      <div className={`stacked-form ${styles.location}`}>
        <PublicPlaceSearch lookup={lookup} label="Search location" idleText=""
          consent={{
            layout: "explore", address,
            onFind: () => consentDialog.current?.open(() => lookup.search(true)),
            onLocate: () => consentDialog.current?.open(() => void locateDevice()),
          }}
          onChoose={(place: Place) => choose(place, place.label)} />
        <PublicAddressDialog ref={consentDialog} onChangeAddress={() => {
          replace("", false);
          address.current?.focus();
        }} />
      </div>
      <details className={`stacked-form ${styles.filters}`}>
        <summary>Advanced filters</summary>
        <div>
          <label>Activity
            <select value={filters.activityType} onChange={event => {
              const value = mapActivityTypes.find(type => type === event.target.value);
              if (value) setFilters({ ...filters, activityType: value });
            }}>
              {mapActivityTypes.map(value => <option key={value} value={value}>{activityOptions[value]}</option>)}
            </select>
          </label>
          <label>Time
            <select value={filters.timeRangeDays} onChange={event => {
              const value = mapTimeRangeDays.find(value => String(value) === event.target.value);
              if (value) setFilters({ ...filters, timeRangeDays: value });
            }}>
              {mapTimeRangeDays.map(days => <option key={days} value={days}>{timeText[days]}</option>)}
            </select>
          </label>
          <label>Species
            <select value={filters.species} onChange={event => setFilters({ ...filters, species: event.target.value })}>
              <option value="">All species</option>
              {speciesOptions.map(species => <option key={species}>{species}</option>)}
            </select>
          </label>
          <label>Breed
            <input type="search" value={filters.breed} maxLength={100} placeholder="Any breed"
              onChange={event => setFilters({ ...filters, breed: event.target.value })} />
          </label>
        </div>
      </details>
      <p id={hint}>Click the map or drag the green pin to move the search center. Focus the map to scroll or use the arrow keys.</p>
      <div className={styles.map}>
        <MapSurface ref={map} center={center} radiusMiles={miles} camera={camera} label="Community map" descriptionId={hint}>
          <ExploreLayers center={center} miles={miles} pins={pins} onBounds={onBounds}
            onPick={pickPin} onPreview={showPreview} onPreviewLeave={leavePreview} onMoveStart={closePreview} />
        </MapSurface>
        <label className={styles.radiusControl}>
          <span>Radius <span>{radiusText}</span></span>
          <input type="range" min={minMapRadiusMiles} max={maxMapRadiusMiles} step={1} value={miles}
            aria-label="Radius" aria-valuetext={radiusText} onChange={event => {
              closePreview();
              setCamera(undefined);
              setMiles(event.currentTarget.valueAsNumber);
            }} />
        </label>
        {shownPreview && <PinPreview selection={shownPreview} card={previewCard}
          mapKey={mapKey} onNavigate={rememberMap} onEnter={keepPreview} onLeave={leavePreview} />}
      </div>
      <ul className={styles.legend} aria-label="Map legend">
        <li><span className={styles.lost} />Lost pet report</li>
        <li><span className={styles.spotted} />Spotting</li>
      </ul>
      <div className={styles.activity}>
        <p role="status">{!activity ? "Loading map activity…" : activity.kind === "error" ? "Map activity couldn’t load."
          : `${reports.length} ${reports.length === 1 ? "lost pet report" : "lost pet reports"} · ${spottings.length} ${spottings.length === 1 ? "spotting" : "spottings"}`}</p>
        {activity?.kind === "error" && <button type="button" className={styles.smallButton}
          onClick={() => setAttempt(value => value + 1)}>Retry map</button>}
      </div>
    </div>
  );
}
