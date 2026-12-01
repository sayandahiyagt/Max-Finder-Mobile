import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { assertPrivateWindowsEnv, writePrivateWindowsEnv } from "../scripts/windows-local-env.mjs";

const script = fileURLToPath(new URL("../scripts/local-supabase.mjs", import.meta.url));

for (const name of ["DOCKER_HOST", "VERCEL_ENV"]) {
  test(`local Supabase refuses ${name} before contacting Docker`, () => {
    const result = spawnSync(process.execPath, [script, "start"], {
      env: { ...process.env, [name]: "test" },
      encoding: "utf8",
    });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /requires a local shell without DOCKER_HOST/);
  });
}

test("Windows creates settings privately and refuses broader access", { skip: process.platform !== "win32" }, (t) => {
  const directory = mkdtempSync(join(tmpdir(), "max finder settings "));
  const path = join(directory, ".env.local");
  t.after(() => {
    try { unlinkSync(path); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    rmdirSync(directory);
  });

  const contents = "PLACEHOLDER=fixture\n";
  writePrivateWindowsEnv(path, contents);
  assertPrivateWindowsEnv(path);
  assert.throws(() => writePrivateWindowsEnv(path, "PLACEHOLDER=replacement\n"), /Could not create/);
  assert.equal(readFileSync(path, "utf8"), contents);

  const broadened = spawnSync("icacls.exe", [path, "/grant", "*S-1-1-0:(R)"], { encoding: "utf8" });
  assert.equal(broadened.status, 0, broadened.stderr);
  assert.throws(() => assertPrivateWindowsEnv(path), /Restrict .env.local/);
});
