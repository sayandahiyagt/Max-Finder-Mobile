"use client";

import { divIcon } from "leaflet";
import { Marker } from "react-leaflet";
import type { Coordinates } from "../lib/location";
import styles from "./explore-map.module.css";
import { MapSurface } from "./map-surface";

const pin = (color: string) => divIcon({
  className: `${styles.pin} ${color}`, iconSize: [36, 36], iconAnchor: [18, 18],
});
const icons = { lost: pin(styles.lost), spotted: pin(styles.spotted) };

export function ReportLocationMapClient({ point, type }: { point: Coordinates; type: keyof typeof icons }) {
  return (
    <MapSurface center={point} label={type === "lost" ? "Last seen location" : "Spotting location"}>
      <Marker position={[point.latitude, point.longitude]} icon={icons[type]} keyboard={false} interactive={false} />
    </MapSurface>
  );
}
