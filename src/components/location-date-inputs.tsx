"use client";

import { useEffect } from "react";
import type { Place } from "../lib/location";
import { LocalDateTimeField } from "./local-date-time-field";
import { LocationPicker } from "./location-picker";

export function LocationDateInputs({ dateName, dateLabel, initialDateTime, initialLocation, requirePublicLocation, onReady }: {
  dateName: string;
  dateLabel: string;
  initialDateTime?: string;
  initialLocation?: Place;
  requirePublicLocation?: boolean;
  onReady: (ready: boolean) => void;
}) {
  useEffect(() => { onReady(true); }, [onReady]);
  return (
    <>
      <LocalDateTimeField name={dateName} label={dateLabel} initialDateTime={initialDateTime} />
      <LocationPicker initialLocation={initialLocation} requirePublicLocation={requirePublicLocation} />
    </>
  );
}
