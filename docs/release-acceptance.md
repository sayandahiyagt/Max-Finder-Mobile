# Maintainer release acceptance

This is a technical checklist and record of pre-release testing for Version 1.0. It does not certify a live deployment.

## Local result: passed

On 2026-11-28, the app at `9fa3d1b` passed the journey below in Chromium
against `next start`, local Supabase, and the local Atlanta geocoder.
The browser denied location permission and fell back to New York City.
The invalid upload left no published record. Both pin types opened,
and Back to map restored the filters. Saving only the report description
reversed the top two matches without a reload. Both participants saw the
same two messages after the report became read-only. Only the report with
consent showed a reunion and a public photo.

All 39 unit tests and the lint, type, build, Prisma, smoke, map, lifecycle,
and messaging checks passed. All 11 migrations applied to a fresh local
Supabase database. The replay verified the Auth triggers, RLS, client
grants, private buckets, and that no users were seeded. The browser
accounts, reports, Spottings, and media were removed after the run.

## Reproduce the local run

Use the [local setup](installation-guide.md#install-and-run-locally) and Node 24. Use a configured
local geocoder with coverage for the test locations. Run `npm run lint`,
`npm run lint:boundaries`, `npm run typecheck`, `npm test`, `npm run db:validate`,
and `npm run build`.
Start the built app with `npm start`, then run `npm run smoke:local`,
`npm run test:map`, `npm run test:report-status`, and `npm run test:messages`.
The unit suite uses `node:test`.

Use temporary data and three different accounts, one each for the report
owner, finder, and unrelated viewer. Do not use real pet or contact data.

1. As a signed-out visitor, deny device location. Confirm Explore still
   works. Publish two dog Spottings within a mile of each other, with the
   same observation time. Give one the description “White paws and crooked
   tail” and the other “Brown ears and long nose.” Use the same unique test
   prefix in their breeds so you can filter out unrelated pins. First try
   a file named `.png` that is not a PNG. Check that nothing was published
   and that the form retained the description, time, pin, and selected file.
   Replace the invalid file. If address verification is busy with a valid
   photo selected, wait briefly and submit again with the same selection.
2. As the owner, submit a dog report with a photo, the first Spotting's
   description, and a last-seen time before both observations. Choose
   in-app contact and verify that submission opens the report details. Use
   the test breed prefix with a different breed from
   either Spotting, so the description controls their order.
3. Back as a visitor, click the Explore map and drag its search pin. Verify
   both actions move the search center without a dialog or geocoding request.
   Use current location and verify that only browser location permission is
   needed. Check that address lookup requires an explicit public-place confirmation
   through the lookup button, without a separate checkbox or dialog. Verify
   that typing, pressing Enter in the address field, or moving the pin does
   not independently trigger geocoding.
   Verify that lost report creation, editing, and spotting still show their
   public-address confirmation dialogs. Search for the public place. Choose a five-mile
   radius and filter by the last 24 hours, dog, and the breed prefix. Open
   a Spotting from its pin, then return and check the search, radius,
   and filters.
   Open the lost report from its pin. The first Spotting should rank
   higher. The direct report URL should work and omit contact details
   while signed out. The Spotting should have no contact section.
4. In separate browser sessions, open the same thread as the finder and
   the owner. Type a draft as the owner and send a message as the finder.
   The owner should see it on the next five-second check, without reloading
   or losing the draft. Send another message while the owner's tab is hidden
   and check that it appears when they return to the tab. Reply as the owner.
   Edit only the report description to match the
   second Spotting. Saving should put it first without changing the
   report ID or the messages in the same thread.
5. Mark the report found and choose **Share on Explore**. Mark a second
   report found and choose **Not now**. Neither should remain on the
   active map. Only the shared report and photo should be public under
   **Reunited pets**. With the finder still in the thread, verify that it
   becomes read-only without a reload. Both participants should still see
   the same history without a composer. A visitor opening the
   thread directly should be sent to sign-in. The unrelated signed-in
   user should get `404` for the thread and the report edit URL.

## Vercel Preview gate

Run this separately after approval. A local pass does not authorize a
push, deployment, hosted database write, or production cutover.

1. Confirm the Preview Supabase project is the intended hosted development
   project, distinct from Production. Compare its migration history to the
   versioned SQL before applying anything. If the existing schema does not match
   the migration history, stop and review the differences before applying
   changes. Do not import local fixtures or apply the local seed.
2. On a stable HTTPS Preview hostname, verify `VERCEL_ENV=preview`, the
   matching API URL, publishable and server-only secret keys, and the
   port `6543` pooler URL in `PREVIEW_DATABASE_URL` with the matching CA.
   Leave `DATABASE_URL` unset in Preview. Keep Production credentials out
   of the Preview environment. Configure and verify an approved,
   reachable HTTPS geocoder. The approved public Nominatim Preview pilot requires
   `PUBLIC_NOMINATIM_PREVIEW_PILOT=1`, the existing consent/cache/rate controls,
   and no Production use of public Nominatim at the same time. Disable or remove
   all public-service Preview deployments before enabling it in Production.
3. Set the Preview Auth Site URL to that same hostname with `/auth/confirm`.
   With a test inbox, register, receive and follow the confirmation link
   in the same browser, then sign out and back in. Check that the account
   is created once and that the app, Auth, and Storage all use the Preview
   project. Verify `/api/health` and the photo routes without exposing
   credentials or making the buckets public.
4. Repeat the browser journey above with temporary Preview data. Check
   the image and private URL responses as different viewers and verify
   Preview geocoding, including an address not cached in that project.
   Record the Preview URL, commit, checks run, and any failures. Remove
   only the fixtures created for this run.

Keep the current app live. Replacing it requires a separate, approved plan
for moving accounts, reports, and media; validating the result; and rolling
back without losing writes. Do not infer reunion consent for legacy reports.

## Hosted Preview result

On 2026-11-29, the team approved rebuilding the Preview project's development
database and Storage. The existing schema, data, and all seven Storage objects
were backed up in protected local files outside this checkout. The team then
replaced the development schema, accounts, and buckets. At the time of the
check, all 11 migrations were recorded, the CLI dry run reported no pending
migrations, both photo buckets were private, and application tables used RLS
with no direct client-role table privileges. Production was not changed.

The team also approved the public Nominatim Preview pilot described above.
The explicit opt-in is covered by tests. Development Storage rejected the
modern server key with `Invalid Compact JWS`; the matching legacy service-role
JWT worked. The server-only compatibility setting is documented in the
[installation guide](installation-guide.md#deploy-on-vercel).

The source based on `091a451` plus the local Preview changes passed lint, type
checking, all 46 unit tests, Prisma validation, and the build under Node 24.
A Vercel upload dry run excluded credentials and generated artifacts. The first
hosted build rejected the old `DATABASE_URL`. Updating the Preview-only secret
to the development transaction pooler resolved the failure.

[The Preview site](https://max-finder-version-a-preview.vercel.app) required
Vercel Authentication. The [hosted deployment](https://vercel.com/sayandahiya-5476/max-finder-mobile/8C7PBvtAy9eXk5hWL2dm7E9vbfEq)
passed 36 HTTP assertions for database health, map results, private media and
contact fields, and owner/participant access. The browser checks covered
live public-place geocoding, sign-in and sign-out, invalid photo rejection,
lost report creation with a photo, and signed-out Spotting publication with a
verified address and photo. Marking a report found removed its active pin.
After separate sharing consent, its reunion photo was visible and both
participants still had read-only access to their thread. Temporary test
accounts, records, and photos were removed.

The Auth Site URL is the Preview hostname plus `/auth/confirm`, and email
confirmation is required. The project owner verified delivery, email
confirmation, and sign-in after signing out with a project-team inbox.
The default Supabase sender remains restricted to project-team addresses.
Configure custom SMTP before inviting other testers. No production deployment
or merge was made.

## MapLibre / OpenFreeMap migration — local verification

On 2026-12-10, the local `feature/maplibre-openfreemap` branch based on
`b99a4ae` replaced Leaflet with MapLibre GL JS 6.21.0 and OpenFreeMap.

Verified against the production build, isolated local Supabase, and the
local Atlanta geocoder:

- Native vector rendering, provider attribution, optional 3D perspective,
  and responsive desktop and mobile layout.
- Explore radius queries, marker dragging, keyboard previews, focus-gated
  wheel zoom, and Back to map camera restoration.
- Explicit address lookup without automatic geocoding on typing or Enter.
- Spotting consent, confirmed and rejected marker drags, and reverse lookup.
- Authenticated lost report creation, hidden-step restoration, and editing.
- TypeScript, ESLint, module boundaries, Prisma validation, production build,
  local smoke, map, report lifecycle, and messaging integration checks.
- 62 unit tests passed; one Windows-specific test was skipped on macOS.

The temporary authenticated browser fixtures were removed. No hosted database
changes, deployment, push, or merge were performed.

Application source increased from 5,007 to 5,069 lines. The production
JavaScript chunks increased from approximately 877 KB to 1.81 MB, plus a
524 KB module worker (151 KB gzip). Aggregate CSS increased from 28 KB to
161 KB. These are generated asset sizes, not per-page transfer measurements.
The preliminary production build measurement improved from 4.92 to 3.58
seconds; this does not establish improved interactive rendering performance.

The dependency audit retained the two pre-existing transitive findings:
critical `cross-spawn` and low-severity `minimatch`. Remediate these separately.

Desktop, 3D, mobile, creation and editing screenshots were captured. Automated
Chromium checks passed; visual inspection and physical mobile-device gesture
performance require separate confirmation before hosted release approval.
