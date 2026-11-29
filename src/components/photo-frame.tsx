"use client";

import { useCallback, useRef, useState } from "react";
import { centeredPhotoFraming, dragPhotoPosition, maxPhotoZoom, photoFrameSize, photoOverflow, type PhotoFraming } from "../lib/photo-framing";

type PhotoFrameProps = {
  src: string | null;
  framing?: PhotoFraming;
  alt?: string;
  eager?: boolean;
  onFrameChange?: (framing: PhotoFraming) => void;
};

export function PhotoFrame(props: PhotoFrameProps) {
  return <FramedPhoto key={props.src} {...props} />;
}

function FramedPhoto({ src, framing = centeredPhotoFraming, alt = "", eager, onFrameChange }: PhotoFrameProps) {
  const [imageSize, setImageSize] = useState<{ width: number; height: number }>();
  const [failed, setFailed] = useState(false);
  const drag = useRef<{
    id: number;
    last: { x: number; y: number };
    position: { x: number; y: number };
    overflow: { x: number; y: number };
  } | null>(null);
  const editable = Boolean(onFrameChange);
  const imageReady = editable && imageSize && !failed;
  const overflow = imageReady ? photoOverflow(imageSize, photoFrameSize, framing.zoom) : null;
  const panX = (overflow?.x ?? 0) > 1e-6;
  const panY = (overflow?.y ?? 0) > 1e-6;
  const anchor = `${framing.x}% ${framing.y}%`;
  const readSize = useCallback((image: HTMLImageElement | null) => {
    if (!image?.complete || !image.currentSrc) return;
    if (!image.naturalWidth) setFailed(true);
    else if (editable) {
      const { naturalWidth: width, naturalHeight: height } = image;
      setImageSize(size => size?.width === width && size.height === height ? size : { width, height });
    }
  }, [editable]);

  return (
    <>
      <span
        className="photo-frame"
        style={{ aspectRatio: `${photoFrameSize.width} / ${photoFrameSize.height}` }}
        data-croppable={panX || panY || undefined}
        onPointerDown={event => {
          if (!(panX || panY) || !imageSize || !event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {
            id: event.pointerId,
            last: { x: event.clientX, y: event.clientY },
            position: { x: framing.x, y: framing.y },
            overflow: photoOverflow(imageSize, event.currentTarget.getBoundingClientRect(), framing.zoom),
          };
        }}
        onPointerMove={event => {
          const current = drag.current;
          if (!current || current.id !== event.pointerId) return;
          const x = dragPhotoPosition(current.position.x, event.clientX - current.last.x, panX ? current.overflow.x : 0);
          const y = dragPhotoPosition(current.position.y, event.clientY - current.last.y, panY ? current.overflow.y : 0);
          current.position = { x, y };
          current.last = { x: event.clientX, y: event.clientY };
          onFrameChange?.({ ...framing, x: Math.round(x), y: Math.round(y) });
        }}
        onLostPointerCapture={event => {
          if (drag.current?.id === event.pointerId) drag.current = null;
        }}
      >
        {src && !failed ? (
          // The browser loads a private URL or a local file preview directly.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={readSize}
            src={src}
            alt={alt}
            width={photoFrameSize.width}
            height={photoFrameSize.height}
            draggable={false}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : undefined}
            style={{
              objectPosition: anchor,
              // Zoom about the same anchor to keep percentages relative to the total overflow.
              transformOrigin: anchor,
              transform: framing.zoom === 100 ? undefined : `scale(${framing.zoom / 100})`,
            }}
            onLoad={event => readSize(event.currentTarget)}
            onError={() => setFailed(true)}
          />
        ) : (
          <span className="photo-frame-placeholder">{failed ? "Photo unavailable" : "No photo"}</span>
        )}
      </span>
      {imageReady && (
        <>
          <label className="photo-crop-range">
            Zoom
            <input type="range" min={100} max={maxPhotoZoom} value={framing.zoom}
              aria-valuetext={`${framing.zoom}%`}
              onChange={event => onFrameChange?.({ ...framing, zoom: event.currentTarget.valueAsNumber })}
            />
          </label>
          {(["x", "y"] as const).filter(axis => axis === "x" ? panX : panY).map(axis => (
            <label className="photo-crop-range" key={axis}>
              {axis === "x" ? "Horizontal position" : "Vertical position"}
              <input type="range" min={0} max={100} value={framing[axis]}
                onChange={event => onFrameChange?.({ ...framing, [axis]: event.currentTarget.valueAsNumber })}
              />
            </label>
          ))}
        </>
      )}
    </>
  );
}
