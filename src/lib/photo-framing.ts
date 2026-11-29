export type PhotoFraming = { x: number; y: number; zoom: number };

export const photoFrameSize = { width: 640, height: 360 };
export const maxPhotoZoom = 400;
export const centeredPhotoFraming: PhotoFraming = { x: 50, y: 50, zoom: 100 };

export function storePhotoFraming({ x, y, zoom }: PhotoFraming) {
  return { photoPositionX: x, photoPositionY: y, photoZoom: zoom };
}

export function readStoredPhotoFraming({ photoPositionX: x, photoPositionY: y, photoZoom: zoom }:
  ReturnType<typeof storePhotoFraming>): PhotoFraming {
  return { x, y, zoom };
}

export function parsePhotoFraming(form: FormData): PhotoFraming | null | undefined {
  const x = form.get("photoPositionX");
  const y = form.get("photoPositionY");
  const zoom = form.get("photoZoom");
  if (x === null && y === null && zoom === null) return undefined;
  const isPercent = (value: FormDataEntryValue | null): value is string =>
    typeof value === "string" && /^(100|[0-9]{1,2})$/.test(value);
  if (!isPercent(x) || !isPercent(y)) return null;
  if (typeof zoom !== "string" || !/^[1-9]\d{2}$/.test(zoom) || Number(zoom) > maxPhotoZoom) return null;
  return { x: Number(x), y: Number(y), zoom: Number(zoom) };
}

type Size = { width: number; height: number };

export function photoOverflow(image: Size, frame: Size, zoom: number) {
  const scale = Math.max(frame.width / image.width, frame.height / image.height) * zoom / 100;
  return {
    x: Math.max(0, image.width * scale - frame.width),
    y: Math.max(0, image.height * scale - frame.height),
  };
}

export function dragPhotoPosition(position: number, delta: number, overflow: number) {
  return overflow > 0 ? Math.min(100, Math.max(0, position - 100 * delta / overflow)) : position;
}
