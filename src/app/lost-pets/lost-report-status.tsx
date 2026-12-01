"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import type { LostReportState } from "../../lib/lost-reports";
import { updateLostReportStatus } from "./actions";

const idle: LostReportState = { kind: "idle" };

export function LostReportStatus({ id, found, reunionShared }: {
  id: string;
  found: boolean;
  reunionShared: boolean;
}) {
  const [mark, markFound, marking] = useActionState(updateLostReportStatus, idle);
  const [consent, share, sharing] = useActionState(updateLostReportStatus, idle);
  const [removal, remove, removing] = useActionState(updateLostReportStatus, idle);
  const reunionDialog = useRef<HTMLDialogElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const statusHeading = useRef<HTMLHeadingElement>(null);
  const heading = useId();
  const reunionHeading = useId();
  const removeHeading = useId();
  const isFound = found || mark.kind === "saved";
  const shared = reunionShared || consent.kind === "saved";

  useEffect(() => {
    if (mark.kind === "saved") reunionDialog.current?.showModal();
  }, [mark.kind]);

  useEffect(() => {
    if (consent.kind === "saved") reunionDialog.current?.close();
  }, [consent.kind]);

  return (
    <section className="stacked-form report-status" aria-labelledby={heading}>
      <h2 id={heading} ref={statusHeading} tabIndex={-1}>Report status</h2>
      {isFound ? <p role="status">{shared ? "Marked found. Sharing on Explore approved." : "Marked found."}</p> : (
        <form action={markFound}>
          <input type="hidden" name="reportId" value={id} />
          <input type="hidden" name="intent" value="found" />
          <p>Status changes use the last saved version of this report.</p>
          <button type="submit" disabled={marking || removing}>{marking ? "Marking found…" : "Mark found"}</button>
          {mark.kind === "error" && <p className="form-error" role="alert">{mark.message}</p>}
        </form>
      )}
      <button className="report-delete" type="button" disabled={marking || sharing || removing}
        onClick={() => removeDialog.current?.showModal()}>Delete Report</button>
      <dialog className="stacked-form report-status-dialog" ref={reunionDialog} aria-labelledby={reunionHeading}
        onClose={() => statusHeading.current?.focus()} onCancel={event => { if (sharing) event.preventDefault(); }}>
        <h2 id={reunionHeading}>Share your reunion on Explore?</h2>
        <p>Your pet is already marked found. May we feature the pet’s photo, description, and last-seen location on Explore? We won’t show your contact details.</p>
        <form className="report-actions" action={share}>
          <input type="hidden" name="reportId" value={id} />
          <input type="hidden" name="intent" value="share" />
          <button className="report-secondary" type="button" disabled={sharing}
            onClick={() => reunionDialog.current?.close()}>Not now</button>
          <button type="submit" disabled={sharing}>{sharing ? "Saving…" : "Share on Explore"}</button>
        </form>
        {consent.kind === "error" && <p className="form-error" role="alert">{consent.message}</p>}
      </dialog>
      <dialog className="stacked-form report-status-dialog" ref={removeDialog} aria-labelledby={removeHeading}
        onCancel={event => { if (removing) event.preventDefault(); }}>
        <h2 id={removeHeading}>Remove this report?</h2>
        <p>It will stay in your account history, but you won’t be able to edit it.</p>
        <form className="report-actions" action={remove}>
          <input type="hidden" name="reportId" value={id} />
          <input type="hidden" name="intent" value="remove" />
          <button className="report-secondary" type="button" disabled={removing}
            onClick={() => removeDialog.current?.close()}>Cancel</button>
          <button className="report-remove-confirm" type="submit" disabled={removing}>{removing ? "Removing…" : "Remove Report"}</button>
        </form>
        {removal.kind === "error" && <p className="form-error" role="alert">{removal.message}</p>}
      </dialog>
    </section>
  );
}
