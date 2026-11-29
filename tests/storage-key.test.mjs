import assert from "node:assert/strict";
import test from "node:test";
import { readStorageKey } from "../src/lib/environment.ts";

const ref = "abcdefghijklmnopqrst";
const hosted = { VERCEL_ENV: "preview", NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co` };
function jwt(claims) {
  return `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.test-signature`;
}

test("modern server secret remains the default Storage credential", () => {
  assert.equal(readStorageKey({ SUPABASE_SECRET_KEY: "sb_secret_test" }), "sb_secret_test");
  for (const SUPABASE_SECRET_KEY of [undefined, "", "sb_publishable_test", "not-a-key"]) {
    assert.throws(() => readStorageKey({ SUPABASE_SECRET_KEY }), /not configured/);
  }
});

test("hosted Storage can explicitly use the matching project's service-role JWT", () => {
  const key = jwt({ role: "service_role", ref });
  for (const VERCEL_ENV of ["preview", "production"]) {
    assert.equal(readStorageKey({
      ...hosted, VERCEL_ENV, SUPABASE_SECRET_KEY: "sb_secret_test", SUPABASE_SERVICE_ROLE_KEY: key,
    }), key);
  }
});

test("legacy Storage rejects wrong-role, wrong-project, local, and malformed credentials", () => {
  for (const SUPABASE_SERVICE_ROLE_KEY of [
    jwt({ role: "anon", ref }),
    jwt({ role: "authenticated", ref }),
    jwt({ role: "service_role", ref: "bcdefghijklmnopqrstu" }),
    "not-a-jwt",
    "a.invalid.c",
  ]) {
    assert.throws(() => readStorageKey({
      ...hosted, SUPABASE_SECRET_KEY: "sb_secret_test", SUPABASE_SERVICE_ROLE_KEY,
    }), /this project's service-role key/);
  }
  assert.throws(() => readStorageKey({
    SUPABASE_SERVICE_ROLE_KEY: jwt({ role: "service_role", ref }),
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321",
  }), /this project's service-role key/);
});
