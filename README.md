# Max Finder Version A

Version A is a replacement for the reference app, not a drop-in upgrade.
It uses a different schema and runs separately from the reference app in
Preview. Explore, FAQ, and
Spotting pages are public. Create an account with a display name, then sign in to edit
it on the Account page.
Signed-in users can submit a lost pet report from Explore and edit it on Account.
Explore pins open read-only lost report and Spotting details with a pinned
map. Lost report contact information is reserved for signed-in viewers.

## Start locally

Use Node 24 and npm. On macOS, start Colima with
`colima start --profile maxfinder-local`. On Windows, start Docker Desktop
with Linux containers and use its `desktop-linux` context. The setup script
selects the local Docker context for your platform.

```sh
npm ci
npm run db:start
npm run dev
```

Open [the local app](http://127.0.0.1:3041). In another terminal run
`npm run smoke:local` to check the app, Prisma, Supabase Auth, and Storage.
`npm run db:start` applies pending local migrations and writes an ignored
`.env.local`. It refuses to overwrite a file with mismatched settings.
If you have a `.env.local` from the reference app, save it in a private
location outside the checkout before starting Version A. On Windows, use a
filesystem that supports Windows file permissions, such as NTFS. The script
creates `.env.local` with access limited to the current account and checks
those permissions on later starts. If the A02 stack is still running, stop
it before starting it again to load the new Auth configuration.

Version A's Supabase project uses API port `55321`, PostgreSQL port `55322`,
and local mail port `55324`. Its Docker network binds them to loopback,
separately from the reference app.
The setup creates private Storage buckets for smoke tests, lost pet report
photos, and spotting photos. It does not seed user data.
Use a test email for sign-up, then open the confirmation link from the
[local mail inbox](http://127.0.0.1:55324) in the same browser that signed up.
Use `127.0.0.1`, not `localhost`, so the browser can match the link to the
signup session.
Use `npm run db:stop` to stop only this stack.

For a local production build, stop `dev` before running:

```sh
npm run lint
npm run lint:boundaries
npm run typecheck
npm test
npm run db:validate
npm run build
npm start
```

Run `npm run smoke:local` against that process too. `/api/health` reports
database availability without returning connection details.

### Submit a lost pet report

Sign in and choose **Report lost pet** on Explore. In **Pet Details**, add a
JPEG, PNG, or WebP photo up to 4 MB. Estimated weight and description are
optional. In **Last Seen**, choose the date, time, and location. Placing or
moving a pin opens the public-address confirmation. A selected map pin works
without an address when the geocoder is unavailable. In **Contact**, choose
**Email** to provide a contact email, then submit to open the report details.
**Next Step** and **Previous Step** keep your entries during the form.
**Return Home** takes you to Explore without saving.

### Edit your reports

Open **Account** and choose a card under **Your lost pet reports**. Edit the
saved details, last-seen date and location, or contact method. The saved
photo already satisfies the photo requirement. After choosing a replacement,
use **Keep original image** to return to the saved photo. Older reports
without a saved photo need one before you can save edits.
New photos start centered. Click the photo preview to open the crop
editor, then zoom and drag to choose what appears in the 16:9 frame.
**Apply crop** updates the preview. The Account card shows that crop
after you save the report, and the original file stays unchanged.

At the top of the edit page, **Mark found** records when the pet was
marked found and replaces the edit form with the pet’s name, photo (if one
was saved), and status. Found reports can no longer be edited. The separate
Explore sharing prompt is optional. Choose
**Not now** or dismiss it to keep the report found without giving permission
to feature it. **Share on Explore** adds the saved photo and pet details to
**Reunited pets** below the map. Contact fields stay private. Swipe or focus the
carousel and use the arrow keys to see more cards.
**Delete Report** on the edit and found pages removes the report from
Explore and keeps it in Account history. Status changes use the last saved
version of the report.
With the local app running, `npm run test:report-status` checks owner-only
transitions, reunion visibility, stale edits, and match ranking on saved
reports using temporary local fixtures.

### Try the shared date and location fields

Open [the local preview](http://127.0.0.1:3041/dev/location-date). It shows
what the fields submit without saving a report. The initial map center,
including a permission-based device location, is not a selected pin.

Use the map’s +/− buttons, pinch, or focus the map and scroll to zoom. For
**Use current location**, allow location access in your browser and turn on
device Location Services. If the embedded preview times out, open the same
local URL in your usual browser. Device location works independently of
address lookup.

Search is submit-only. Confirm that it’s a public place, then use **Search
address** and choose a result. Placing a pin or using device location does not
send coordinates to the geocoder. For a public pin, confirm it and use **Look
up pin address**. The map separately loads OpenFreeMap vector tiles built from OpenStreetMap data.

Set `GEOCODING_URL` to the origin of a Nominatim-compatible server to enable
these lookups. For local tests, use a fixture at `http://127.0.0.1:<port>` or an
approved HTTPS instance. Production can use the free public
`https://nominatim.openstreetmap.org` service. The approved Preview pilot can
also use it with server-only `PUBLIC_NOMINATIM_PREVIEW_PILOT=1`. Only one hosted
Version A environment may use this service at a time. Disable all public-service
Preview deployments before enabling it in Production. It’s for a low-volume
public-place pilot, not private locations or autocomplete. Read the
[usage policy](https://operations.osmfoundation.org/policies/nominatim/)
and [later considerations](docs/later-considerations.md) before enabling it.

### Report a spotting

Choose **Report spotting** on Explore without signing in. Add a photo
using the same formats, size limit, and crop editor as a lost pet report.
Choose a species, set the observation time, and select a pin explicitly.
Placing or moving a pin opens the public-address confirmation.
A successful submission opens a public page with the photo and observation.
Failed submissions keep the details, selected photo, and crop.

Unlike a lost pet report, publishing a spotting requires a confirmed public
pin and a verified address. The server checks the exact coordinates through
the same geocoder, reuses a matching cached result for up to an hour, and
ignores the submitted address label. The pin itself does not move.
`npm run db:start` adds the local `SUPABASE_SECRET_KEY` to the ignored
`.env.local` for the server-only photo storage calls. For hosted
environments use the matching project's secret key, never a public variable.

If a hosted project's Storage rejects its modern secret key, set the server-only
`SUPABASE_SERVICE_ROLE_KEY` to that project's legacy service-role JWT. This
explicit compatibility setting takes precedence for server photo operations
only. It rejects non-service roles, another project's JWT, and local use.
Storage verifies the signature. Never expose either credential to the browser.

### Browse Explore

Explore starts with a one-mile radius around your device when permitted,
or around New York City otherwise. Use the radius slider to choose from
1 to 50 miles. Click the map, drag the search pin, or select **Use current
location** to move the search center immediately, without a confirmation
dialog. Address lookup is optional. Select **Confirm public address & search**
or **Confirm public pin address** to confirm public input and perform the lookup. Moving the
search pin does not automatically request an address.

Use **Advanced filters** above the map to combine activity, time, species,
and breed. Hover over, focus, or tap a pin to show its preview on the map.
Press Enter on a focused pin to reach its detail link.

**Back to map** from a preview's detail page restores the search location,
radius, filters, zoom, center, pitch, and bearing in the same browser tab. Explore starts in flat, north-up 2D mode. Use the 3D control to tilt the map and display building extrusions at closer zoom levels. Switch back to 2D to restore a flat, north-up view. A direct detail link
without a saved view returns to the default Explore map. The detail URL
does not contain the search location.

An active lost report shows the pet's identifying details, last-seen
location and time, and any photo. Owners go to their report's edit view.
Other signed-in viewers see only the contact method and instructions the
owner chose for that report, never the account email by default.
Signed-out viewers see the same sign-in prompt for either contact method.
Spotting details never display contact information.

### Open a private thread

Sign in and open someone else’s active lost report. If the owner uses
in-app contact, **Message owner** creates a thread or reopens the one you
already share for that report. The owner and finder can each find it under
**Messages**, labeled with the pet name and the other person’s display name.
Both participants can send and reply with text. An open, visible thread
checks for updates every five seconds and refreshes when you return to the
tab, without clearing a draft. When the owner marks the report found, removes
it, or switches to email, the thread stays in Messages, but no new messages
can be sent.

Run `npm run test:messages` against the local preview to check thread
creation, duplicate clicks, participant-only history, and sends racing
with report closure in local PostgreSQL.

### Possible Spotting matches

Guests, signed-in viewers, and owners editing an active report can see up to
30 possible matches, best first. Same-species Spottings qualify if they were
observed within 25 miles of the last-seen pin, from the last-seen time through
the next 30 days. Future observations are excluded. Ranking favors nearby
Spottings soon after last seen, with boosts for the same breed, shared
description words, and closer estimated weight ranges. Missing traits give
no boost; a weight difference never excludes a Spotting.

Each result shows the distance, timing, and traits behind its rank, and
opens the full Spotting. Saving an edit refreshes the list on the same
report. Found and removed reports no longer show matches.

### Public map API

`GET /api/map` requires `minLat`, `maxLat`, `minLng`, and `maxLng`.
Bounds include their edges. A west longitude greater than the east
longitude means the viewport crosses the antimeridian.

- `activityType`: `all` (default), `lost`, or `spotted`.
- `species`: `Dog` or `Cat`. `breed` is a case-insensitive substring.
- `timeRangeDays`: `1`, `7`, or `30` (default). Uses the last-seen or
  observation time, not the time the record was created.
- `centerLatitude`, `centerLongitude`, and `radiusMiles` are optional as
  a group. Choose a whole number from `1` to `50` miles. Results must be within
  both the viewport and the radius when supplied.

The response contains `reports` and `spottings`, with pin coordinates
in `[latitude, longitude]` order. It omits contact, account, and storage
details. Photo URLs go through the app; lost report previews are readable
only while the report is `LOST`. Invalid requests return `400`. An empty
result is `200` with empty arrays; a database failure returns `503`.
Run `npm run test:map` with the local app started to check the API and
detail-page contact visibility against temporary local fixtures.

## Deployment environments

See [release acceptance](docs/release-acceptance.md) for the local browser
journey and the separate Vercel Preview gate.

| App | Supabase project |
| --- | --- |
| Local `dev` or `start` | Local Supabase on loopback via Colima or Docker Desktop |
| Vercel Preview | Hosted development project |
| Vercel Production | Separate production project |

For Vercel deployments, expose Vercel's system variables so the app
can read `VERCEL_ENV`. Set both `SUPABASE_PREVIEW_PROJECT_REF` and
`SUPABASE_PRODUCTION_PROJECT_REF` to the same respective non-secret project
refs in both Vercel environments. Set the matching project API URL,
publishable key, and base64-encoded PostgreSQL CA certificate in each.
Set `PREVIEW_DATABASE_URL` only in Preview and `DATABASE_URL` only in
Production. Both are server-only transaction pooler URLs on port `6543`
without query parameters. Preview never falls back to `DATABASE_URL`.
Local development still uses `DATABASE_URL` on loopback.
Vercel Development is not supported.

For email confirmation, enable it in each Supabase project and set that
project's Auth Site URL to the app's canonical HTTPS URL ending in
`/auth/confirm`. Sign-up and confirmation must use the same host.

Wrong stage/endpoint pairs fail when loading the Next config and before Prisma
connects. Supply credentials from the matching project; key format validation
does not check credentials against a hosted service. Hosted settings are
covered by offline tests. CI builds with placeholder loopback settings
and does not connect to either hosted Supabase project.

Vercel builds pull requests as Preview. Use the stable Preview hostname
in [release acceptance](docs/release-acceptance.md) for signup and email
confirmation. Do not merge into `main` until the Production data migration
and rollback have been approved separately.

Prisma is the application database client. Versioned Supabase SQL migrations
will own the application schema as features add tables; do not use Prisma
Migrate.
