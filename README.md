# Max Finder Mobile

Max Finder Mobile helps people find lost dogs and cats. Owners publish lost pet reports, and neighbors can browse the map and report sightings, called Spottings. It runs in a web browser on phones and computers. There is no app-store download.

## Customer handoff: Version 1.0

**Version 1.0 (Version A)** is the first customer delivery release. Version A replaces the earlier reference app in the repository and uses a different database schema. It is not an in-place upgrade. [Release acceptance](docs/release-acceptance.md) records local and authenticated Preview checks. It does not confirm a Production cutover or migration of existing accounts, reports, and photos.

| Document | Use it to |
| --- | --- |
| [Installation guide](docs/installation-guide.md) | Download, install, run, or deploy Max Finder. |
| [Release notes](docs/release-notes.md) | See what shipped, which bugs were fixed during development, and what is still open. |
| [Detailed design document, Version 2 (PDF)](docs/Max_Finder_Detailed_Design_V2_Final.pdf) | Read the architecture, data model, workflow diagrams, and screen designs. |
| [Release acceptance](docs/release-acceptance.md) | Review the recorded checks and follow the handoff test plan. |
| [Pilot limitations and deferred work](docs/later-considerations.md) | Review the geocoder rules and the plan for opening hosted signup. |

The [authenticated Preview](https://max-finder-version-a-preview.vercel.app) requires Vercel access. Use that hostname for both signup and confirmation if you have access. To try the app without a hosted account, follow the [local install](docs/installation-guide.md#install-and-run-locally).

## What you can do

| Feature | How it works |
| --- | --- |
| Explore | Browse active lost reports and Spottings without an account. Use device location or choose a search point manually. If location is unavailable, the map starts in New York City. Set a radius of 1 to 50 miles and filter by activity type, time, species, and breed. Open details from a pin preview. **Back to map** restores the view and filters in the same tab. |
| Public-place lookup | Search for a public address or check the nearby address of a pin after confirming it is a public place. Device location and the Explore search point do not become report pins. |
| Accounts | Sign up with an email and display name, confirm the email, and sign in. Edit the display name or view report history in **Account**. |
| Lost pet reports | Select **Report lost pet** after signing in. The three-step form collects a pet photo, pet details, a last-seen time and pin, and a contact choice. Description and estimated weight are optional. A lost report can use a pin without an address. Owners can return to **Account** to edit active reports, mark a pet found, or remove a report from Explore. Removal does not erase the account history. |
| Spottings | Select **Report spotting** without signing in. Add a photo, species, observation time, and a pin with a verified public-place address. The server checks the address without moving the pin. A published Spotting has a shareable detail page without reporter contact information. |
| Photos | Use a JPEG, PNG, or WebP photo up to 4 MB. Click the preview to crop it. The saved crop changes how the photo displays without changing the original file. An existing lost report photo can be kept or replaced when editing. |
| Possible matches | Lost reports show up to 30 possible Spottings. The app ranks same-species observations within 25 miles and the 30 days after the last-seen time. It uses distance, time, breed, description words, and estimated weight, when available. Matches explain why they ranked and are suggestions, not identifications. |
| Owner contact | A signed-in viewer can use the email address listed on the report or start an in-app message, depending on the owner's choice. Guests don't see contact details. The app does not use the account email as public contact information. |
| Private messages | Owners and finders can send text in a shared thread. Open threads check for updates every five seconds while visible and refresh on return to the tab. When a report is found, removed, or switched to email contact, the thread remains readable by both participants but stops accepting new messages. |
| Reunions | Marking a pet found takes its report off the active map. Owners can separately consent to show the pet and photo in **Reunited pets**. Contact information does not appear in the carousel. |
| FAQ and community resources | Read reporting and safety guidance and find Atlanta-area shelter contacts. |

## Known issues and limits

- **Hosted signup is team-only with the default sender.** Supabase sends confirmation email only to project-team addresses in this configuration. Configure custom SMTP with a verified sending domain and test a non-team inbox before inviting the public.
- **A Spotting may fail to publish if address verification is busy, unavailable, or returns no street-level address.** Try again shortly if busy. If there is no address, verify that the selected pin is at a mapped public place. Lost reports can still use the selected pin without an address.
- **Public Nominatim is for a low-volume pilot.** It allows one upstream request per second across the app. Lookups are manual, with no autocomplete or private-address lookup. Never submit home addresses or personal information to the geocoder. OpenStreetMap tiles are separate requests and can also be unavailable.
- **An older lost report without a photo cannot be edited until you add one.** A fresh local install has no sample accounts or reports. Use temporary test records to exercise the map and matching.
- **The dependency audit has open findings.** Review the Windows tooling and lint tooling advisories before Production cutover. [Audit details](docs/release-notes.md#known-issues-and-limitations)
- **Not in Version 1.0:** native apps, separate Pet Profile pages, an administrator interface, image-assisted matching or photo autofill, a Mapbox basemap, or report creation and details inside map panels. The app uses standalone pages and rule-based matching. See the [tracked backlog and operational gaps](docs/release-notes.md#deferred-work).

## Bugs fixed during development

- A failed address lookup no longer clears a selected report pin. Spotting publication still requires an address. [Report form fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/eeff9d7d89934d26807dc439452165ec2455fb2b)
- Found reports no longer accept edits from stale forms. Message threads check the report's current status before opening or accepting new messages. [Conversation race fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/43)
- Map zoom and pin alignment were corrected. Open threads now update without a manual reload. [Version A changes](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/58)
- Preview database configuration now requires a Preview-only URL and the matching project's certificate. The team found a compatibility setting for a hosted Storage key that would not work. [Hosted database fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/45) · [Storage acceptance record](docs/release-acceptance.md#hosted-preview-result)
- The local setup supports Docker Desktop on Windows as well as Colima on macOS. Release development also fixed earlier type-check and CI configuration failures and patched dependencies. [Report and setup changes](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/59) · [Dependency patch](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/9f42560)
- The earlier reference app had failed address searches, broken reunion details and photos, and missing migration history. These were addressed during development. Version A replaces that implementation. [Reference app fixes](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/34)

See the [full development fix history](docs/release-notes.md#bugs-fixed-during-development) for details and links.

## Browse the source

- [`src/app`](src/app): pages, forms, and HTTP routes.
- [`src/components`](src/components): map, photo editor, and other shared controls.
- [`src/lib`](src/lib): server operations, access checks, matching, and shared helpers.
- [`prisma/schema.prisma`](prisma/schema.prisma) and [`supabase/migrations`](supabase/migrations): the data model and versioned SQL.
- [`tests`](tests) and [`scripts`](scripts): unit tests, local setup, and checks for the running app.

### Public map API

`GET /api/map` requires `minLat`, `maxLat`, `minLng`, and `maxLng`. Bounds include their edges. A west longitude greater than the east longitude crosses the antimeridian.

- `activityType`: `all` (default), `lost`, or `spotted`.
- `species`: `Dog` or `Cat`. `breed` is a case-insensitive substring.
- `timeRangeDays`: `1`, `7`, or `30` (default). Uses the last-seen or observation time, not the creation time.
- `centerLatitude`, `centerLongitude`, and `radiusMiles`: optional as a group. The radius is a whole number from `1` to `50`. Results must be in both the viewport and the radius.

The response contains `reports` and `spottings` with `[latitude, longitude]` coordinates. It leaves out contact, account, and storage details. Photo URLs go through the app. Lost-report map photos are available only while a report is active. Invalid input returns `400`, an empty result returns `200` with empty arrays, and database failure returns `503`.
