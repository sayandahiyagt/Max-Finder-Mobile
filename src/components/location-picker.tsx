"use client";

import { divIcon, type Map as LeafletMap, type Marker as LeafletMarker } from "leaflet";
import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Marker, useMap } from "react-leaflet";
import { newYork, type Coordinates, type Place } from "../lib/location";
import { deviceLocationErrors, getDeviceCoordinates } from "../lib/location-client";
import styles from "./location-picker.module.css";
import { MapSurface, PickOnMapClick, wrappedCoordinates } from "./map-surface";
import { PublicAddressDialog, PublicPlaceNotice, PublicPlaceSearch, usePlaceLookup, type PublicAddressDialogHandle, type PublicPlaceSearchLayout } from "./public-place-search";

const pin = divIcon({ className: styles.pin, iconSize: [24, 24], iconAnchor: [12, 12] });

function MapPin({ place, onPick }: { place: Place; onPick: (point: Coordinates) => void }) {
  const map = useMap();
  const marker = useRef<LeafletMarker>(null);
  return (
    <Marker
      ref={marker}
      position={[place.latitude, place.longitude]}
      icon={pin}
      title="Selected location"
      keyboard={false}
      draggable
      eventHandlers={{
        dragend() {
          const next = marker.current?.getLatLng();
          if (next) onPick(wrappedCoordinates(map, next));
        },
      }}
    />
  );
}

export type LocationPickerHandle = {
  confirmPublicPin: (onConfirm: () => void) => void;
};

export function LocationPicker({ initialLocation, layout, selectionRef, visible = true }: {
  initialLocation?: Place;
  layout?: Exclude<PublicPlaceSearchLayout, "explore">;
  selectionRef?: Ref<LocationPickerHandle>;
  visible?: boolean;
}) {
  const hintId = useId();
  const map = useRef<LeafletMap>(null);
  const address = useRef<HTMLInputElement>(null);
  const consentDialog = useRef<PublicAddressDialogHandle>(null);
  const [start] = useState(initialLocation);
  const [center, setCenter] = useState<Coordinates>(start ?? newYork);
  const [selected, setSelected] = useState<Place | null>(start ?? null);
  const lookup = usePlaceLookup(start?.label);
  const { revise, isCurrent, setFeedback } = lookup;

  useEffect(() => {
    if (visible) map.current?.invalidateSize({ debounceMoveend: true });
  }, [visible]);

  useEffect(() => {
    if (start) return;
    const version = revise();
    // Getting permission only moves the view. It never chooses a report location.
    void getDeviceCoordinates({ timeout: 8_000, maximumAge: 60_000 }).then(result => {
      if (!isCurrent(version)) return;
      if ("point" in result) setCenter(result.point);
      else setFeedback({ kind: "status", text: "Device location unavailable. The map starts in New York City." });
    });
  }, [isCurrent, revise, setFeedback, start]);

  function choose(place: Place, publicLocation = false) {
    setSelected(place);
    lookup.replace(place.label, true, publicLocation);
  }

  function placePin(point: Coordinates) {
    const place = { ...point, label: "" };
    if (!layout) {
      choose(place);
      return;
    }
    confirmPublicPin(() => {
      choose(place, true);
      reversePin(place, true);
    });
  }

  function confirmPublicPin(onConfirm: () => void) {
    return consentDialog.current?.open(() => {
      lookup.confirm(true);
      onConfirm();
    });
  }

  useImperativeHandle(selectionRef, () => ({ confirmPublicPin }));

  function reversePin(place: Place, publicLocation = lookup.confirmed) {
    lookup.reverse(place, label => setSelected({ ...place, label }), publicLocation);
  }

  async function selectDeviceLocation() {
    const version = revise();
    setFeedback({ kind: "status", text: "Getting device location…" });
    const result = await getDeviceCoordinates();
    if (!isCurrent(version)) return;
    if ("error" in result) {
      setFeedback({ kind: "error", text: deviceLocationErrors[result.error] });
      return;
    }
    setCenter(result.point);
    const place = { ...result.point, label: "" };
    choose(place, Boolean(layout));
    if (layout) reversePin(place, true);
  }

  return (
    <fieldset className={styles.location} aria-label={layout ? "Location" : undefined}>
      {!layout && (
        <>
          <legend>Location</legend>
          <p id={hintId}>Search for an address, click the map, or drag the pin. Use +/− or pinch to zoom. With the map focused, scroll to zoom or use the arrow keys to pan.</p>
          <PublicPlaceNotice />
        </>
      )}
      <PublicPlaceSearch lookup={lookup} label={layout === "spotting" ? "Location*" : layout ? "Location address*" : undefined}
        consent={layout ? {
          layout,
          address,
          onFind: () => consentDialog.current?.open(() => {
            lookup.confirm(true);
            lookup.search(true);
          }),
          onLocate: () => consentDialog.current?.open(() => void selectDeviceLocation()),
        } : undefined}
        idleText={selected ? "Pin placed." : "No location selected."} onEdit={() => setSelected(null)}
        onChoose={place => {
          choose(place, Boolean(layout) && lookup.confirmed);
          setCenter(place);
        }} />
      {!layout && <button type="button" onClick={() => void selectDeviceLocation()}>Use current location</button>}
      <MapSurface ref={map} center={center} label="Location map" descriptionId={layout ? undefined : hintId}>
        <PickOnMapClick onPick={placePin} />
        {selected && <MapPin place={selected} onPick={placePin} />}
      </MapSurface>
      {!layout && <button type="button" onClick={() => {
        const view = map.current;
        if (view) placePin(wrappedCoordinates(view, view.getCenter()));
      }}>Place pin at map center</button>}
      {!layout && selected && <button type="button" disabled={!lookup.confirmed}
        onClick={() => reversePin(selected)}>Look up pin address</button>}
      <p className={styles.privacy}>Map tiles load from OpenStreetMap.</p>
      <input type="hidden" name="locationLabel" value={selected?.label ?? ""} />
      <input type="hidden" name="latitude" value={selected?.latitude ?? ""} />
      <input type="hidden" name="longitude" value={selected?.longitude ?? ""} />
      {layout === "spotting" && selected && lookup.confirmed && <input type="hidden" name="publicLocation" value="on" />}
      {layout && (
        <PublicAddressDialog ref={consentDialog} onChangeAddress={() => {
          lookup.replace("", false);
          setSelected(null);
          address.current?.focus();
        }} />
      )}
    </fieldset>
  );
}
