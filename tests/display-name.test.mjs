import assert from "node:assert/strict";
import test from "node:test";
import { isValidDisplayName, normalizeDisplayName } from "../src/lib/display-name.ts";

test("display names are trimmed and must fit on one line", () => {
  assert.equal(normalizeDisplayName(" \u00a0River\u2003 "), "River");
  assert.equal(normalizeDisplayName(null), "");
  assert.equal(normalizeDisplayName(new File(["x"], "name.txt")), "");
  for (const name of ["", "a".repeat(101), "a\nb", "a\rb", "a\0b", "🐈".repeat(51)]) {
    assert.equal(isValidDisplayName(name), false);
  }
  for (const name of ["River", "a".repeat(100), "🐈".repeat(50)]) {
    assert.equal(isValidDisplayName(name), true);
  }
});
