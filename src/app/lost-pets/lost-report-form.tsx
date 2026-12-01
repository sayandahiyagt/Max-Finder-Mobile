"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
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

const optionalWeightRanges = weightRanges.filter(range => range !== "Unknown");
const reportSteps = ["Pet Details", "Last Seen", "Contact"];
type ReportField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function LostReportForm(props: ReportDraft) {
  const initial = props.kind === "edit" ? props.report : null;
  const [id] = useState(props.kind === "edit" ? props.report.id : props.reportId);
  const [state, action, pending] = useActionState(initial ? updateLostReport : submitLostReport, { kind: "idle" });
  const [values, setValues] = useState({
    petName: initial?.petName ?? "",
    species: initial?.species ?? "",
    breed: initial?.breed ?? "",
    weightRange: initial?.weightRange === "Unknown" ? "" : initial?.weightRange ?? "",
    description: initial?.description ?? "",
    contactMethod: initial?.contactMethod ?? "in_app",
    contactEmail: initial?.contactEmail ?? "",
    contactInstructions: initial?.contactInstructions ?? "",
  });
  const [photoError, setPhotoError] = useState("");
  const [fieldsReady, setFieldsReady] = useState(false);
  const [step, setStep] = useState(0);
  const [visitedLastSeen, setVisitedLastSeen] = useState(false);
  const stepsId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const stepFocus = useRef<ReportField | "heading" | null>(null);
  const finalStep = step === reportSteps.length - 1;
  const waitingForLocation = (Boolean(initial) || step > 0) && !fieldsReady;

  useEffect(() => {
    const target = stepFocus.current;
    stepFocus.current = null;
    if (target === "heading") {
      formRef.current?.querySelector<HTMLHeadingElement>(`[data-report-step="${step}"] h2`)?.focus();
    } else {
      target?.reportValidity();
    }
  }, [step]);

  function showStep(next: number, target: ReportField | "heading" = "heading") {
    if (next === 1) setVisitedLastSeen(true);
    stepFocus.current = target;
    setStep(next);
  }

  function edit(field: Exclude<keyof typeof values, "contactMethod">, value: string) {
    setValues(previous => ({ ...previous, [field]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || waitingForLocation) return;
    const reportForm = event.currentTarget;
    if (!initial) {
      // Hidden steps stay mounted so their controls are included in the final FormData.
      const scope = finalStep ? reportForm : reportForm.querySelector(`[data-report-step="${step}"]`);
      const invalid = scope?.querySelector<ReportField>("input:invalid, select:invalid, textarea:invalid");
      if (invalid) {
        const invalidStep = Number(invalid.closest<HTMLElement>("[data-report-step]")?.dataset.reportStep);
        if (Number.isInteger(invalidStep) && invalidStep !== step) showStep(invalidStep, invalid);
        else invalid.reportValidity();
        return;
      }
      if (!finalStep) {
        showStep(step + 1);
        return;
      }
    }
    const form = new FormData(reportForm);
    const photo = form.get("photo");
    if (photo instanceof File) {
      // An empty file input becomes a named Blob during client action serialization.
      if (!photo.name && !photo.size) form.delete("photo");
      else if (photo.size > reportPhotoMaxBytes) {
        setPhotoError("Choose a photo up to 4 MB.");
        if (!initial) showStep(0);
        return;
      }
    }
    // React's automatic action reset also clears controlled selects on a failed submission.
    startTransition(() => action(form));
  }

  if (state.kind === "saved") {
    return (
      <div className="stacked-form">
        <p role="status">Your report changes were saved.</p>
        <Link href="/account">Back to Account</Link>
      </div>
    );
  }

  const petDetails = (
    <>
      <label>
        Pet name*
        <input name="petName" required maxLength={100} value={values.petName} onChange={e => edit("petName", e.target.value)} />
      </label>
      <label>
        Species*
        <select name="species" required value={values.species} onChange={e => edit("species", e.target.value)}>
          <option value="">Choose species</option>
          {speciesOptions.map(species => <option key={species}>{species}</option>)}
        </select>
      </label>
      <ReportPhotoFields
        saved={initial?.photoVersion ? lostReportPhotoView(initial) : undefined}
        variant="lost-report"
        pending={pending}
        onError={setPhotoError}
      />
      <label>
        Breed (optional)
        <input name="breed" maxLength={100} value={values.breed} onChange={e => edit("breed", e.target.value)} />
      </label>
      <label>
        Estimated weight (optional)
        <select name="weightRange" value={values.weightRange} onChange={e => edit("weightRange", e.target.value)}>
          <option value="">Not specified</option>
          {optionalWeightRanges.map(range => <option key={range}>{range}</option>)}
        </select>
      </label>
      <label>
        Description (optional)
        <textarea name="description" rows={3} maxLength={2000} value={values.description} onChange={e => edit("description", e.target.value)} />
      </label>
    </>
  );
  const lastSeen = (initial || visitedLastSeen) && (
    <LocationDateFields
      dateName="lastSeenAt"
      dateLabel="Last seen Date and Time*"
      locationLayout={initial ? "edit-lost-report" : "lost-report"}
      visible={Boolean(initial) || step === 1}
      onReady={setFieldsReady}
      initialDateTime={initial?.lastSeenAt}
      initialLocation={initial ? {
        latitude: initial.latitude,
        longitude: initial.longitude,
        label: initial.locationLabel ?? "",
      } : undefined}
    />
  );
  const contact = (
    <>
      <label>
        Contact method*
        <select name="contactMethod" required value={values.contactMethod} onChange={e => {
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
          Contact Email*
          <input name="contactEmail" type="email" autoComplete="email" required maxLength={254} value={values.contactEmail} onChange={e => edit("contactEmail", e.target.value)} />
        </label>
      )}
      <label>
        Contact instructions (optional)
        <textarea name="contactInstructions" rows={3} maxLength={2000} value={values.contactInstructions} onChange={e => edit("contactInstructions", e.target.value)} />
      </label>
    </>
  );

  return (
    <form ref={formRef} className={initial ? "stacked-form" : "stacked-form new-report-form"}
      action={action} noValidate={!initial} onSubmit={submit}>
      <input type="hidden" name="reportId" value={id} />
      {initial ? (
        <>
          <input type="hidden" name="photoVersion" value={initial.photoVersion} />
          <h2>Pet details</h2>
          {petDetails}
          <h2>Last seen</h2>
          {lastSeen}
          <h2>Contact</h2>
          {contact}
        </>
      ) : [petDetails, lastSeen, contact].map((fields, index) => {
        const heading = `${stepsId}-${index}`;
        const progress = `${heading}-progress`;
        const stepDescription = `Step ${index + 1} of ${reportSteps.length}`;
        return (
          <section key={heading} className="report-step" data-report-step={index} hidden={step !== index} aria-labelledby={heading}>
            <header>
              <div className="report-step-progress" role="progressbar" aria-label="Report progress"
                aria-valuemin={0} aria-valuemax={reportSteps.length} aria-valuenow={index + 1} aria-valuetext={stepDescription}>
                {reportSteps.map((name, segment) => <span key={name} data-filled={segment <= index || undefined} />)}
              </div>
              <span id={progress} hidden>{stepDescription}</span>
              <h2 id={heading} tabIndex={-1} aria-describedby={progress}>{reportSteps[index]}</h2>
            </header>
            {fields}
          </section>
        );
      })}
      {photoError ? <p className="form-error" role="alert">{photoError}</p> : state.kind === "error" && (
        <p className="form-error" role="alert">{state.message}</p>
      )}
      <div className="report-actions">
        {initial ? <Link className="report-back" href="/account">Back to Account</Link> : step === 0 ? (
          <Link className="report-back" href="/">Return Home</Link>
        ) : (
          <button className="report-back" type="button" disabled={pending} onClick={() => showStep(step - 1)}>Previous Step</button>
        )}
        <button type="submit" disabled={pending || waitingForLocation}>
          {initial ? (pending ? "Saving…" : "Save changes") : !finalStep ? "Next Step" : (pending ? "Submitting…" : "Submit Report")}
        </button>
      </div>
    </form>
  );
}
