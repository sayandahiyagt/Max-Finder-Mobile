"use client";

import { useCallback, useEffect, useId, useImperativeHandle, useRef, useState, type Ref, type RefObject } from "react";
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

  const replace = useCallback((text: string, selected: boolean, publicLocation = false) => {
    revise();
    setField({ text, selected });
    setConfirmed(publicLocation);
    setFeedback({ kind: "idle" });
  }, [revise]);

  async function lookup(input: { query: string } | Coordinates, publicLocation: boolean, apply: (places: Place[]) => void) {
    if (!publicLocation || pending.current) return;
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

  function search(publicLocation = confirmed) {
    const query = field.text.trim();
    if (field.selected || query.length < 2) return;
    void lookup({ query }, publicLocation, places => setFeedback(places.length
      ? { kind: "results", places }
      : { kind: "status", text: "No addresses found. Try adding a city or postal code." }));
  }

  function reverse({ latitude, longitude }: Coordinates, onLabel?: (label: string) => void, publicLocation = confirmed) {
    void lookup({ latitude, longitude }, publicLocation, ([place]) => {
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

export type PublicPlaceSearchLayout = "spotting" | "lost-report" | "edit-lost-report" | "explore";

const layoutClass = {
  "lost-report": styles.lostReportSearch,
  "edit-lost-report": styles.inlineSearch,
  spotting: styles.spottingSearch,
  explore: styles.exploreSearch,
};

export function PublicPlaceSearch({ lookup, onChoose, onEdit, consent, idleText, label = "Location address" }: {
  lookup: ReturnType<typeof usePlaceLookup>;
  onChoose: (place: Place) => void;
  onEdit?: () => void;
  consent?: {
    layout: PublicPlaceSearchLayout;
    address?: RefObject<HTMLInputElement | null>;
    onFind: () => void;
    onLocate: () => void;
  };
  idleText: string;
  label?: string;
}) {
  const resultsId = useId();
  const defaultAddress = useRef<HTMLInputElement>(null);
  const address = consent?.address ?? defaultAddress;
  const results = useRef<HTMLUListElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const { field, confirmed, feedback } = lookup;
  const layout = consent?.layout;
  const requiresSelection = Boolean(layout && layout !== "explore");
  const usesDialog = Boolean(consent && layout !== "explore");
  const canSearch = !field.selected && field.text.trim().length >= 2 && (Boolean(consent) || confirmed);
  const deviceOption = consent && (
    <>
      <span className={styles.searchSeparator}>or</span>
      <button className={styles.useLocation} type="button" aria-haspopup={usesDialog ? "dialog" : undefined}
        onClick={consent.onLocate}>Use current location</button>
    </>
  );

  useEffect(() => {
    if (requiresSelection) {
      const message = !field.selected ? "Choose a matching address or place a pin on the map."
        : feedback.kind === "pending" ? "Wait for the pin’s address lookup to finish." : "";
      address.current?.setCustomValidity(message);
    }
  }, [address, feedback.kind, field.selected, requiresSelection]);

  function search() {
    if (!canSearch) return;
    if (consent) consent.onFind();
    else lookup.search();
  }

  function dismiss() {
    lookup.revise();
    lookup.setFeedback({ kind: "idle" });
    address.current?.focus();
  }

  return (
    <>
      <div className={layout ? `${styles.search} ${layoutClass[layout]}` : styles.search}>
        <label>
          {label}
          <input ref={address} type="search" autoComplete="off"
            placeholder={consent ? (field.selected ? "Pin selected" : "Public address") : "Public landmark or street"}
            aria-required={requiresSelection || undefined}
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
                else if (layout === "explore") searchButton.current?.focus();
                else search();
              } else if (event.key === "ArrowDown" && feedback.kind === "results") {
                event.preventDefault();
                results.current?.querySelector("button")?.focus();
              } else if (event.key === "Escape" && (feedback.kind === "results" || feedback.kind === "pending")) {
                event.preventDefault();
                dismiss();
              }
            }} />
        </label>
        {layout === "lost-report" && deviceOption}
        <button ref={searchButton} className={consent ? styles.findAddress : undefined} type="button" disabled={!canSearch}
          aria-haspopup={usesDialog ? "dialog" : undefined} onClick={search}>
          {layout === "explore" ? "Confirm public address & search" : consent ? "Find Address" : "Search address"}
        </button>
        {layout !== "lost-report" && deviceOption}
        {!consent && (
          <label className={styles.publicLocation}>
            <input type="checkbox" name="publicLocation" checked={confirmed}
              onChange={event => lookup.confirm(event.target.checked)} />
            {field.selected ? "The selected pin is at a public place." : "I’m searching for a public place."}
          </label>
        )}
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

export function PublicPlaceNotice({ id }: { id?: string }) {
  return <p id={id} className={styles.privacy}>
    Use public places only. Don’t enter a home address or personal information.
  </p>;
}

export type PublicAddressDialogHandle = { open: (onConfirm: () => void, onDecline?: () => void) => void };

export function PublicAddressDialog({ ref, onChangeAddress }: {
  ref: Ref<PublicAddressDialogHandle>;
  onChangeAddress: () => void;
}) {
  const noticeId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const consentAction = useRef<{ confirm: () => void; decline?: () => void } | null>(null);

  useImperativeHandle(ref, () => ({
    open(onConfirm, onDecline) {
      const element = dialog.current;
      if (!element || element.open) return;
      consentAction.current = { confirm: onConfirm, decline: onDecline };
      element.showModal();
    },
  }), []);

  function close() {
    consentAction.current = null;
    dialog.current?.close();
  }

  return (
    <dialog ref={dialog} className="stacked-form public-location-dialog"
      aria-label="Confirm public address" aria-describedby={noticeId}
      onCancel={() => { consentAction.current = null; }}>
      <PublicPlaceNotice id={noticeId} />
      <button type="button" onClick={() => {
        const onConfirm = consentAction.current?.confirm;
        close();
        onConfirm?.();
      }}>I confirm I am using a public address</button>
      <button type="button" onClick={() => {
        const onDecline = consentAction.current?.decline ?? onChangeAddress;
        close();
        onDecline();
      }}>I need to change the address</button>
    </dialog>
  );
}
