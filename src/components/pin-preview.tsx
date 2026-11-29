import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import type { MapPin } from "../lib/map-activity";
import { activityDetailHref } from "../lib/map-navigation";
import { pinTitle } from "./explore-layers";
import styles from "./explore-map.module.css";
import { PhotoFrame } from "./photo-frame";

export type PinPreviewSelection = {
  pin: MapPin;
  anchor: HTMLElement;
  trigger: "hover" | "focus" | "click" | "keyboard";
};

function placePreview(card: HTMLElement, anchor: HTMLElement, map: HTMLElement) {
  const bounds = map.getBoundingClientRect();
  const pin = anchor.getBoundingClientRect();
  const { width, height } = card.getBoundingClientRect();
  // Keep the zoom buttons on the left and attribution at the bottom clear.
  const minX = 64;
  const minY = 10;
  const maxX = bounds.width - width - 10;
  const maxY = bounds.height - height - 22;
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const x = clamp((pin.left + pin.right - width) / 2 - bounds.left, minX, maxX);
  const y = clamp((pin.top + pin.bottom - height) / 2 - bounds.top, minY, maxY);
  const right = Math.max(minX, pin.right - bounds.left);
  const left = pin.left - bounds.left - width;
  const above = pin.top - bounds.top - height;
  const below = pin.bottom - bounds.top;

  const [leftPx, topPx] = right <= maxX ? [right, y]
    : left >= minX ? [left, y]
    : above >= minY ? [x, above]
    : below <= maxY ? [x, below]
    : [x, above - minY > maxY - below ? minY : Math.max(minY, maxY)];
  card.style.left = `${leftPx}px`;
  card.style.top = `${topPx}px`;
  card.style.visibility = "visible";
}

export function PinPreview({ selection, card, mapKey, onNavigate, onEnter, onLeave }: {
  selection: PinPreviewSelection;
  card: React.RefObject<HTMLElement | null>;
  mapKey: string;
  onNavigate: () => void;
  onEnter: () => void;
  onLeave: () => void;
}) {
  const { pin, anchor, trigger } = selection;
  const link = useRef<HTMLAnchorElement>(null);
  const title = pinTitle(pin);

  useLayoutEffect(() => {
    const element = card.current;
    const map = element?.parentElement;
    if (!element || !map) return;
    const position = () => placePreview(element, anchor, map);
    position();
    const resize = new ResizeObserver(position);
    resize.observe(map);
    resize.observe(element);
    if (trigger === "keyboard") link.current?.focus({ preventScroll: true });
    return () => resize.disconnect();
  }, [anchor, card, trigger]);

  return (
    <article ref={card} className={styles.preview} aria-label={title}
      onPointerEnter={onEnter} onPointerLeave={onLeave} onFocus={onEnter} onBlur={onLeave}>
      <Link prefetch={false} ref={link} aria-label={`${title}, view details`}
        href={activityDetailHref(pin.type, pin.id, mapKey)} onNavigate={onNavigate}>
        <PhotoFrame src={pin.imageUrl} framing={pin.photoFraming ?? undefined} eager
          alt={pin.type === "lost" ? `Photo of ${pin.name}` : `Photo of the spotted ${pin.species.toLowerCase()}`} />
        <div className={styles.previewText}>
          <h2>{title}</h2>
          <p>{[pin.species, pin.breed, pin.locationLabel].filter(Boolean).join(" · ")}</p>
          <p><time dateTime={pin.timestamp}>{new Date(pin.timestamp).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time></p>
          <span className={styles.previewAction}>View details</span>
        </div>
      </Link>
    </article>
  );
}
