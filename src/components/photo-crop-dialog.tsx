"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PhotoFraming } from "../lib/photo-framing";
import { PhotoFrame } from "./photo-frame";

export function PhotoCropDialog({ src, framing, onApply, onDismiss }: {
  src: string;
  framing: PhotoFraming;
  onApply: (framing: PhotoFraming) => void;
  onDismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [draft, setDraft] = useState(framing);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function dismiss() {
    dialog.current?.close();
    onDismiss();
  }

  return (
    <dialog ref={dialog} className="stacked-form photo-crop-dialog" aria-labelledby={headingId}
      onCancel={event => {
        event.preventDefault();
        dismiss();
      }}
      onKeyDown={event => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
      }}
    >
      <h2 id={headingId}>Crop photo</h2>
      <p>Zoom in and drag the photo to choose what stays in the frame. You can also use the position sliders.</p>
      <PhotoFrame src={src} framing={draft} eager onFrameChange={setDraft} />
      <div className="report-actions">
        <button className="photo-crop-cancel" type="button" onClick={dismiss}>Cancel</button>
        <button type="button" onClick={() => {
          onApply(draft);
          dismiss();
        }}>Apply crop</button>
      </div>
    </dialog>
  );
}
