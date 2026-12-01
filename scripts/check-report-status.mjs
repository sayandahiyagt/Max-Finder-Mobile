import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { readEnvironment } from "../src/lib/environment.ts";

const environment = readEnvironment();
assert.equal(environment.stage, "local");
const { supabase, pool } = environment;
const secret = process.env.SUPABASE_SECRET_KEY;
assert.ok(secret?.startsWith("sb_secret_"), "Run npm run db:start before testing report status.");
const admin = createClient(supabase.url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const db = new PrismaClient({ adapter: new PrismaPg(pool) });
const app = "http://127.0.0.1:3041";
const editPath = id => `/lost-pets/reports/${id}/edit`;
const accounts = [];
const photos = admin.storage.from("lost-pet-images");
const uploads = [];
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1uoAAAAASUVORK5CYII=", "base64");
const databaseTime = async () => (await db.$queryRaw`select clock_timestamp()::timestamptz(3) as now`)[0].now;
const reunionPhoto = id => `/api/reunions/${id}/photo`;

async function reportWithPhoto(details, id = randomUUID()) {
  const photoPath = `${details.ownerId}/${id}/fixture.png`;
  const { error } = await photos.upload(photoPath, pixel, { contentType: "image/png" });
  assert.equal(error, null);
  uploads.push(photoPath);
  return db.lostPetReport.create({ data: { ...details, id, photoPath } });
}

async function createAccount() {
  const credentials = { email: `${randomUUID()}@example.test`, password: randomUUID() };
  const { data, error } = await admin.auth.admin.createUser({
    ...credentials, email_confirm: true, user_metadata: { display_name: "Report status test" },
  });
  assert.ok(data.user && !error, "Could not create local fixture account.");
  accounts.push(data.user.id);
  const cookies = new Map();
  const client = createServerClient(supabase.url, supabase.publishableKey, {
    cookieOptions: { name: "sb-max-finder-version-a-auth-token" },
    cookies: {
      getAll: () => Array.from(cookies, ([name, value]) => ({ name, value })),
      setAll: changes => changes.forEach(({ name, value }) => cookies.set(name, value)),
    },
  });
  assert.equal((await client.auth.signInWithPassword(credentials)).error, null);
  return { id: data.user.id, cookie: Array.from(cookies, ([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; ") };
}

function request(path, cookie, body) {
  return fetch(`${app}${path}`, {
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { Origin: app } : {}) },
    ...(body ? { method: "POST", body } : {}),
    redirect: "manual",
    signal: AbortSignal.timeout(8_000),
  });
}

function formAction(html, contains) {
  const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/g)?.find(block => block.includes(contains));
  assert.ok(form, `Missing form with ${contains}`);
  const action = [];
  for (const tag of form.match(/<input\b[^>]*>/g) ?? []) {
    const attrs = Object.fromEntries(Array.from(tag.matchAll(/([\w:$-]+)="([^"]*)"/g), ([, key, value]) =>
      [key, value.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&")]));
    if (attrs.name?.startsWith("$ACTION")) action.push([attrs.name, attrs.value ?? ""]);
  }
  assert.ok(action.length, "Missing server action fields");
  return fields => {
    const form = new FormData();
    for (const [key, value] of action) form.append(key, value);
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return form;
  };
}

async function checkSpottingMatches(owner, outsider) {
  const id = randomUUID();
  const path = editPath(id);
  const publicPath = path.slice(0, -"/edit".length);
  const location = { latitude: 0, longitude: 179.99 };
  const details = {
    ...location, petName: "Matching fixture dog", species: "Dog", breed: "Collie",
    weightRange: "10–25 lbs", description: "White paws and crooked tail",
    contactMethod: "email", contactEmail: "report-only@example.test",
  };
  const match = (changes = {}) => {
    const spottingId = randomUUID();
    return {
      ...location, id: spottingId, species: "Dog", locationLabel: "Matching fixture location",
      spottedAt: new Date("2025-01-04T12:00Z"), createdAt: new Date("2025-01-04T12:05Z"),
      photoPath: `${spottingId}/fixture.png`, ...changes,
    };
  };
  const matchingTraits = {
    breed: "Collie", weightRange: "10–25 lbs", distinguishingCharacteristics: "White paws, crooked tail",
  };
  const older = match({
    ...matchingTraits, longitude: -179.99,
    spottedAt: new Date("2025-01-02T12:00Z"), createdAt: new Date("2025-01-02T12:05Z"),
  });
  const alternative = match({
    longitude: -179.99, spottedAt: new Date("2025-01-02T12:00Z"), createdAt: new Date("2025-01-02T12:05Z"),
    breed: "Beagle", weightRange: "51–75 lbs", description: "Brown ears and long nose",
  });
  const ineligible = [
    match({ ...matchingTraits, species: "Cat" }),
    match({ ...matchingTraits, latitude: 0.4 }), // About 28 miles north, same longitude.
    match({ ...matchingTraits, longitude: -179.55 }), // About 32 miles east, within the latitude band.
    match({ ...matchingTraits, spottedAt: new Date("2024-12-31T12:00Z") }),
  ];
  const spottings = [older, alternative, ...ineligible, ...Array.from({ length: 101 }, () => match({ latitude: 0.2 }))];
  const links = html => Array.from(html.matchAll(/<a [^>]*href="\/spottings\/([a-f0-9-]{36})(?:\?[^"]*)?"/g),
    ([, spottingId]) => spottingId);

  try {
    await reportWithPhoto({ ownerId: owner.id, ...details, lastSeenAt: new Date("2025-01-01T12:00Z") }, id);
    await db.spotting.createMany({ data: spottings });
    const mapKey = randomUUID();
    const guest = await request(`${publicPath}?map=${mapKey}`);
    assert.equal(guest.status, 200);
    const guestHtml = await guest.text();
    assert.match(guestHtml, /<h2[^>]*>Possible matches<\/h2>/);
    assert.match(guestHtml, /Same breed.*Shared physical description.*Same estimated weight range/);
    assert.ok(guestHtml.includes(`/spottings/${older.id}?map=${mapKey}`));
    assert.ok(!guestHtml.includes(details.contactEmail) && !guestHtml.includes(older.photoPath));
    const original = links(guestHtml);
    assert.equal(original.length, 30);
    assert.equal(original[0], older.id, "The older strong match must beat the 101 newer candidates.");
    assert.ok(ineligible.every(item => !original.includes(item.id)));
    const spotting = await request(`/spottings/${older.id}`);
    assert.equal(spotting.status, 200);
    assert.match(await spotting.text(), /White paws, crooked tail/);
    assert.deepEqual(links(await (await request(publicPath, outsider.cookie)).text()), original);
    assert.equal((await request(path, outsider.cookie)).status, 404);
    const ownerHtml = await (await request(path, owner.cookie)).text();
    assert.deepEqual(links(ownerHtml), original);

    const changes = await request(path, owner.cookie, formAction(ownerHtml, 'name="petName"')({
      ...details, reportId: id, lastSeenAt: "2025-01-01T12:00", lastSeenAtTimezoneOffset: "0",
      breed: "Beagle", weightRange: "51–75 lbs", description: "Brown ears and long nose",
    }));
    assert.equal(changes.status, 200);
    const savedHtml = await changes.text();
    assert.match(savedHtml, /Your report changes were saved/);
    assert.equal(links(savedHtml)[0], alternative.id, "The save response itself must show the new order.");
    assert.equal(links(await (await request(publicPath)).text())[0], alternative.id);

    const emptyId = randomUUID();
    await db.lostPetReport.create({ data: {
      ...details, id: emptyId, ownerId: owner.id, lastSeenAt: new Date("2000-01-01T12:00Z"),
    } });
    assert.match(await (await request(`/lost-pets/reports/${emptyId}`)).text(), /No matching Spottings yet/);

    const statusFields = formAction(ownerHtml, 'value="found"');
    const found = await request(path, owner.cookie, statusFields({ reportId: id, intent: "found" }));
    assert.equal(found.status, 200);
    const foundHtml = await found.text();
    assert.match(foundHtml, /Marked found\./);
    assert.doesNotMatch(foundHtml, /Possible matches/);
    assert.equal((await request(publicPath)).status, 404);
    assert.equal((await request(path, owner.cookie, statusFields({ reportId: id, intent: "remove" }))).status, 303);
    assert.equal((await request(path, owner.cookie)).status, 404);
    assert.equal((await request(publicPath)).status, 404);
    console.log("Spotting matches passed: 30 best first, older candidate, public links, same-ID rerank on save, empty and terminal states.");
  } finally {
    await db.spotting.deleteMany({ where: { id: { in: spottings.map(item => item.id) } } });
  }
}

try {
  assert.equal((await request("/api/health")).status, 200, "Start the local app on port 3041 first.");
  const owner = await createAccount();
  const outsider = await createAccount();
  const details = {
    petName: "Synthetic cat", species: "Cat", weightRange: "Unknown", description: "Synthetic report",
    latitude: 40.751234567, longitude: -73.981234567, lastSeenAt: new Date("2025-01-01T12:00Z"),
    locationLabel: "Lifecycle fixture park", breed: "Calico", photoPositionX: 22, photoPositionY: 73, photoZoom: 170,
    contactMethod: "email", contactEmail: "lifecycle-private@example.test", contactInstructions: "Private lifecycle instructions",
    ownerId: owner.id,
  };
  const report = await reportWithPhoto(details);
  const unshared = await reportWithPhoto(details);
  const legacy = await reportWithPhoto({ ...details, status: "FOUND" });
  const path = editPath(report.id);
  const current = () => db.lostPetReport.findUniqueOrThrow({ where: { id: report.id } });
  const ownerPage = await request(path, owner.cookie);
  assert.equal(ownerPage.status, 200);
  const html = await ownerPage.text();
  const statusFields = formAction(html, 'value="found"');
  const editFields = formAction(html, 'name="petName"');
  const status = (cookie, intent) => request(path, cookie, statusFields({ reportId: report.id, intent }));
  const changes = description => editFields({
    ...details, description, reportId: report.id, lastSeenAt: "2025-01-01T12:00", lastSeenAtTimezoneOffset: "0",
  });
  const edit = description => request(path, owner.cookie, changes(description));

  assert.equal((await request(path, outsider.cookie)).status, 404);
  assert.equal((await request(path, undefined, changes("Guest edit"))).status, 303);
  const outsiderEdit = await request(path, outsider.cookie, changes("Wrong owner edit"));
  assert.match(await outsiderEdit.text(), /no longer available to edit/);
  assert.equal((await status(undefined, "found")).status, 303);
  for (const intent of ["found", "remove", "share"]) {
    assert.match(await (await status(outsider.cookie, intent)).text(), /report changed or is no longer available/i);
  }
  assert.match(await (await status(owner.cookie, "share")).text(), /report changed or is no longer available/i);
  assert.deepEqual(await current(), report);
  assert.equal((await request(reunionPhoto(report.id))).status, 404);

  const beforeFound = await databaseTime();
  const foundResponses = await Promise.all([status(owner.cookie, "found"), status(owner.cookie, "found")]);
  const bodies = await Promise.all(foundResponses.map(response => response.text()));
  assert.equal(bodies.filter(body => /report changed or is no longer available/i.test(body)).length, 1);
  const found = await current();
  assert.equal(found.status, "FOUND");
  assert.ok(found.foundAt && found.foundAt >= beforeFound && found.foundAt <= await databaseTime());
  assert.deepEqual(found, { ...report, status: "FOUND", foundAt: found.foundAt });
  assert.match(await (await status(outsider.cookie, "share")).text(), /report changed or is no longer available/i);
  const staleEdit = await edit("Edited after found");
  assert.equal(staleEdit.status, 200);
  await staleEdit.text();
  assert.deepEqual(await current(), found, "An edit form opened before Found cannot change the report.");
  const foundPage = await request(path, owner.cookie);
  assert.equal(foundPage.status, 200);
  const foundHtml = await foundPage.text();
  assert.match(foundHtml, /<h1>Synthetic cat<\/h1>/);
  assert.match(foundHtml, /Marked found\./);
  assert.doesNotMatch(foundHtml, /name="petName"|Save changes|Synthetic report/);
  assert.equal((await request(path, outsider.cookie)).status, 404);

  assert.equal((await request(editPath(unshared.id), owner.cookie,
    statusFields({ reportId: unshared.id, intent: "found" }))).status, 200);
  const unsharedRow = await db.lostPetReport.findUniqueOrThrow({ where: { id: unshared.id } });
  assert.equal(unsharedRow.status, "FOUND");
  assert.equal(unsharedRow.reunionConsentAt, null);
  assert.ok(!(await (await request("/")).text()).includes(details.locationLabel));
  assert.equal((await request(reunionPhoto(report.id))).status, 404);

  assert.equal((await status(owner.cookie, "share")).status, 200);
  const consented = await current();
  assert.ok(consented.reunionConsentAt?.getTime() >= found.foundAt.getTime());
  assert.match(await (await status(owner.cookie, "share")).text(), /report changed or is no longer available/i);
  assert.deepEqual(await current(), consented);

  for (const cookie of [undefined, outsider.cookie]) {
    const explore = await request("/", cookie);
    assert.equal(explore.status, 200);
    assert.match(explore.headers.get("cache-control") ?? "", /\bno-store\b/);
    const page = await explore.text();
    assert.ok(/<h2[^>]*>Reunited pets<\/h2>/.test(page), "Explore is missing the reunion section.");
    for (const value of [reunionPhoto(report.id), details.description, details.breed, details.locationLabel,
      'object-position:22% 73%', 'scale(1.7)', found.foundAt.toISOString()]) {
      assert.ok(page.includes(value), `Explore omitted ${value}.`);
    }
    for (const value of [unshared.id, legacy.id, details.contactEmail, details.contactInstructions, owner.id,
      report.photoPath, String(details.latitude), String(details.longitude), "mailto:"]) {
      assert.ok(!page.includes(value), "Explore exposed an unapproved report or private field.");
    }
  }
  const photo = await request(reunionPhoto(report.id));
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get("content-type"), "image/png");
  assert.equal(photo.headers.get("cache-control"), "no-store");
  assert.equal(photo.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), pixel);
  for (const id of [unshared.id, legacy.id, "not-an-id"]) {
    const hiddenPhoto = await request(reunionPhoto(id));
    assert.equal(hiddenPhoto.status, 404);
    assert.equal(await hiddenPhoto.text(), "");
  }
  assert.equal((await request(`/api/map/reports/${report.id}/photo`)).status, 404);
  assert.equal((await request(`/lost-pets/reports/${report.id}`)).status, 404);

  const removedResponse = await status(owner.cookie, "remove");
  assert.equal(removedResponse.status, 303);
  assert.equal(new URL(removedResponse.headers.get("location"), app).pathname, "/account");
  const removed = await current();
  assert.ok(removed.removedAt?.getTime() >= consented.reunionConsentAt.getTime());
  assert.deepEqual(removed, { ...consented, status: "REMOVED", removedAt: removed.removedAt });
  assert.equal((await request(path, owner.cookie)).status, 404);
  assert.ok(!(await (await request("/")).text()).includes(details.locationLabel));
  assert.equal((await request(reunionPhoto(report.id))).status, 404);
  for (const intent of ["found", "remove", "share"]) await (await status(owner.cookie, intent)).text();
  assert.match(await (await edit("Stale form overwrite")).text(), /no longer available to edit/);
  assert.deepEqual(await current(), removed);

  const lost = await db.lostPetReport.create({ data: { ...details, id: randomUUID() } });
  const withoutPhoto = changes("Legacy report without a photo");
  withoutPhoto.set("reportId", lost.id);
  const missingPhoto = await request(editPath(lost.id), owner.cookie, withoutPhoto);
  assert.match(await missingPhoto.text(), /Add a photo of the lost pet/);
  assert.deepEqual(await db.lostPetReport.findUniqueOrThrow({ where: { id: lost.id } }), lost);
  const removeLost = await request(editPath(lost.id), owner.cookie, statusFields({ reportId: lost.id, intent: "remove" }));
  assert.equal(removeLost.status, 303);
  const archived = await db.lostPetReport.findUniqueOrThrow({ where: { id: lost.id } });
  assert.ok(archived.removedAt);
  assert.deepEqual(archived, { ...lost, status: "REMOVED", removedAt: archived.removedAt });
  console.log("Report status passed: owner-only writes, concurrent Found, separate consent, preserved timestamps, and stale edit rejection.");
  console.log("Reunions passed: opposite consent, legacy exclusion, public crop and photo, private fields absent, and removal.");
  await checkSpottingMatches(owner, outsider);
} finally {
  const cleanup = await Promise.allSettled([
    ...accounts.map(id => admin.auth.admin.deleteUser(id)),
    ...(uploads.length ? [photos.remove(uploads)] : []),
  ]);
  await db.$disconnect();
  assert.ok(cleanup.every(result => result.status === "fulfilled" && !result.value.error), "Local fixture cleanup failed.");
}
