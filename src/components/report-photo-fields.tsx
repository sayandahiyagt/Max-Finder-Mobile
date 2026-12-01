"use client";

import { useEffect, useId, useRef, useState } from "react";
import { centeredPhotoFraming, type PhotoFraming } from "../lib/photo-framing";
import { reportPhotoMaxBytes, reportPhotoTypes } from "../lib/report-photo";
import { PhotoCropDialog } from "./photo-crop-dialog";
import { PhotoFrame } from "./photo-frame";

export function ReportPhotoFields({ saved, variant, pending, onError }: {
  saved?: { src: string; framing: PhotoFraming };
  variant: "spotting" | "lost-report";
  pending: boolean;
  onError: (message: string) => void;
}) {
  const requiresUpload = !saved;
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [framing, setFraming] = useState(saved?.framing ?? centeredPhotoFraming);
  const [selection, setSelection] = useState<{ src: string | null; framing: PhotoFraming } | null>(null);
  const [editing, setEditing] = useState(false);
  const selectedUrl = selection?.src;
  useEffect(() => () => {
    if (selectedUrl) URL.revokeObjectURL(selectedUrl);
  }, [selectedUrl]);

  const src = selectedUrl || saved?.src;
  const visibleFraming = selectedUrl ? selection.framing : framing;
  const changed = selectedUrl || (
    saved && (framing.x !== saved.framing.x || framing.y !== saved.framing.y || framing.zoom !== saved.framing.zoom)
  );
  const preview = src && (
    <figure className="report-current-photo">
      {variant !== "spotting" && <figcaption>{selectedUrl ? "Photo preview" : "Current photo"}</figcaption>}
      <button className="photo-preview-button" type="button" aria-haspopup="dialog" disabled={pending}
        onClick={event => {
          event.currentTarget.focus();
          setEditing(true);
        }}
      >
        <PhotoFrame src={src} framing={visibleFraming} eager />
        <span>Crop photo</span>
      </button>
      {editing && <PhotoCropDialog src={src} framing={visibleFraming} onDismiss={() => setEditing(false)}
        onApply={next => {
          if (selectedUrl) setSelection({ src: selectedUrl, framing: next });
          else setFraming(next);
        }}
      />}
    </figure>
  );

  return (
    <>
      {changed && (
        <>
          <input type="hidden" name="photoPositionX" value={visibleFraming.x} />
          <input type="hidden" name="photoPositionY" value={visibleFraming.y} />
          <input type="hidden" name="photoZoom" value={visibleFraming.zoom} />
        </>
      )}
      <label>
        Photo*
        <input ref={input} name="photo" type="file" accept={reportPhotoTypes} aria-describedby={hintId} required={requiresUpload} disabled={pending} onChange={event => {
          const file = event.currentTarget.files?.[0];
          const tooLarge = file && file.size > reportPhotoMaxBytes;
          if (requiresUpload && tooLarge) event.currentTarget.value = "";
          setSelection(file && !(requiresUpload && tooLarge)
            ? { src: tooLarge ? null : URL.createObjectURL(file), framing: centeredPhotoFraming }
            : null);
          onError(tooLarge ? "Choose a photo up to 4 MB." : "");
        }} />
      </label>
      <p id={hintId}>JPEG, PNG, or WebP, up to 4 MB.
        {saved && !selection && " Your saved photo will be used unless you choose a replacement."}
      </p>
      {preview}
      {saved && selection && <button className="report-secondary" type="button" disabled={pending} onClick={() => {
        if (input.current) {
          input.current.value = "";
          input.current.focus();
        }
        setSelection(null);
        onError("");
      }}>Keep original image</button>}
    </>
  );
}
