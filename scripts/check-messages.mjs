import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { readEnvironment } from "../src/lib/environment.ts";

const env = readEnvironment();
assert.equal(env.stage, "local");
const key = process.env.SUPABASE_SECRET_KEY;
assert.ok(key?.startsWith("sb_secret_"), "Run npm run db:start first.");
const admin = createClient(env.supabase.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const db = new PrismaClient({ adapter: new PrismaPg(env.pool) });
const app = "http://127.0.0.1:3041";
const accounts = [];
const spottingIds = [];
const photos = admin.storage.from("lost-pet-images");
const uploads = [];
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1uoAAAAASUVORK5CYII=", "base64");

async function createAccount(displayName) {
  const credentials = { email: `${randomUUID()}@example.test`, password: randomUUID() };
  const { data, error } = await admin.auth.admin.createUser({
    ...credentials, email_confirm: true, user_metadata: { display_name: displayName },
  });
  assert.ok(data.user && !error, "Could not create local fixture account.");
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
  return {
    id: data.user.id, email: credentials.email, displayName,
    cookie: Array.from(cookies, ([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; "),
  };
}

const request = (path, viewer, body) => fetch(`${app}${path}`, {
  headers: { ...(viewer ? { Cookie: viewer.cookie } : {}), ...(body ? { Origin: app } : {}) },
  ...(body ? { method: "POST", body } : {}),
  redirect: "manual", signal: AbortSignal.timeout(8_000),
});

function serverForm(html, marker) {
  const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/g)?.find(block => block.includes(marker));
  assert.ok(form, `Missing form for ${marker}.`);
  const fields = Array.from(form.matchAll(/<input\b[^>]*>/g), ([tag]) => {
    const name = tag.match(/\bname="([^"]*)"/)?.[1];
    const value = tag.match(/\bvalue="([^"]*)"/)?.[1] ?? "";
    return [name, value.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&")];
  }).filter(([name]) => name?.startsWith("$ACTION"));
  assert.ok(fields.length, "Missing server action.");
  return values => {
    const body = new FormData();
    for (const [name, value] of fields) body.append(name, value);
    for (const [name, value] of Object.entries(values)) body.set(name, value);
    return body;
  };
}

async function threadLocation(response) {
  assert.equal(response.status, 303);
  const location = response.headers.get("location");
  assert.ok(location);
  const { pathname } = new URL(location, app);
  assert.match(pathname, /^\/messages\/[0-9a-f-]{36}$/);
  await response.text();
  return pathname;
}

const threadLinks = html => Array.from(html.matchAll(/<a [^>]*href="(\/messages\/[0-9a-f-]{36})"/g), ([, href]) => href);
const spottingLinks = html => Array.from(html.matchAll(/<a [^>]*href="\/spottings\/([0-9a-f-]{36})"/g), ([, id]) => id);

async function history(path, viewer) {
  const page = await request(path, viewer);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("cache-control"), /private.*no-store|no-store.*private/);
  return page.text();
}

async function matchesChangeOnEdit(report, owner, finder, thread, firstText, secondText) {
  const editPath = `/lost-pets/reports/${report.id}/edit`;
  const fixture = words => {
    const id = randomUUID();
    spottingIds.push(id);
    return {
      id, species: report.species, latitude: report.latitude, longitude: report.longitude,
      spottedAt: new Date("2025-01-01T16:00Z"), description: words, locationLabel: "Synthetic public park",
      photoPath: `${id}/thread-fixture.png`,
    };
  };
  const original = fixture("White paws and crooked tail");
  const revised = fixture("Black ears and gray muzzle");
  await db.spotting.createMany({ data: [original, revised] });
  const before = await (await request(editPath, owner)).text();
  assert.equal(spottingLinks(before)[0], original.id);
  const edit = serverForm(before, 'name="petName"');
  const fields = {
    reportId: report.id, petName: report.petName, species: report.species, weightRange: report.weightRange,
    description: revised.description, latitude: report.latitude, longitude: report.longitude,
    lastSeenAt: "2025-01-01T12:00", lastSeenAtTimezoneOffset: "0", contactMethod: "in_app",
  };
  const saved = await request(editPath, owner, edit(fields));
  assert.equal(saved.status, 200);
  const changed = await saved.text();
  assert.match(changed, /Your report changes were saved/);
  assert.equal(spottingLinks(changed)[0], revised.id);
  const finderHistory = await history(thread, finder);
  assert.ok(finderHistory.includes(firstText) && finderHistory.includes(secondText));
  assert.ok(threadLinks(await (await request("/messages", finder)).text()).includes(thread));
  return { editPath, edit, fields, status: serverForm(before, 'value="found"') };
}

try {
  assert.equal((await request("/api/health")).status, 200, "Start the local app on port 3041 first.");
  const owner = await createAccount("Thread fixture owner");
  const finder = await createAccount("Thread fixture finder");
  const other = await createAccount("Thread fixture other finder");
  const makeReport = (petName, changes = {}) => db.lostPetReport.create({ data: {
    id: randomUUID(), ownerId: owner.id, petName, species: "Dog", weightRange: "Unknown",
    description: "White paws and crooked tail", latitude: 38.89, longitude: -77.03,
    lastSeenAt: new Date("2025-01-01T12:00Z"), contactMethod: "in_app", ...changes,
  } });
  const firstId = randomUUID();
  const photoPath = `${owner.id}/${firstId}/fixture.png`;
  assert.equal((await photos.upload(photoPath, pixel, { contentType: "image/png" })).error, null);
  uploads.push(photoPath);
  const first = await makeReport("Thread fixture Scout", { id: firstId, photoPath });
  const second = await makeReport("Thread fixture Clover");
  const email = await makeReport("Thread fixture Email", { contactMethod: "email", contactEmail: "report-only@example.test" });
  const found = await makeReport("Thread fixture Found", { status: "FOUND", foundAt: new Date() });
  const removed = await makeReport("Thread fixture Removed", { status: "REMOVED", removedAt: new Date() });
  const reportPath = ({ id }) => `/lost-pets/reports/${id}`;
  const publicFirst = reportPath(first);
  const inbox = viewer => request("/messages", viewer);
  const ownerView = await request(publicFirst, owner);
  assert.equal(ownerView.status, 307);
  assert.equal(new URL(ownerView.headers.get("location"), app).pathname, `${publicFirst}/edit`);
  assert.doesNotMatch(await (await request(`${publicFirst}/edit`, owner)).text(), /Message owner/);
  const guestHtml = await (await request(publicFirst)).text();
  assert.match(guestHtml, /Sign in to see how to contact the owner/);
  assert.doesNotMatch(guestHtml, /Message owner|href="\/messages"/);
  const emailHtml = await (await request(reportPath(email), finder)).text();
  assert.match(emailHtml, /Email owner/);
  assert.doesNotMatch(emailHtml, /Message owner/);
  const form = serverForm(await (await request(publicFirst, finder)).text(), "Message owner");
  const start = (viewer, report = first) => request(publicFirst, viewer, form({ reportId: report.id }));

  for (const report of [email, found, removed, { id: randomUUID() }, { id: "not-a-uuid" }]) {
    const blocked = await start(finder, report);
    assert.equal(blocked.status, 200);
    assert.match(await blocked.text(), /This report can no longer start an in-app thread/);
  }
  const unsigned = await start(undefined);
  assert.equal(unsigned.status, 303);
  assert.equal(new URL(unsigned.headers.get("location"), app).pathname, "/sign-in");
  const self = await start(owner);
  assert.equal(self.status, 307);
  assert.equal(new URL(self.headers.get("location"), app).pathname, `${publicFirst}/edit`);
  await self.text();
  assert.match(await (await inbox(finder)).text(), /No threads yet/);
  assert.match(await (await inbox(owner)).text(), /No threads yet/);

  const opened = await Promise.all(Array.from({ length: 6 }, () => start(finder).then(threadLocation)));
  assert.ok(opened.every(path => path === opened[0]), "Concurrent opens must return the same thread.");
  const [thread] = opened;
  assert.equal(await threadLocation(await start(finder)), thread);
  const samePair = await threadLocation(await start(finder, second));
  const sameReport = await threadLocation(await start(other));
  assert.equal(new Set([thread, samePair, sameReport]).size, 3);

  const guestInbox = await inbox(undefined);
  assert.equal(guestInbox.status, 307);
  assert.equal(new URL(guestInbox.headers.get("location"), app).pathname, "/sign-in");
  const guestThread = await request(thread);
  assert.equal(guestThread.status, 307);
  assert.equal(new URL(guestThread.headers.get("location"), app).pathname, "/sign-in");
  assert.equal((await request(thread, other)).status, 404);
  assert.equal((await request(`/messages/${randomUUID()}`, other)).status, 404);
  assert.equal((await request("/messages/not-a-uuid", finder)).status, 404);
  for (const [viewer, paths, otherName] of [
    [finder, [thread, samePair], owner.displayName],
    [owner, [thread, samePair, sameReport], finder.displayName],
    [other, [sameReport], owner.displayName],
  ]) {
    const response = await inbox(viewer);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /private.*no-store|no-store.*private/);
    const html = await response.text();
    assert.deepEqual(threadLinks(html).sort(), paths.sort());
    assert.ok(html.includes(first.petName) && html.includes(otherName));
    assert.ok([owner, finder, other].every(account => !html.includes(account.email)));
  }
  for (const [viewer, otherName] of [[finder, owner.displayName], [owner, finder.displayName]]) {
    const response = await request(thread, viewer);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(first.petName) && html.includes(otherName));
    assert.match(html, /No messages yet/);
  }

  const write = serverForm(await history(thread, finder), 'name="content"');
  const send = (viewer, content, path = thread) =>
    request(path, viewer, write({ conversationId: path.split("/").at(-1), content, senderId: owner.id }));
  const blank = await send(finder, " \t\n ");
  assert.equal(blank.status, 200);
  assert.match(await blank.text(), /Write a message before sending/);
  const oversized = await send(finder, "x".repeat(2001));
  assert.match(await oversized.text(), /2,000 characters or fewer/);
  assert.match(await history(thread, finder), /No messages yet/);
  const forbidden = "Unauthorized message fixture";
  assert.equal((await send(other, forbidden)).status, 404);
  assert.equal((await send(undefined, forbidden)).status, 303);
  const firstText = "I saw a dog near the bench.";
  const secondText = "Thanks, I will look by the bench.";
  const firstSend = await send(finder, `  ${firstText}  `);
  assert.equal(firstSend.status, 200);
  const added = await firstSend.text();
  assert.ok(added.includes(firstText));
  assert.match(added, /thread-bubble thread-sent[\s\S]*?>You</);
  const ownerHistory = await history(thread, owner);
  assert.ok(ownerHistory.includes(firstText));
  assert.match(ownerHistory, /thread-bubble thread-received[\s\S]*?>Thread fixture finder</);
  assert.equal((await send(owner, secondText)).status, 200);
  for (const viewer of [finder, owner]) {
    const html = await history(thread, viewer);
    assert.ok(html.indexOf(firstText) >= 0 && html.indexOf(secondText) > html.indexOf(firstText));
    assert.ok(!html.includes(forbidden));
  }
  const outsiderThread = await request(thread, other);
  assert.equal(outsiderThread.status, 404);
  assert.doesNotMatch(await outsiderThread.text(), /near the bench|look by the bench/);
  const separateHistory = await history(sameReport, other);
  assert.ok(!separateHistory.includes(firstText) && !separateHistory.includes(secondText));
  const multiline = "Line\n".repeat(397) + "<title>fixture!";
  assert.equal(multiline.length, 2000);
  const longSend = await send(other, multiline, sameReport);
  assert.equal(longSend.status, 200);
  const longHistory = await history(sameReport, owner);
  assert.ok(longHistory.includes(multiline.replace("<title>", "&lt;title&gt;")));
  assert.ok(!longHistory.includes("<title>fixture!"));
  const { editPath, edit, fields, status } = await matchesChangeOnEdit(first, owner, finder, thread, firstText, secondText);

  const verifyClosed = async (path, report, reason, originalText, publicStatus) => {
    const lateText = "Too late to add this message.";
    const late = await send(finder, lateText, path);
    assert.equal(late.status, 200);
    assert.match(await late.text(), /This thread is read-only/);
    const blocked = await start(finder, report);
    assert.equal(blocked.status, publicStatus);
    if (publicStatus === 200) assert.match(await blocked.text(), /This report can no longer start an in-app thread/);
    else await blocked.text();
    for (const viewer of [finder, owner]) {
      const html = await history(path, viewer);
      assert.ok(html.includes(originalText) && !html.includes(lateText) && html.includes(reason));
      assert.doesNotMatch(html, /<textarea|>Send<\/button>/);
    }
  };
  const emailEdit = await request(editPath, owner, edit({
    ...fields, contactMethod: "email", contactEmail: "report-only@example.test",
  }));
  assert.match(await emailEdit.text(), /Your report changes were saved/);
  await verifyClosed(thread, first, "switched this report to email", firstText, 200);
  assert.equal((await request(editPath, owner, status({ reportId: first.id, intent: "remove" }))).status, 303);
  await verifyClosed(thread, first, "removed this report", secondText, 404);

  const savedBeforeRace = "Saved before the pet was found.";
  assert.equal((await send(finder, savedBeforeRace, samePair)).status, 200);
  const racedText = "This racing message must not be saved.";
  let racingSend;
  await db.$transaction(async tx => {
    // Hold the actual report update uncommitted on a separate PostgreSQL connection.
    await tx.lostPetReport.update({ where: { id: second.id }, data: { status: "FOUND", foundAt: new Date() } });
    racingSend = send(finder, racedText, samePair);
    racingSend.catch(() => {}); // The response is awaited after releasing the lock.
    const deadline = Date.now() + 3_000;
    while (Date.now() < deadline) {
      const [{ blocked }] = await tx.$queryRaw`
        select exists(select 1 from pg_stat_activity
          where pg_backend_pid() = any(pg_blocking_pids(pid))) as blocked
      `;
      if (blocked) return;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.fail("The concurrent send did not wait for the report update.");
  });
  const raced = await racingSend;
  assert.match(await raced.text(), /This thread is read-only/);
  assert.ok(!(await history(samePair, owner)).includes(racedText));
  await verifyClosed(samePair, second, "marked found", savedBeforeRace, 404);
  assert.deepEqual(threadLinks(await (await inbox(finder)).text()).sort(), [thread, samePair].sort());
  console.log("Messages passed: concurrent reuse, private history, reply and sender identity, ranking after edit, terminal guards, and the PostgreSQL send-vs-Found race.");
} finally {
  if (spottingIds.length) await db.spotting.deleteMany({ where: { id: { in: spottingIds } } });
  const cleanup = await Promise.allSettled([
    ...accounts.map(id => admin.auth.admin.deleteUser(id)),
    ...(uploads.length ? [photos.remove(uploads)] : []),
  ]);
  await db.$disconnect();
  assert.ok(cleanup.every(result => result.status === "fulfilled" && !result.value.error), "Local test account cleanup failed.");
}
