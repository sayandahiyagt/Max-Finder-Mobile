import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readEnvironment } from "../src/lib/environment.ts";

const { stage, supabase } = readEnvironment();
assert.equal(stage, "local", "The smoke check must run against local Supabase.");
const app = "http://127.0.0.1:3041";
const headers = { apikey: supabase.publishableKey };

async function get(url, label, headers) {
  const response = await fetch(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(response.status, 200, `${label} returned ${response.status}`);
  return response;
}

const [database, account, report, editReport, explore, , signIn, signUp, spotting, missingSpottingPhoto] = await Promise.all([
  get(`${app}/api/health`, "Prisma/PostgreSQL"),
  fetch(`${app}/account`, { redirect: "manual", signal: AbortSignal.timeout(5_000) }),
  fetch(`${app}/lost-pets/new`, { redirect: "manual", signal: AbortSignal.timeout(5_000) }),
  fetch(`${app}/lost-pets/reports/${randomUUID()}/edit`, { redirect: "manual", signal: AbortSignal.timeout(5_000) }),
  get(app, "Explore page"),
  get(`${app}/faq`, "FAQ page"),
  get(`${app}/sign-in`, "Sign-in page"),
  get(`${app}/sign-up`, "Sign-up page"),
  get(`${app}/spottings/new`, "Signed-out spotting form"),
  fetch(`${app}/spottings/${randomUUID()}/photo`, { signal: AbortSignal.timeout(5_000) }),
  get(`${supabase.url}/auth/v1/settings`, "Auth", headers),
  get(`${supabase.url}/storage/v1/bucket`, "Storage", headers),
]);
assert.deepEqual(await database.json(), { ok: true });
assert.equal(account.status, 307, "Signed-out Account must redirect.");
assert.equal(new URL(account.headers.get("location"), app).pathname, "/sign-in");
assert.equal(report.status, 307, "Signed-out report creation must redirect.");
assert.equal(new URL(report.headers.get("location"), app).pathname, "/sign-in");
assert.equal(editReport.status, 307, "Signed-out report editing must redirect.");
assert.equal(new URL(editReport.headers.get("location"), app).pathname, "/sign-in");
const exploreHtml = await explore.text();
assert.ok(exploreHtml.includes('href="/lost-pets/new"'), "Explore must link to the report form.");
assert.ok(exploreHtml.includes('href="/spottings/new"'), "Explore must link to the spotting form.");
assert.equal(missingSpottingPhoto.status, 404);

async function checkNativeForm(response, path, fields, expectedError) {
  const html = await response.text();
  const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/)?.[0];
  assert.ok(form, `${path} has no form`);
  const data = new FormData();
  for (const tag of form.match(/<input\b[^>]*>/g) ?? []) {
    const attrs = Object.fromEntries(Array.from(
      tag.matchAll(/([\w:$-]+)="([^"]*)"/g),
      ([, key, value]) => [key, value.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&")],
    ));
    if (attrs.name?.startsWith("$ACTION")) data.append(attrs.name, attrs.value ?? "");
  }
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  const result = await fetch(`${app}${path}`, {
    method: "POST",
    headers: { Origin: app },
    body: data,
    redirect: "manual",
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(result.status, 200, `${path} validation returned ${result.status}`);
  assert.ok((await result.text()).includes(expectedError), `${path} did not show its validation error`);
}

await checkNativeForm(signIn, "/sign-in", {
  email: "invalid",
  password: randomUUID(),
}, "Enter a valid email address.");
await checkNativeForm(signUp, "/sign-up", {
  displayName: "x".repeat(101),
  email: "invalid-name@example.com",
  password: randomUUID(),
}, "Enter a display name of 1 to 100 characters on one line.");
await checkNativeForm(spotting, "/spottings/new", {
  spottingId: randomUUID(), species: "invalid",
}, "Choose whether you spotted a dog or cat.");
await get(`${app}/api/health`, "Prisma/PostgreSQL after form submissions");
console.log("Local app, Prisma/PostgreSQL, Supabase Auth and Storage passed.");
