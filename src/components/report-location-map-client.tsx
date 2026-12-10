"use client";

import { useState } from "react";
import type { Coordinates } from "../lib/location";
import styles from "./explore-map.module.css";
import { createMarkerElement, MapMarker, MapSurface } from "./map-surface";

type ActivityType = "lost" | "spotted";

function ReportPin({ point, type }: { point: Coordinates; type: ActivityType }) {
  const [element] = useState(() => {
    const marker = createMarkerElement(`${styles.pin} ${styles[type]}`, 36);
    marker.style.pointerEvents = "none";
    return marker;
  });
  return <MapMarker point={point} element={element} />;
}

export function ReportLocationMapClient({ point, type }: { point: Coordinates; type: ActivityType }) {
  return (
    <MapSurface center={point} label={type === "lost" ? "Last seen location" : "Spotting location"}>
      <ReportPin point={point} type={type} />
    </MapSurface>
  );
}
