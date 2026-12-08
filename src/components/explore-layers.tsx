"use client";

import { divIcon, DomUtil, SVG, Util, type Map as LeafletMap, type Marker as LeafletMarker, type Point, type ZoomAnimEvent } from "leaflet";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Circle, Marker, useMap } from "react-leaflet";
import type { Coordinates } from "../lib/location";
import type { MapPin } from "../lib/map-activity";
import styles from "./explore-map.module.css";
import { PickOnMapClick, projectedOrigin, wrappedCoordinates } from "./map-surface";
import type { PinPreviewSelection } from "./pin-preview";

const searchIcon = divIcon({ className: styles.searchPin, iconSize: [22, 22], iconAnchor: [11, 11] });
const icons = {
  lost: divIcon({ className: `${styles.pin} ${styles.lost}`, iconSize: [36, 36], iconAnchor: [18, 18] }),
  spotted: divIcon({ className: `${styles.pin} ${styles.spotted}`, iconSize: [36, 36], iconAnchor: [18, 18] }),
};
const radiusStyle = { color: "var(--map-search)", weight: 2, fillOpacity: 0.08 };

class RadiusRenderer extends SVG {
  declare _map: LeafletMap;
  declare _container: SVGSVGElement;
  declare _rootGroup: SVGGElement;
  declare _update: () => void;
  declare _onZoomEnd: () => void;

  _onAnimZoom({ center, zoom }: ZoomAnimEvent) {
    const map = this._map;
    const scale = map.getZoomScale(zoom);
    if (scale === 1) return;
    const offset = map.getPixelOrigin().multiplyBy(scale).subtract(projectedOrigin(map, center, zoom));

    // Keep the SVG itself unscaled. Animate its geometry using Leaflet's
    // transition so the vector-effect can keep the stroke at screen size.
    this._container.style.overflow = "visible";
    this._rootGroup.classList.add("leaflet-zoom-animated");
    this._rootGroup.style.transform = `translate(${offset.x}px, ${offset.y}px) scale(${scale})`;
  }

  _onZoom() {
    // Wheel/pinch provides live map coordinates; a button zoom supplies the
    // final coordinates when its transition ends. Reproject in both cases.
    this._reset();
  }

  _reset() {
    this._rootGroup.style.transform = "";
    this._onZoomEnd(); // Project the path before updating the SVG viewBox.
    this._update();
  }

  _updateCircle(circle: {
    _point: Point; _radius: number; _radiusY: number; _empty(): boolean; getElement(): SVGElement | undefined;
  }) {
    // Leaflet's two-arc path, without rounding the projected radii.
    const { x, y } = circle._point;
    const rx = Math.max(circle._radius, 1);
    const ry = Math.max(circle._radiusY || rx, 1);
    const arc = `a${rx},${ry} 0 1,0`;
    circle.getElement()?.setAttribute("d", circle._empty() ? "M0 0"
      : `M${x - rx},${y} ${arc} ${rx * 2},0 ${arc} ${-rx * 2},0`);
  }
}

function useSubpixelMarker() {
  const map = useMap();
  const marker = useRef<LeafletMarker>(null);
  useEffect(() => {
    const layer = marker.current;
    if (!layer) return;
    const place = (zoom: number, origin: Point) => {
      const icon = layer.getElement();
      if (icon) DomUtil.setPosition(icon, map.project(layer.getLatLng(), zoom).subtract(origin));
    };
    const update = () => place(map.getZoom(), map.getPixelOrigin());
    const animate = ({ center, zoom }: ZoomAnimEvent) => place(zoom, projectedOrigin(map, center, zoom));
    // Run after Leaflet positions the icon, leaving its drag and stacking behavior intact.
    map.on("zoom viewreset", update).on("zoomanim", animate);
    layer.on("move", update);
    update();
    return () => {
      map.off("zoom viewreset", update).off("zoomanim", animate);
      layer.off("move", update);
    };
  }, [map]);
  return marker;
}

