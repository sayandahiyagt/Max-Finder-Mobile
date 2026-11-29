import assert from "node:assert/strict";
import test from "node:test";
import { dragPhotoPosition, parsePhotoFraming, photoOverflow } from "../src/lib/photo-framing.ts";

test("saved framing is optional but must contain both bounded percentages", () => {
  const form = new FormData();
  assert.equal(parsePhotoFraming(form), undefined);
  form.set("photoPositionX", "0");
  assert.equal(parsePhotoFraming(form), null);
  form.set("photoPositionY", "100");
  assert.equal(parsePhotoFraming(form), null);
  form.set("photoZoom", "100");
  assert.deepEqual(parsePhotoFraming(form), { x: 0, y: 100, zoom: 100 });
  for (const invalid of ["", " 0 ", "-1", "101", "1e2", "NaN", "42.5", new File(["50"], "value.txt")]) {
    form.set("photoPositionY", invalid);
    assert.equal(parsePhotoFraming(form), null);
  }
  form.set("photoPositionY", "100");
  form.set("photoZoom", "325");
  assert.deepEqual(parsePhotoFraming(form), { x: 0, y: 100, zoom: 325 });
  for (const invalid of ["", "99", "401", "1e2", "100.5"]) {
    form.set("photoZoom", invalid);
    assert.equal(parsePhotoFraming(form), null);
  }
  form.set("photoZoom", "400");
  assert.equal(parsePhotoFraming(form).zoom, 400);
  form.delete("photoPositionX");
  form.delete("photoPositionY");
  assert.equal(parsePhotoFraming(form), null);
});

test("zoom enables panning along both axes, even for an exact fit at 100%", () => {
  const frame = { width: 640, height: 360 };
  assert.deepEqual(photoOverflow({ width: 800, height: 360 }, frame, 100), { x: 160, y: 0 });
  assert.deepEqual(photoOverflow({ width: 640, height: 480 }, frame, 100), { x: 0, y: 120 });
  assert.deepEqual(photoOverflow(frame, frame, 100), { x: 0, y: 0 });
  assert.deepEqual(photoOverflow(frame, frame, 200), { x: 640, y: 360 });
  assert.deepEqual(photoOverflow({ width: 800, height: 360 }, frame, 200), { x: 960, y: 360 });
});

test("dragging moves the visible image by the pointer delta and clamps at the edges", () => {
  // A 640×360 frame showing an 800×360 image has 160px of horizontal overflow.
  assert.equal(dragPhotoPosition(50, 40, 160), 25);
  assert.equal(dragPhotoPosition(50, -40, 160), 75);
  assert.equal(dragPhotoPosition(50, 100, 160), 0);
  assert.equal(dragPhotoPosition(50, -100, 160), 100);
  assert.equal(dragPhotoPosition(0, -40, 160), 25);
  // Half the frame width needs half the drag distance for the same crop.
  assert.equal(dragPhotoPosition(50, 20, 80), 25);
  assert.equal(dragPhotoPosition(50, 80, 0), 50);
});
