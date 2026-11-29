import { DomEvent, type LatLng, type Map, type Point } from "leaflet";

const wheelSensitivity = 45;

type ContinuousZoomMap = Map & {
  _animatingZoom?: boolean;
  _stop(): void;
  _moveStart(zoomChanged: boolean): void;
  _move(center: LatLng, zoom: number, data: { pinch: true }): void;
  _moveEnd(zoomChanged: boolean): void;
};

function canMoveContinuously(map: Map): map is ContinuousZoomMap {
  return "_stop" in map && typeof map._stop === "function"
    && "_moveStart" in map && typeof map._moveStart === "function"
    && "_move" in map && typeof map._move === "function"
    && "_moveEnd" in map && typeof map._moveEnd === "function";
}

export function installContinuousWheelZoom(leafletMap: Map) {
  if (!canMoveContinuously(leafletMap)) return;

  const map = leafletMap;
  const container = map.getContainer();
  let focused = document.activeElement === container;
  let frame = 0;
  let settle: ReturnType<typeof setTimeout> | undefined;
  let pending: { delta: number; cursor: Point } | undefined;
  let anchor: { cursor: Point; location: LatLng } | undefined;
  let moving = false;

  function finish() {
    cancelAnimationFrame(frame);
    clearTimeout(settle);
    frame = 0;
    pending = undefined;
    anchor = undefined;
    if (moving) {
      moving = false;
      map.fire("zoom");
      map._moveEnd(true);
    }
  }

  function applyWheel() {
    frame = 0;
    if (!pending) return;
    // Only button, keyboard, and touch zoom can already be animating.
    if (map._animatingZoom) {
      frame = requestAnimationFrame(applyWheel);
      return;
    }
    const { delta, cursor } = pending;
    pending = undefined;
    const zoom = map.getZoom();
    // Match Leaflet's wheel response curve at the shared map sensitivity.
    const change = Math.sign(delta) * 4 * Math.log2(2 / (1 + Math.exp(-Math.abs(delta) / (4 * wheelSensitivity))));
    const next = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), zoom + change));
    if (next !== zoom) {
      if (!moving) {
        map._stop();
        map._moveStart(true);
        moving = true;
      }
      // Reusing the geographic point under the cursor avoids compounding
      // Leaflet's pixel rounding on each frame, especially after panning.
      if (!anchor?.cursor.equals(cursor)) {
        anchor = { cursor, location: map.containerPointToLatLng(cursor) };
      }
      const offset = cursor.subtract(map.getSize().divideBy(2));
      const center = map.unproject(map.project(anchor.location, next).subtract(offset), next);
      // Use Leaflet 1.9's pinch path to scale existing tiles instead of resetting the layer.
      map._move(center, next, { pinch: true });
    }
    if (moving) settle = setTimeout(finish, 120);
  }

  function wheel(event: WheelEvent) {
    if (!focused || event.defaultPrevented) return;
    const delta = DomEvent.getWheelDelta(event);
    if (!delta || !Number.isFinite(delta)) return;
    event.preventDefault();
    event.stopPropagation();
    clearTimeout(settle);
    pending = { delta: (pending?.delta ?? 0) + delta, cursor: map.mouseEventToContainerPoint(event) };
    if (!frame) frame = requestAnimationFrame(applyWheel);
  }

  function focus() { focused = true; }
  function blur() { focused = false; finish(); }

  container.addEventListener("focus", focus);
  container.addEventListener("blur", blur);
  container.addEventListener("wheel", wheel, { passive: false });
  container.addEventListener("pointerdown", finish);
  container.addEventListener("keydown", finish);
  map.on("viewprereset unload", finish);
  return () => {
    container.removeEventListener("focus", focus);
    container.removeEventListener("blur", blur);
    container.removeEventListener("wheel", wheel);
    container.removeEventListener("pointerdown", finish);
    container.removeEventListener("keydown", finish);
    map.off("viewprereset unload", finish);
    finish();
  };
}
