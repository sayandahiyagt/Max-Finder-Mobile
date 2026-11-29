"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { LocationDateFields } from "../../components/location-date-fields";
import { ReportPhotoFields } from "../../components/report-photo-fields";
import { contactMethods, readContactMethod } from "../../lib/lost-report-input";
import { speciesOptions, weightRanges } from "../../lib/pet-options";
import { lostReportPhotoView } from "../../lib/lost-report-photo-view";
import type { getOwnedLostReport } from "../../lib/lost-reports";
import { reportPhotoMaxBytes } from "../../lib/report-photo";
import { submitLostReport, updateLostReport } from "./actions";

type ReportDraft =
  | { kind: "create"; reportId: string }
  | { kind: "edit"; report: Extract<Awaited<ReturnType<typeof getOwnedLostReport>>, { status: "LOST" }> };

export function LostReportForm(props: ReportDraft) {
  const initial = props.kind === "edit" ? props.report : null;
  const [id] = useState(props.kind === "edit" ? props.report.id : props.reportId);
  const [state, action, pending] = useActionState(initial ? updateLostReport : submitLostReport, { kind: "idle" });
  const [values, setValues] = useState({
    petName: initial?.petName ?? "",
    species: initial?.species ?? "",
    breed: initial?.breed ?? "",
    weightRange: initial?.weightRange ?? "Unknown",
    description: initial?.description ?? "",
    contactMethod: initial?.contactMethod ?? "in_app",
    contactEmail: initial?.contactEmail ?? "",
    contactInstructions: initial?.contactInstructions ?? "",
  });
  const [photoError, setPhotoError] = useState("");
  const [fieldsReady, setFieldsReady] = useState(false);

  function edit(field: Exclude<keyof typeof values, "contactMethod">, value: string) {
    setValues(previous => ({ ...previous, [field]: value }));
  }

  if (state.kind === "saved") {
    return (
      <div className="stacked-form">
        <p role="status">{initial ? "Your report changes were saved." : "Your lost pet report was submitted."}</p>
        {initial ? <Link href="/account">Back to Account</Link> : <Link href="/">Back to Explore</Link>}
      </div>
    );
  }

  const photoFields = (
    <ReportPhotoFields
      saved={initial?.photoVersion ? lostReportPhotoView(initial) : undefined}
      pending={pending}
      onError={setPhotoError}
    />
  );

  return (
    <form className="stacked-form" action={action} onSubmit={event => {
      event.preventDefault();
      if (pending || !fieldsReady) return;
      const form = new FormData(event.currentTarget);
      const photo = form.get("photo");
      if (photo instanceof File) {
        // An empty file input becomes a named Blob during client action serialization.
        if (!photo.name && !photo.size) form.delete("photo");
        else if (photo.size > reportPhotoMaxBytes) {
          setPhotoError("Choose a photo up to 4 MB.");
          return;
        }
      }
      // React's automatic action reset also clears controlled selects on a failed submission.
      startTransition(() => action(form));
    }}>
      <input type="hidden" name="reportId" value={id} />
      {initial && <input type="hidden" name="photoVersion" value={initial.photoVersion} />}
      <h2>Pet details</h2>
      {initial?.photoVersion && photoFields}
      <label>
        Pet name
        <input name="petName" required maxLength={100} value={values.petName} onChange={e => edit("petName", e.target.value)} />
      </label>
      <div className="report-fields">
        <label>
          Species
          <select name="species" required value={values.species} onChange={e => edit("species", e.target.value)}>
            <option value="">Choose species</option>
            {speciesOptions.map(species => <option key={species}>{species}</option>)}
          </select>
        </label>
        <label>
          Estimated weight range
          <select name="weightRange" value={values.weightRange} onChange={e => edit("weightRange", e.target.value)}>
            {weightRanges.map(range => <option key={range}>{range}</option>)}
          </select>
        </label>
      </div>
      <label>
        Breed (optional)
        <input name="breed" maxLength={100} value={values.breed} onChange={e => edit("breed", e.target.value)} />
      </label>
      <label>
        Physical characteristics (public)
        <textarea name="description" required rows={3} maxLength={2000} value={values.description} onChange={e => edit("description", e.target.value)} />
      </label>
      {!initial?.photoVersion && photoFields}
      <h2>Last seen</h2>
      <LocationDateFields
        dateName="lastSeenAt"
        dateLabel="Last seen date and time"
        onReady={setFieldsReady}
        initialDateTime={initial?.lastSeenAt}
        initialLocation={initial ? {
          latitude: initial.latitude,
          longitude: initial.longitude,
          label: initial.locationLabel ?? "",
        } : undefined}
      />
      <h2>Contact</h2>
      <label>
        Contact method
        <select name="contactMethod" value={values.contactMethod} onChange={e => {
          const method = readContactMethod(e.target.value);
          if (method) {
            setValues(previous => ({ ...previous, contactMethod: method, contactEmail: "" }));
          }
        }}>
          {contactMethods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {values.contactMethod === "email" && (
        <label>
          Report email
          <input name="contactEmail" type="email" autoComplete="email" required maxLength={254} value={values.contactEmail} onChange={e => edit("contactEmail", e.target.value)} />
        </label>
      )}
      <label>
        Contact instructions (optional)
        <textarea name="contactInstructions" rows={3} maxLength={2000} value={values.contactInstructions} onChange={e => edit("contactInstructions", e.target.value)} />
      </label>
      {photoError ? <p className="form-error" role="alert">{photoError}</p> : state.kind === "error" && (
        <p className="form-error" role="alert">{state.message}</p>
      )}
      <div className="report-actions">
        <Link href={initial ? "/account" : "/"}>Cancel</Link>
        <button type="submit" disabled={pending || !fieldsReady}>
          {initial ? (pending ? "Saving…" : "Save changes") : (pending ? "Submitting…" : "Submit report")}
        </button>
      </div>
    </form>
  );
}
