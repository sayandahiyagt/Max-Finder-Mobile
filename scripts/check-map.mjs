import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { readEnvironment } from "../src/lib/environment.ts";

const env = readEnvironment();
assert.equal(env.stage, "local");
const db = new PrismaClient({ adapter: new PrismaPg(env.pool) });
const key = process.env.SUPABASE_SECRET_KEY;
assert.ok(key?.startsWith("sb_secret_"), "Start local Supabase before running the map check.");
const admin = createClient(env.supabase.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const app = "http://127.0.0.1:3041";
const viewport = { minLat: -1, maxLat: 1, minLng: -146, maxLng: -144 };
const center = { centerLatitude: 0, centerLongitude: -145.25 };
const cat = { species: " cAt ", breed: "sHoRt" };
const lookup = { ...center, ...cat, radiusMiles: 1, timeRangeDays: 1 };
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1uoAAAAASUVORK5CYII=", "base64");
const accounts = [];
const spottingIds = [];
const uploads = [];

const get = (path, cookie) => fetch(`${app}${path}`, {
  headers: cookie ? { Cookie: cookie } : undefined,
  redirect: "manual",
  signal: AbortSignal.timeout(5_000),
});

async function account() {
  const credentials = { email: `${randomUUID()}@example.test`, password: randomUUID() };
  const { data, error } = await admin.auth.admin.createUser({
    ...credentials, email_confirm: true, user_metadata: { display_name: "Map private account fixture" },
  });
  assert.ok(data.user && !error, "Could not create the local map fixture account.");
  accounts.push(data.user.id);
  const cookies = new Map();
  const auth = createServerClient(env.supabase.url, env.supabase.publishableKey, {
    cookieOptions: { name: "sb-max-finder-version-a-auth-token" },
    cookies: {
      getAll: () => Array.from(cookies, ([name, value]) => ({ name, value })),
      setAll: changes => changes.forEach(({ name, value }) => cookies.set(name, value)),
    },
  });
  assert.equal((await auth.auth.signInWithPassword(credentials)).error, null);
  return { id: data.user.id, cookie: Array.from(cookies, ([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; ") };
}
const mapRequest = params => get(`/api/map?${new URLSearchParams(params)}`);
async function pins(params = {}) {
  const response = await mapRequest({ ...viewport, ...params });
  assert.equal(response.status, 200, `Map request failed for ${JSON.stringify(params)}`);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const data = await response.json();
  assert.deepEqual(Object.keys(data).sort(), ["reports", "spottings"]);
  return data;
}

function expectPins(data, reports, spottings) {
  for (const [actual, expected] of [[data.reports, reports], [data.spottings, spottings]]) {
    assert.deepEqual(actual.map(pin => pin.id).sort(), expected.map(row => row.id).sort());
  }
}

async function upload(bucket, path) {
  const { error } = await admin.storage.from(bucket).upload(path, pixel, { contentType: "image/png" });
  assert.equal(error, null);
  uploads.push({ bucket, path });
}

try {
  for (const params of [
    {}, { ...viewport, minLat: 2 }, { ...viewport, timeRangeDays: "any" }, { ...viewport, radiusMiles: 1 },
  ]) assert.equal((await mapRequest(params)).status, 400);
  expectPins(await pins(lookup), [], []);

  const owner = await account();
  const viewer = await account();
  const ownerId = owner.id;
  const [clock] = await db.$queryRaw`select statement_timestamp() as now`;
  const recent = new Date(clock.now.getTime() - 3_600_000);
  const makeReport = (details = {}) => ({
    id: randomUUID(), ownerId, species: "Cat", breed: "Domestic Short Hair",
    petName: "Map fixture", weightRange: "Unknown", description: "Public identifying marks fixture",
    contactMethod: "email", contactEmail: "map-private@example.test", contactInstructions: "Private contact fixture",
    latitude: 0.004, longitude: center.centerLongitude, locationLabel: "Fixture park", lastSeenAt: recent,
    ...details,
  });
  const makeSpotting = (details = {}) => {
    const id = randomUUID();
    spottingIds.push(id);
    return {
      id, species: "Cat", breed: "Domestic Short Hair", latitude: 0.004, longitude: center.centerLongitude,
      locationLabel: "Fixture park", spottedAt: recent, photoPath: `${id}/fixture.png`, ...details,
    };
  };
  const report = makeReport({
    latitude: 0.009876543210987654, longitude: -145.25000000001234,
    photoPath: `${ownerId}/${randomUUID()}.png`, photoPositionX: 65, photoZoom: 150,
  });
  const spotting = makeSpotting({ spottedAt: new Date(recent.getTime() + 1000) });
  await upload("lost-pet-images", report.photoPath);
  await upload("spotting-images", spotting.photoPath);
  await db.lostPetReport.create({ data: report });
  expectPins(await pins(lookup), [report], []);
  await db.spotting.create({ data: spotting });
  const dog = makeReport({ species: "Dog" });
  const differentBreed = makeSpotting({ breed: "Tabby" });
  const found = makeReport({ status: "FOUND" });
  const removed = makeReport({ status: "REMOVED" });
  await db.lostPetReport.createMany({ data: [dog, found, removed] });
  await db.spotting.create({ data: differentBreed });

  const both = await pins(lookup);
  expectPins(both, [report], [spotting]);
  expectPins(await pins({ ...lookup, activityType: "lost" }), [report], []);
  expectPins(await pins({ ...lookup, activityType: "spotted" }), [], [spotting]);
  expectPins(await pins({ ...lookup, species: "Dog" }), [dog], []);
  expectPins(await pins({ ...lookup, breed: "TABBY" }), [], [differentBreed]);
  expectPins(await pins({ ...lookup, breed: "%" }), [], []);
  expectPins(await pins({ ...lookup, minLat: 0.004, maxLat: 0.005 }), [], [spotting]);
  expectPins(await pins({ ...lookup, centerLongitude: -145.5 }), [], []);

  const [pin] = both.reports;
  assert.deepEqual(pin, {
    id: report.id, type: "lost", name: report.petName, species: report.species, breed: report.breed,
    locationLabel: report.locationLabel, timestamp: report.lastSeenAt.toISOString(),
    position: [report.latitude, report.longitude],
    imageUrl: `/api/map/reports/${report.id}/photo`, photoFraming: { x: 65, y: 50, zoom: 150 },
  });
  assert.deepEqual(both.spottings[0], {
    id: spotting.id, type: "spotted", name: "", species: spotting.species, breed: spotting.breed,
    locationLabel: spotting.locationLabel, timestamp: spotting.spottedAt.toISOString(),
    position: [spotting.latitude, spotting.longitude],
    imageUrl: `/spottings/${spotting.id}/photo`, photoFraming: { x: 50, y: 50, zoom: 100 },
  });
  for (const url of [pin.imageUrl, both.spottings[0].imageUrl]) {
    const image = await get(url);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/png");
    assert.equal(image.headers.get("x-content-type-options"), "nosniff");
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), pixel);
  }
  assert.equal((await get(`/lost-pets/reports/${report.id}/photo`)).status, 404);
  assert.equal((await get(`/api/map/reports/${dog.id}/photo`)).status, 404);
  assert.notEqual((await fetch(`${env.supabase.url}/storage/v1/object/public/lost-pet-images/${report.photoPath}`)).status, 200);
  const detailUrl = `/lost-pets/reports/${report.id}`;
  const detail = await get(detailUrl);
  assert.equal(detail.status, 200);
  const detailHtml = await detail.text();
  for (const visible of [report.petName, report.locationLabel, report.description, pin.imageUrl, "Back to map"]) {
    assert.ok(detailHtml.includes(visible), `Report detail omitted ${visible}.`);
  }
  const prompt = "Sign in to see how to contact the owner.";
  for (const hidden of [report.contactEmail, report.contactInstructions, report.photoPath, ownerId, "Email owner", "Message owner"]) {
    assert.ok(!detailHtml.includes(hidden), "A guest report response exposed private data.");
  }
  assert.ok(detailHtml.includes(prompt));
  const emailDetail = await get(detailUrl, viewer.cookie);
  assert.equal(emailDetail.status, 200);
  assert.match(emailDetail.headers.get("cache-control") ?? "", /\bno-store\b/);
  const emailHtml = await emailDetail.text();
  assert.ok(emailHtml.includes(`mailto:${report.contactEmail}`));
  assert.ok(emailHtml.includes(report.contactInstructions));
  assert.doesNotMatch(emailHtml, /Message owner/);

  const ownerDetail = await get(detailUrl, owner.cookie);
  assert.equal(ownerDetail.status, 307);
  assert.equal(new URL(ownerDetail.headers.get("location"), app).pathname, `${detailUrl}/edit`);

  const readOnlyUrl = `${detailUrl}?view=details`;
  const ownerReadOnly = await get(readOnlyUrl, owner.cookie);
  assert.equal(ownerReadOnly.status, 200);
  const ownerReadOnlyHtml = await ownerReadOnly.text();
  assert.ok(ownerReadOnlyHtml.includes(report.petName));
  assert.ok(ownerReadOnlyHtml.includes(`href="${detailUrl}/edit"`));
  assert.doesNotMatch(ownerReadOnlyHtml, /Email owner|Message owner/);
  const guestReadOnly = await get(readOnlyUrl);
  assert.equal(guestReadOnly.status, 200);
  const guestReadOnlyHtml = await guestReadOnly.text();
  assert.ok(guestReadOnlyHtml.includes(prompt));
  assert.ok(!guestReadOnlyHtml.includes(report.contactEmail));
  const viewerReadOnly = await get(readOnlyUrl, viewer.cookie);
  assert.equal(viewerReadOnly.status, 200);
  assert.ok(!(await viewerReadOnly.text()).includes(`href="${detailUrl}/edit"`));

  await db.lostPetReport.update({ where: { id: report.id }, data: { contactMethod: "in_app", contactEmail: null } });
  const guestInApp = await (await get(detailUrl)).text();
  assert.ok(guestInApp.includes(prompt));
  assert.doesNotMatch(guestInApp, /mailto:|Message owner|Private contact fixture/);
  const viewerInApp = await (await get(detailUrl, viewer.cookie)).text();
  assert.match(viewerInApp, /Message owner/);
  assert.ok(viewerInApp.includes(report.contactInstructions));
  assert.doesNotMatch(viewerInApp, /mailto:/);
  const spottingPage = await get(`/spottings/${spotting.id}`, viewer.cookie);
  assert.equal(spottingPage.status, 200);
  const spottingHtml = await spottingPage.text();
  assert.ok(spottingHtml.includes(spotting.locationLabel) && spottingHtml.includes("Back to map"));
  assert.ok(!spottingHtml.includes(prompt));
  assert.doesNotMatch(spottingHtml, /mailto:|Email owner|Message owner/);
  const returnKey = randomUUID();
  assert.ok((await (await get(`${detailUrl}?map=${returnKey}`)).text()).includes(`/?map=${returnKey}`));
  assert.doesNotMatch(await (await get(`${detailUrl}?map=https://example.test`)).text(), /href="\/\?map=/);

  const thresholds = [1, 7, 30].flatMap(days => [-20_000, 20_000].map(offset => {
    const time = new Date(clock.now.getTime() - days * 86_400_000 + offset);
    const details = { breed: "Time threshold" };
    return { days, offset, r: makeReport({ ...details, lastSeenAt: time }), s: makeSpotting({ ...details, spottedAt: time }) };
  }));
  const future = new Date(clock.now.getTime() + 86_400_000);
  await db.lostPetReport.createMany({ data: [...thresholds.map(item => item.r), makeReport({ breed: "Time threshold", lastSeenAt: future })] });
  await db.spotting.createMany({ data: [...thresholds.map(item => item.s), makeSpotting({ breed: "Time threshold", spottedAt: future })] });
  for (const range of [1, 7, 30, null]) {
    const candidates = thresholds.filter(row => row.days < (range ?? 30) ||
      (row.days === (range ?? 30) && row.offset > 0));
    expectPins(await pins({ breed: "Time threshold", ...(range === null ? {} : { timeRangeDays: range }) }),
      candidates.map(row => row.r), candidates.map(row => row.s));
  }

  // North-south distance on a meridian is linear in latitude. Use it to choose exact circle edges.
  const milesPerDegree = 3958.8 * Math.PI / 180;
  const radii = [1, 5, 10, 25, 37, 50];
  const edges = radii.flatMap(miles => [-1e-8, 0, 1e-8].map(offset => {
    const details = { breed: "Radius threshold", latitude: miles / milesPerDegree + offset };
    return { miles, offset, r: makeReport(details), s: makeSpotting(details) };
  }));
  await db.lostPetReport.createMany({ data: edges.map(row => row.r) });
  await db.spotting.createMany({ data: edges.map(row => row.s) });
  for (const radiusMiles of radii) {
    const expected = edges.filter(row => row.miles < radiusMiles || (row.miles === radiusMiles && row.offset <= 0));
    expectPins(await pins({ ...center, breed: "Radius threshold", radiusMiles }), expected.map(row => row.r), expected.map(row => row.s));
  }
  const diagonal = makeReport({ breed: "Diagonal fixture", latitude: 0.012, longitude: center.centerLongitude + 0.012 });
  await db.lostPetReport.create({ data: diagonal });
  expectPins(await pins({ ...center, breed: "Diagonal", radiusMiles: 1 }), [], []);
  expectPins(await pins({ ...center, breed: "Diagonal", radiusMiles: 5 }), [diagonal], []);

  const datelineReport = makeReport({ longitude: 179.99, breed: "Dateline fixture" });
  const datelineSpotting = makeSpotting({ longitude: -179.99, breed: "Dateline fixture" });
  const middle = makeSpotting({ longitude: 0, breed: "Dateline fixture" });
  await db.lostPetReport.create({ data: datelineReport });
  await db.spotting.createMany({ data: [datelineSpotting, middle] });
  const wrapped = { minLng: 179.9, maxLng: -179.9, breed: "Dateline" };
  expectPins(await pins(wrapped), [datelineReport], [datelineSpotting]);
  expectPins(await pins({ ...wrapped, centerLatitude: 0, centerLongitude: 179.99, radiusMiles: 1 }), [datelineReport], []);
  expectPins(await pins({ ...wrapped, centerLatitude: 0, centerLongitude: 179.99, radiusMiles: 5 }), [datelineReport], [datelineSpotting]);

  for (const status of ["FOUND", "REMOVED"]) {
    await db.lostPetReport.update({ where: { id: report.id }, data: { status } });
    expectPins(await pins(lookup), [], [spotting]);
    assert.equal((await get(pin.imageUrl)).status, 404);
    assert.equal((await get(detailUrl)).status, 404);
    assert.equal((await get(detailUrl, viewer.cookie)).status, 404);
    assert.equal((await get(detailUrl, owner.cookie)).status, status === "FOUND" ? 307 : 404);
  }
  console.log("Map and detail checks passed: filters, radius and viewport edges, gated photos, guest contact privacy, authenticated contact, and owner routing.");
} finally {
  if (spottingIds.length) await db.spotting.deleteMany({ where: { id: { in: spottingIds } } });
  const cleanup = await Promise.allSettled(uploads.map(({ bucket, path }) => admin.storage.from(bucket).remove([path])));
  const deleted = await Promise.all(accounts.map(id => admin.auth.admin.deleteUser(id)));
  await db.$disconnect();
  assert.ok(deleted.every(result => !result.error) && cleanup.every(result => result.status === "fulfilled" && !result.value.error),
    "Local map fixture cleanup failed.");
}
