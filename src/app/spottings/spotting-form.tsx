"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { LocationDateFields } from "../../components/location-date-fields";
import { ReportPhotoFields } from "../../components/report-photo-fields";
import { speciesOptions, weightRanges } from "../../lib/pet-options";
import { submitSpotting } from "./actions";

export function SpottingForm({ spottingId }: { spottingId: string }) {
  const [id] = useState(spottingId);
  const [state, action, pending] = useActionState(submitSpotting, { attempt: 0, message: "" });
  const [ready, setReady] = useState(false);
  const [photoError, setPhotoError] = useState("");

  return (
    <form className="stacked-form" action={action} onSubmit={event => {
      event.preventDefault();
      if (pending || !ready || photoError) return;
      const form = new FormData(event.currentTarget);
      // Keep the observation fields on failure; only the photo field is reset.
      startTransition(() => action(form));
    }}>
      <input type="hidden" name="spottingId" value={id} />
      <h2>Observation</h2>
      <label>
        Species
        <select name="species" required defaultValue="">
          <option value="">Choose species</option>
          {speciesOptions.map(species => <option key={species}>{species}</option>)}
        </select>
      </label>
      <ReportPhotoFields key={state.attempt} required pending={pending} onError={setPhotoError} />
      <p>Spottings are public. Publishing verifies the selected public location through OpenStreetMap Nominatim.</p>
      <LocationDateFields dateName="spottedAt" dateLabel="Date and time spotted" requirePublicLocation onReady={setReady} />
      <h2>Additional details</h2>
      <div className="report-fields">
        <label>
          Breed (optional)
          <input name="breed" maxLength={100} />
        </label>
        <label>
          Estimated weight range (optional)
          <select name="weightRange" defaultValue="">
            <option value="">Not specified</option>
            {weightRanges.map(range => <option key={range}>{range}</option>)}
          </select>
        </label>
      </div>
      <label>
        Description (optional)
        <textarea name="description" rows={3} maxLength={2000} />
      </label>
      <label>
        Distinguishing characteristics (optional)
        <textarea name="distinguishingCharacteristics" rows={3} maxLength={2000} />
      </label>
      {photoError ? <p className="form-error" role="alert">{photoError}</p> : state.message && (
        <p className="form-error" role="alert">{state.message} Select the photo again to resubmit.</p>
      )}
      <div className="report-actions">
        <Link href="/">Cancel</Link>
        <button type="submit" disabled={pending || !ready}>
          {pending ? "Publishing…" : "Report spotting"}
        </button>
      </div>
    </form>
  );
}
