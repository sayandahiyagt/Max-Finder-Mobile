"use client";

import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl, type LngLat } from "maplibre-gl";
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Coordinates } from "../lib/location";
import { cameraPosition, radiusBounds, wrapLongitude } from "../lib/map-geography";
import type { MapCamera } from "../lib/map-navigation";
import { buildingLayer, mapStyle, matteStyle } from "./map-style";

const MapContext = createContext<MapLibreMap | null>(null);
export const useMap = () => useContext(MapContext);

export function wrappedCoordinates(point: LngLat): Coordinates {
  return { latitude: point.lat, longitude: wrapLongitude(point.lng) };
}

export function PickOnMapClick({ onPick }: { onPick: (point: Coordinates) => void }) {
  const map = useMap();
  const pick = useEffectEvent(onPick);
  useEffect(() => {
    if (!map) return;
    const subscription = map.on("click", event => pick(wrappedCoordinates(event.lngLat)));
    return () => { subscription.unsubscribe(); };
  }, [map]);
  return null;
}

export function createMarkerElement(className: string, size: number, label?: string) {
  const element = document.createElement("div");
  element.className = className;
  element.style.width = element.style.height = `${size}px`;
  if (label) element.title = label;
  return element;
}

export function MapMarker({ point, element, onDragEnd }: {
  point: Coordinates;
  element: HTMLElement;
  onDragEnd?: (point: Coordinates) => void;
}) {
  const map = useMap();
  const marker = useRef<Marker>(null);
  const draggable = Boolean(onDragEnd);
  const position = useEffectEvent(() => cameraPosition(point));
  const dropped = useEffectEvent((point: Coordinates) => onDragEnd?.(point));
  useEffect(() => {
    if (!map) return;
    const instance = new Marker({ element, draggable, subpixelPositioning: true })
      .setLngLat(position()).addTo(map);
    marker.current = instance;
    const stopClick = (event: MouseEvent) => event.stopPropagation();
    element.addEventListener("click", stopClick);
    instance.on("dragend", () => {
      const next = wrappedCoordinates(instance.getLngLat());
      // A report form can decline the new pin in its confirmation dialog.
      instance.setLngLat(position());
      dropped(next);
    });
    return () => {
      element.removeEventListener("click", stopClick);
      instance.remove();
      marker.current = null;
    };
  }, [map, element, draggable]);
  const { latitude, longitude } = point;
  useEffect(() => {
    marker.current?.setLngLat(cameraPosition({ latitude, longitude }));
  }, [latitude, longitude]);
  return null;
}

function rotation(map: MapLibreMap, enabled: boolean) {
  if (enabled) {
    map.dragRotate.enable();
    map.touchPitch.enable();
    map.touchZoomRotate.enableRotation();
    map.keyboard.enableRotation();
  } else {
    map.dragRotate.disable();
    map.touchPitch.disable();
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
  }
}

export function MapSurface({ center, radiusMiles, camera, label, descriptionId, ref, children }: {
  center: Coordinates;
  radiusMiles?: number;
  camera?: MapCamera;
  label: string;
  descriptionId?: string;
  ref?: Ref<MapLibreMap | null>;
  children: ReactNode;
}) {
  const [initial] = useState(() => ({ center: cameraPosition(camera?.center ?? center),
    zoom: camera?.zoom ?? 13, pitch: camera?.pitch ?? 0, bearing: camera?.bearing ?? 0 }));
  const [perspective, setPerspective] = useState(initial.pitch !== 0 || initial.bearing !== 0);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [error, setError] = useState("");
  const mount = useCallback((container: HTMLDivElement | null) => {
    if (!container) return;
    let instance: MapLibreMap;
    try {
      // Resolve the installed module worker through the bundler rather than MapLibre's import.meta fallback.
      const worker = new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url);
      setWorkerUrl(new URL(worker.href, window.location.href).href);
      instance = new MapLibreMap({ ...initial, container, style: mapStyle, transformStyle: matteStyle,
        validateStyle: true, maxZoom: 19, maxPitch: 60, scrollZoom: false, trackResize: false,
        cooperativeGestures: matchMedia("(pointer: coarse)").matches });
    } catch {
      setError("Map rendering is unavailable.");
      return;
    }
    rotation(instance, initial.pitch !== 0 || initial.bearing !== 0);
    instance.addControl(new NavigationControl({ showCompass: false }), "top-left");
    const canvas = instance.getCanvas();
    const focus = () => instance.scrollZoom.enable();
    const blur = () => instance.scrollZoom.disable();
    canvas.addEventListener("focus", focus);
    canvas.addEventListener("blur", blur);
    instance.on("error", () => setError("Some map imagery could not load."));
    instance.on("load", () => setError(""));
    const resize = new ResizeObserver(() => {
      if (container.clientWidth && container.clientHeight) instance.resize();
    });
    resize.observe(container);
    setMap(instance);
    return () => {
      resize.disconnect();
      canvas.removeEventListener("focus", focus);
      canvas.removeEventListener("blur", blur);
      instance.remove();
      setMap(null);
    };
  }, [initial]);
  useImperativeHandle<MapLibreMap | null, MapLibreMap | null>(ref, () => map, [map]);
  const currentPerspective = useEffectEvent(() => perspective);
  const { latitude, longitude } = center;
  useEffect(() => {
    if (!map) return;
    if (camera) {
      map.jumpTo({ ...camera, center: cameraPosition(camera.center) });
      return;
    }
    const point = { latitude, longitude };
    if (radiusMiles !== undefined) {
      const enabled = currentPerspective();
      map.fitBounds(radiusBounds(point, radiusMiles), { padding: 24, maxZoom: 16, duration: 0,
        bearing: enabled ? map.getBearing() : 0, pitch: enabled ? map.getPitch() : 0 });
    } else map.setCenter(cameraPosition(point));
  }, [map, camera, latitude, longitude, radiusMiles]);
  useEffect(() => {
    if (!map) return;
    const visibility = perspective ? "visible" : "none";
    const update = () => {
      if (map.getLayer(buildingLayer) && map.getLayoutProperty(buildingLayer, "visibility") !== visibility) {
        map.setLayoutProperty(buildingLayer, "visibility", visibility);
      }
    };
    const subscription = map.on("styledata", update);
    update();
    return () => { subscription.unsubscribe(); };
  }, [map, perspective]);

  function togglePerspective() {
    if (!map) return;
    const enabled = !perspective;
    setPerspective(enabled);
    rotation(map, enabled);
    map.easeTo({ pitch: enabled ? 45 : 0, bearing: enabled ? map.getBearing() : 0,
      duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 350 });
  }

  return (
    <div className="map-surface" role="group" aria-label={label} aria-describedby={descriptionId}>
      <div ref={mount} className="map-canvas" />
      {map && radiusMiles !== undefined && <button type="button" className="map-perspective" aria-label="3D perspective"
        aria-pressed={perspective} onClick={togglePerspective}>{perspective ? "2D" : "3D"}</button>}
      {error && <p className="map-status" role="status">{error}</p>}
      <MapContext.Provider value={map}>{map && children}</MapContext.Provider>
    </div>
  );
}
