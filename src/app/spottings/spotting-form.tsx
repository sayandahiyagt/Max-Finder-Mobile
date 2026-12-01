"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { LocationDateFields } from "../../components/location-date-fields";
import type { LocationPickerHandle } from "../../components/location-picker";
import { ReportPhotoFields } from "../../components/report-photo-fields";
import { speciesOptions, weightRanges } from "../../lib/pet-options";
import { submitSpotting } from "./actions";

export function SpottingForm({ spottingId }: { spottingId: string }) {
  const [id] = useState(spottingId);
  const [state, action, pending] = useActionState(submitSpotting, { message: "" });
  const [ready, setReady] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const location = useRef<LocationPickerHandle>(null);

  return (
    <form className="stacked-form new-report-form" action={action} onSubmit={event => {
      event.preventDefault();
      if (pending || !ready || photoError) return;
      const form = new FormData(event.currentTarget);
      // Dispatch manually to keep the form inputs, including the file, after a rejection.
      const publish = () => startTransition(() => action(form));
      if (form.get("publicLocation") !== "on") {
        location.current?.confirmPublicPin(() => {
          form.set("publicLocation", "on");
          publish();
        });
      } else {
        publish();
      }
    }}>
      <input type="hidden" name="spottingId" value={id} />
      <label>
        Species*
        <select name="species" required defaultValue="">
          <option value="">Choose species</option>
          {speciesOptions.map(species => <option key={species}>{species}</option>)}
        </select>
      </label>
      <LocationDateFields dateName="spottedAt" dateLabel="Date and Time spotted" locationLayout="spotting" locationRef={location} onReady={setReady}>
        <ReportPhotoFields variant="spotting" pending={pending} onError={setPhotoError} />
      </LocationDateFields>
      <h2>Additional details</h2>
      <label>
        Breed (optional)
        <input name="breed" maxLength={100} />
      </label>
      <label>
        Estimated weight (optional)
        <select name="weightRange" defaultValue="">
          <option value="">Not specified</option>
          {weightRanges.map(range => <option key={range}>{range}</option>)}
        </select>
      </label>
      <label>
        Description (optional)
        <textarea name="description" rows={3} maxLength={2000} />
      </label>
      {photoError ? <p className="form-error" role="alert">{photoError}</p> : state.message && (
        <p className="form-error" role="alert">{state.message}</p>
      )}
      <div className="report-actions">
        <Link className="report-back" href="/">Return Home</Link>
        <button type="submit" disabled={pending || !ready}>
          {pending ? "Publishing…" : "Submit Report"}
        </button>
      </div>
    </form>
  );
}
