"use client";

import { memo, useEffect, useEffectEvent, useState } from "react";
import type { GeoJSONSource } from "maplibre-gl";
import type { Coordinates } from "../lib/location";
import { radiusRing, viewportQuery } from "../lib/map-geography";
import type { MapPin } from "../lib/map-activity";
import styles from "./explore-map.module.css";
import { createMarkerElement, MapMarker, PickOnMapClick, useMap } from "./map-surface";
import type { PinPreviewSelection } from "./pin-preview";

const radiusSource = "search-radius";
const radiusFill = "search-radius-fill";
const radiusLine = "search-radius-line";

function SearchRadius({ center, miles }: { center: Coordinates; miles: number }) {
  const map = useMap();
  const { latitude, longitude } = center;
  const geometry = useEffectEvent(() => ({
    type: "Polygon" as const,
    coordinates: [radiusRing({ latitude, longitude }, miles)],
  }));
  useEffect(() => {
    if (!map) return;
    const initialize = () => {
      if (!map.isStyleLoaded() || map.getSource(radiusSource)) return;
      const color = "#d4d4d4";
      map.addSource(radiusSource, { type: "geojson", data: geometry() });
      map.addLayer({ id: radiusFill, type: "fill", source: radiusSource,
        paint: { "fill-color": color, "fill-opacity": 0.08 } });
      map.addLayer({ id: radiusLine, type: "line", source: radiusSource,
        paint: { "line-color": color, "line-width": 2 } });
    };
    const subscription = map.on("styledata", initialize);
    const loaded = map.on("load", initialize);
    initialize();
    return () => {
      subscription.unsubscribe();
      loaded.unsubscribe();
      if (map.getLayer(radiusLine)) map.removeLayer(radiusLine);
      if (map.getLayer(radiusFill)) map.removeLayer(radiusFill);
      if (map.getSource(radiusSource)) map.removeSource(radiusSource);
    };
  }, [map]);
  useEffect(() => {
    map?.getSource<GeoJSONSource>(radiusSource)?.setData({
      type: "Polygon", coordinates: [radiusRing({ latitude, longitude }, miles)],
    });
  }, [map, latitude, longitude, miles]);
  return null;
}

export function pinTitle(pin: MapPin) {
  return pin.type === "lost" ? `Lost pet: ${pin.name}` : `Spotting: ${pin.species}`;
}

const ActivityMarker = memo(function ActivityMarker({ pin, onPreview, onPreviewLeave }: {
  pin: MapPin;
  onPreview: (selection: PinPreviewSelection) => void;
  onPreviewLeave: () => void;
}) {
  const [element] = useState(() => {
    const marker = createMarkerElement(`${styles.pin} ${styles[pin.type]}`, 36);
    marker.tabIndex = 0;
    marker.setAttribute("role", "button");
    return marker;
  });
  const title = pinTitle(pin);
  useEffect(() => {
    const show = (trigger: PinPreviewSelection["trigger"]) => onPreview({ pin, anchor: element, trigger });
    const hover = (event: PointerEvent) => {
      if (event.pointerType !== "touch") show("hover");
    };
    const focus = () => {
      if (element.matches(":focus-visible")) show("focus");
    };
    const click = (event: MouseEvent) => {
      event.stopPropagation();
      show("click");
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      show("keyboard");
    };
    element.setAttribute("aria-label", title);
    element.addEventListener("pointerenter", hover);
    element.addEventListener("pointerleave", onPreviewLeave);
    element.addEventListener("focus", focus);
    element.addEventListener("blur", onPreviewLeave);
    element.addEventListener("click", click);
    element.addEventListener("keydown", keydown);
    return () => {
      element.removeEventListener("pointerenter", hover);
      element.removeEventListener("pointerleave", onPreviewLeave);
      element.removeEventListener("focus", focus);
      element.removeEventListener("blur", onPreviewLeave);
      element.removeEventListener("click", click);
      element.removeEventListener("keydown", keydown);
    };
  }, [element, pin, title, onPreview, onPreviewLeave]);
  return <MapMarker point={{ latitude: pin.position[0], longitude: pin.position[1] }} element={element} />;
});

export function ExploreLayers({ center, miles, pins, onBounds, onPick, onPreview, onPreviewLeave, onMoveStart }: {
  center: Coordinates;
  miles: number;
  pins: MapPin[];
  onBounds: (value: string) => void;
  onPick: (point: Coordinates) => void;
  onPreview: (selection: PinPreviewSelection) => void;
  onPreviewLeave: () => void;
  onMoveStart: () => void;
}) {
  const map = useMap();
  const [searchMarker] = useState(() => createMarkerElement(styles.searchPin, 22, "Search center"));
  useEffect(() => {
    if (!map) return;
    function update() {
      if (!map) return;
      const container = map.getContainer();
      if (!container.clientWidth || !container.clientHeight) return;
      const bounds = map.getBounds();
      onBounds(viewportQuery(bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()));
    }
    const start = map.on("movestart", onMoveStart);
    const end = map.on("moveend", update);
    const resize = map.on("resize", update);
    update();
    return () => {
      start.unsubscribe();
      end.unsubscribe();
      resize.unsubscribe();
    };
  }, [map, onBounds, onMoveStart]);
  return (
    <>
      <PickOnMapClick onPick={onPick} />
      <SearchRadius center={center} miles={miles} />
      <MapMarker point={center} element={searchMarker} onDragEnd={onPick} />
      {pins.map(pin => <ActivityMarker key={`${pin.type}:${pin.id}`} pin={pin}
        onPreview={onPreview} onPreviewLeave={onPreviewLeave} />)}
    </>
  );
}
