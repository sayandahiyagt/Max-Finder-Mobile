"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Coordinates, Place } from "../lib/location";
import { AddressLookupBusy, AddressLookupNotConfigured, lookupPlaces } from "../lib/location-client";
import styles from "./location-picker.module.css";

type Feedback =
  | { kind: "idle" }
  | { kind: "status" | "error" | "pending"; text: string }
  | { kind: "results"; places: Place[] };

export function usePlaceLookup(initialLabel?: string, initiallySelected = initialLabel !== undefined) {
  const [field, setField] = useState({ text: initialLabel ?? "", selected: initiallySelected });
  const [confirmed, setConfirmed] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>({ kind: "idle" });
  const revision = useRef(0);
  const pending = useRef<AbortController | null>(null);
  const revise = useCallback(() => {
    pending.current?.abort();
    pending.current = null;
    return ++revision.current;
  }, []);
  const isCurrent = useCallback((version: number) => version === revision.current, []);
  useEffect(() => () => { revise(); }, [revise]);

  const replace = useCallback((text: string, selected: boolean) => {
    revise();
    setField({ text, selected });
    setConfirmed(false);
    setFeedback({ kind: "idle" });
  }, [revise]);

  async function lookup(input: { query: string } | Coordinates, apply: (places: Place[]) => void) {
    if (!confirmed || pending.current) return;
    const version = revise();
    const controller = new AbortController();
    pending.current = controller;
    const searching = "query" in input;
    setFeedback({ kind: "pending", text: searching ? "Searching for addresses…" : "Looking up the pin’s address…" });
    try {
      const places = await lookupPlaces(input, controller.signal);
      if (isCurrent(version)) apply(places);
    } catch (error) {
      if (isCurrent(version)) setFeedback({
        kind: "error",
        text: error instanceof AddressLookupBusy ? "Address lookup is busy. Try again shortly."
          : error instanceof AddressLookupNotConfigured ? "Address lookup isn’t set up. You can still use the map."
            : "Address lookup is unavailable. You can still use the map.",
      });
    } finally {
      if (isCurrent(version)) pending.current = null;
    }
  }

  function search() {
    const query = field.text.trim();
    if (field.selected || query.length < 2) return;
    void lookup({ query }, places => setFeedback(places.length
      ? { kind: "results", places }
      : { kind: "status", text: "No addresses found. Try adding a city or postal code." }));
  }

  function reverse(point: Coordinates, onLabel?: (label: string) => void) {
    if (!field.selected) return;
    void lookup(point, ([place]) => {
      if (place) {
        setField({ text: place.label, selected: true });
        onLabel?.(place.label);
      }
      setFeedback({ kind: "status", text: place ? "Pin address found." : "No address found. The pin is still selected." });
    });
  }

  function confirm(value: boolean) {
    revise();
    setConfirmed(value);
    setFeedback({ kind: "idle" });
  }

  return {
    field, confirmed, feedback, setFeedback, revise, isCurrent, replace, confirm, search, reverse,
  };
}

export function PublicPlaceSearch({ lookup, onChoose, onEdit, required, idleText, label = "Location address" }: {
  lookup: ReturnType<typeof usePlaceLookup>;
  onChoose: (place: Place) => void;
  onEdit?: () => void;
  required?: boolean;
  idleText: string;
  label?: string;
}) {
  const resultsId = useId();
  const address = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLUListElement>(null);
  const { field, confirmed, feedback } = lookup;

  function dismiss() {
    lookup.revise();
    lookup.setFeedback({ kind: "idle" });
    address.current?.focus();
  }

  return (
    <>
      <div className={styles.search}>
        <label>
          {label}
          <input ref={address} type="search" autoComplete="off" placeholder="Public landmark or street"
            aria-controls={feedback.kind === "results" ? resultsId : undefined}
            maxLength={255} value={field.text}
            onChange={event => {
              lookup.replace(event.target.value, false);
              onEdit?.();
            }}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                const first = results.current?.querySelector("button");
                if (first) first.focus();
                else lookup.search();
              } else if (event.key === "ArrowDown" && feedback.kind === "results") {
                event.preventDefault();
                results.current?.querySelector("button")?.focus();
              } else if (event.key === "Escape" && (feedback.kind === "results" || feedback.kind === "pending")) {
                event.preventDefault();
                dismiss();
              }
            }} />
        </label>
        <button type="button" disabled={field.selected || !confirmed || field.text.trim().length < 2}
          onClick={lookup.search}>Search address</button>
        <label className={styles.publicLocation}>
          <input type="checkbox" name="publicLocation" required={required} checked={confirmed}
            onChange={event => lookup.confirm(event.target.checked)} />
          {field.selected ? "The selected pin is at a public place." : "I’m searching for a public place."}
        </label>
        {feedback.kind === "results" && (
          <ul ref={results} id={resultsId} className={styles.results} aria-label="Matching addresses">
            {feedback.places.map((place, index) => (
              <li key={`${place.latitude},${place.longitude},${index}`}>
                <button type="button" onKeyDown={event => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    dismiss();
                  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    const next = index + (event.key === "ArrowDown" ? 1 : -1);
                    if (next < 0) address.current?.focus();
                    else results.current?.querySelectorAll("button")[next]?.focus();
                  }
                }} onClick={() => {
                  onChoose(place);
                  address.current?.focus();
                }}>{place.label}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className={feedback.kind === "error" ? styles.error : undefined} role="status">
        {feedback.kind === "idle" ? idleText : feedback.kind === "results" ? "Choose a matching address." : feedback.text}
      </p>
    </>
  );
}

export function PublicPlaceNotice() {
  return <p className={styles.privacy}>
    Address lookup sends your search or confirmed pin to <a href="https://operations.osmfoundation.org/policies/nominatim/">OpenStreetMap Nominatim</a>.
    {" "}Use public places only. Don’t enter a home address or personal information.
  </p>;
}
