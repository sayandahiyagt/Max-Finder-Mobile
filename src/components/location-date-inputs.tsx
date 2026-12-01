"use client";

import { useEffect, type ReactNode, type Ref } from "react";
import type { Place } from "../lib/location";
import { LocalDateTimeField } from "./local-date-time-field";
import { LocationPicker, type LocationPickerHandle } from "./location-picker";
import type { PublicPlaceSearchLayout } from "./public-place-search";

export function LocationDateInputs({ dateName, dateLabel, initialDateTime, initialLocation, locationLayout, locationRef, onReady, visible, children }: {
  dateName: string;
  dateLabel: string;
  initialDateTime?: string;
  initialLocation?: Place;
  locationLayout?: Exclude<PublicPlaceSearchLayout, "explore">;
  locationRef?: Ref<LocationPickerHandle>;
  onReady: (ready: boolean) => void;
  visible?: boolean;
  children?: ReactNode;
}) {
  useEffect(() => { onReady(true); }, [onReady]);
  return (
    <>
      <LocalDateTimeField name={dateName} label={dateLabel} initialDateTime={initialDateTime} />
      {children}
      <LocationPicker initialLocation={initialLocation} layout={locationLayout} selectionRef={locationRef} visible={visible} />
    </>
  );
}
