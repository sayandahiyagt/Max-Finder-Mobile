"use client";

import type { LatLng, Map as LeafletMap } from "leaflet";
import { useEffect, type ReactNode, type Ref } from "react";
import { MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { earthRadiusMiles, type Coordinates } from "../lib/location";
import type { MapCamera } from "../lib/map-navigation";
import { installContinuousWheelZoom } from "./map-wheel-zoom";

export function wrappedCoordinates(map: LeafletMap, point: LatLng): Coordinates {
  const { lat, lng } = map.wrapLatLng(point);
  return { latitude: lat, longitude: lng };
}

export function PickOnMapClick({ onPick }: { onPick: (point: Coordinates) => void }) {
  const map = useMapEvents({
    click(event) { onPick(wrappedCoordinates(map, event.latlng)); },
  });
  return null;
}

export function projectedOrigin(map: LeafletMap, center: LatLng, zoom?: number) {
  return map.project(center, zoom).subtract(map.containerPointToLayerPoint(map.getSize().divideBy(2)));
}

function keepSubpixelOrigin(map: LeafletMap) {
  if (!("_getNewPixelOrigin" in map) || typeof map._getNewPixelOrigin !== "function") return;
  // Leaflet 1.9 rounds its view origin, which moves even unrounded overlays
  // by a pixel during fractional zoom. Keep the Explore camera at subpixel precision.
  const original = map._getNewPixelOrigin;
  map._getNewPixelOrigin = (center: LatLng, zoom?: number) => projectedOrigin(map, center, zoom);
  return () => { map._getNewPixelOrigin = original; };
}

function MapView({ center, radiusMiles, camera }: { center: Coordinates; radiusMiles?: number; camera?: MapCamera }) {
  const map = useMap();
  const explore = radiusMiles !== undefined;
  useEffect(() => explore ? keepSubpixelOrigin(map) : undefined, [explore, map]);
  useEffect(() => {
    if (camera) {
      map.setView([camera.center.latitude, camera.center.longitude], camera.zoom, { animate: false });
      return;
    }
    if (!radiusMiles) {
      map.setView([center.latitude, center.longitude], map.getZoom(), { animate: false });
      return;
    }
    const arc = radiusMiles / earthRadiusMiles;
    const lat = arc * 180 / Math.PI;
    const lng = Math.asin(Math.min(1, Math.sin(arc) / Math.cos(center.latitude * Math.PI / 180))) * 180 / Math.PI;
    map.fitBounds([
      [Math.max(-90, center.latitude - lat), center.longitude - lng],
      [Math.min(90, center.latitude + lat), center.longitude + lng],
    ], { padding: [24, 24], maxZoom: 17, animate: false });
  }, [camera, center, map, radiusMiles]);
  useEffect(() => installContinuousWheelZoom(map), [map]);
  return null;
}

// Load this and any Leaflet overlays behind the same client-only import.
export function MapSurface({ center, radiusMiles, camera, label, descriptionId, ref, children }: {
  center: Coordinates;
  radiusMiles?: number;
  camera?: MapCamera;
  label: string;
  descriptionId?: string;
  ref?: Ref<LeafletMap>;
  children: ReactNode;
}) {
  const initial = camera?.center ?? center;
  return (
    <div className="map-surface" role="group" aria-label={label} aria-describedby={descriptionId}>
      <MapContainer ref={ref} center={[initial.latitude, initial.longitude]} zoom={camera?.zoom ?? 14}
        scrollWheelZoom={false} zoomSnap={0}>
        <TileLayer
          attribution={'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapView center={center} radiusMiles={radiusMiles} camera={camera} />
        {children}
      </MapContainer>
    </div>
  );
}