function readViewport(map: LeafletMap) {
  const bounds = map.getBounds();
  const west = bounds.getWest();
  const east = bounds.getEast();
  return new URLSearchParams({
    minLat: String(Math.max(-90, bounds.getSouth())),
    maxLat: String(Math.min(90, bounds.getNorth())),
    minLng: String(east - west >= 360 ? -180 : Util.wrapNum(west, [-180, 180])),
    maxLng: String(east - west >= 360 ? 180 : Util.wrapNum(east, [-180, 180], true)),
  }).toString();
}

function repeatLongitude(longitude: number, viewLongitude: number) {
  return longitude + 360 * Math.round((viewLongitude - longitude) / 360);
}

export function pinTitle(pin: MapPin) {
  return pin.type === "lost" ? `Lost pet: ${pin.name}` : `Spotting: ${pin.species}`;
}

const ActivityMarker = memo(function ActivityMarker({ pin, longitude, onPreview, onPreviewLeave }: {
  pin: MapPin;
  longitude: number;
  onPreview: (selection: PinPreviewSelection) => void;
  onPreviewLeave: () => void;
}) {
  const marker = useSubpixelMarker();
  const title = pinTitle(pin);
  useEffect(() => {
    const element = marker.current?.getElement();
    if (!element) return;
    const hover = (event: PointerEvent) => {
      if (event.pointerType !== "touch") onPreview({ pin, anchor: element, trigger: "hover" });
    };
    const focus = () => {
      if (element.matches(":focus-visible")) onPreview({ pin, anchor: element, trigger: "focus" });
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      onPreview({ pin, anchor: element, trigger: "keyboard" });
    };
    element.setAttribute("aria-label", title);
    element.addEventListener("pointerenter", hover);
    element.addEventListener("pointerleave", onPreviewLeave);
    element.addEventListener("focus", focus);
    element.addEventListener("blur", onPreviewLeave);
    element.addEventListener("keydown", keydown);
    return () => {
      element.removeEventListener("pointerenter", hover);
      element.removeEventListener("pointerleave", onPreviewLeave);
      element.removeEventListener("focus", focus);
      element.removeEventListener("blur", onPreviewLeave);
      element.removeEventListener("keydown", keydown);
    };
  }, [marker, onPreview, onPreviewLeave, pin, title]);
  return <Marker ref={marker} icon={icons[pin.type]} autoPanOnFocus={false}
    position={[pin.position[0], longitude]}
    eventHandlers={{ click() {
      const anchor = marker.current?.getElement();
      if (anchor) onPreview({ pin, anchor, trigger: "click" });
    } }} />;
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
  const marker = useSubpixelMarker();
  const [radiusRenderer] = useState(() => new RadiusRenderer());
  const [viewLongitude, setViewLongitude] = useState(center.longitude);
  const { latitude } = center;
  const longitude = repeatLongitude(center.longitude, viewLongitude);
  const circleCenter = useMemo<[number, number]>(() => [latitude, longitude], [latitude, longitude]);
  useEffect(() => {
    function update() {
      const size = map.getSize();
      if (!size.x || !size.y) return;
      setViewLongitude(map.getCenter().lng);
      onBounds(readViewport(map));
    }
    const resize = new ResizeObserver(() => {
      map.invalidateSize({ debounceMoveend: true });
      update();
    });
    resize.observe(map.getContainer());
    map.on("movestart", onMoveStart).on("moveend", update);
    update();
    return () => {
      resize.disconnect();
      map.off("movestart", onMoveStart).off("moveend", update);
    };
  }, [map, onBounds, onMoveStart]);
  return (
    <>
      <PickOnMapClick onPick={onPick} />
      <Circle center={circleCenter} radius={miles * 1609.344} renderer={radiusRenderer} interactive={false}
        className={styles.radius} pathOptions={radiusStyle} />
      <Marker ref={marker} position={[latitude, longitude]} icon={searchIcon} keyboard={false} draggable
        title="Search center" zIndexOffset={-1000} eventHandlers={{
          dragend() {
            const point = marker.current?.getLatLng();
            if (point) onPick(wrappedCoordinates(map, point));
          },
        }} />
      {pins.map(pin => <ActivityMarker key={`${pin.type}:${pin.id}`} pin={pin}
        longitude={repeatLongitude(pin.position[1], viewLongitude)} onPreview={onPreview}
        onPreviewLeave={onPreviewLeave} />)}
    </>
  );
}
