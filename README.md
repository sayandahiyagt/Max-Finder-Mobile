# Max Finder Mobile

Max Finder Mobile helps people find lost dogs and cats. Owners publish lost pet reports, and neighbors can browse the map and report sightings, called Spottings. It runs in a web browser on phones and computers. There is no app-store download.

## Version 1.0

This is the first public release of Max Finder Mobile. If you have a link from the project team, open it in your browser. Otherwise, the installation guide shows you how to run a copy on your computer. A public hosted rollout has not been confirmed.

| Document | Use it to |
| --- | --- |
| [Installation guide](docs/installation-guide.md) | Download, install, run, or deploy Max Finder. |
| [Release notes](docs/release-notes.md) | See the features in Version 1.0, the bugs fixed during development, and the known limitations. |
| [Detailed design document, Version 2 (PDF)](docs/Max_Finder_Detailed_Design_V2_Final.pdf) | Read the architecture, data model, workflow diagrams, and screen designs. |

## What you can do

### Browse the map and find possible matches

- Open **Explore** without signing in. The map starts with a one-mile radius around your device if you allow location access, or around New York City otherwise. Move the search point by clicking or dragging, or use **Use current location**. Select **Confirm public address & search** to look up a public place. Set a radius of 1 to 50 miles, and use **Advanced filters** to narrow by activity, time, species, or breed.
- Hover over, tap, or focus a pin to open its preview. Open the detail page to see the photo, location, and time. **Back to map** restores your search, filters, and camera perspective in the same browser tab. Use the 3D control to tilt the map and display buildings at closer zoom levels, or return to flat, north-up 2D mode. A search point is never saved as a report pin.
- An active lost report lists up to 30 possible matches and explains their order. Eligible Spottings are of the same species, within 25 miles, and observed in the 30 days starting when the pet was last seen. Observations closer to the last-seen place and time rank higher, with breed, description, and estimated weight considered when available. A match is a lead, not an identification.

### Report a lost pet or a Spotting

- To report your pet, sign up with an email address and display name, confirm your email, and sign in. Choose **Report lost pet**. The form takes you through **Pet Details**, **Last Seen**, and **Contact**. Add a photo, choose the last-seen time and pin, and decide whether people should contact you by email or in the app. Description and estimated weight are optional. You can submit a lost report with a pin even if address lookup fails.
- If you see a pet that may be lost, choose **Report spotting** without signing in. Add a photo, species, and the observation date and time. Select a pin and confirm it is a public place. A Spotting needs a verified address; the address check does not move your pin. After publishing, you can share the detail page, which contains no reporter contact information.
- Both forms accept JPEG, PNG, or WebP photos up to 4 MB. Open the photo preview to zoom and crop, then select **Apply crop**. The app keeps the original photo unchanged.

### Manage your account and reports

In **Account**, you can edit your display name and find your lost reports. Open a report to edit its details, location, or contact choice. You can keep the saved photo or replace it. Saving an active report refreshes its possible matches.

Choose **Mark found** when your pet returns. The report leaves the active map and becomes read-only. Choose **Share on Explore** to show the pet's photo and details under **Reunited pets**, or **Not now** to keep the reunion off Explore. Contact information is never shown in the carousel. **Delete Report** removes the report from Explore but keeps it in your account history.

### Contact an owner

Sign in and open an active lost report. You'll see the contact method its owner selected, not the owner's account email. If the owner accepts in-app messages, **Message owner** opens a private text thread for that report. Both participants can find it in **Messages**. The thread checks for updates while open and keeps your draft. If the report is found, removed, or switched to email contact, both participants can still read the history but cannot send more messages.

The **FAQ** has advice for reporting and staying safe, plus contacts for Atlanta-area shelters.

## Known issues and limits

- **Hosted signup is limited to team inboxes with the default mail service.** A site maintainer must configure custom email delivery and test it with a non-team inbox before opening signup to the public.
- **A Spotting cannot publish without a verified public address.** Try again shortly if address lookup is busy. If no public address can be verified, you can still publish a lost report using its pin, but not a Spotting.
- **Address lookup is for public places only.** The low-volume public lookup service has no autocomplete and can be unavailable. Don't enter home addresses or personal information. OpenFreeMap vector tiles, built from OpenStreetMap data, load separately from address lookup.
- **A lost report without a saved photo needs one before you can save edits.** A fresh local installation starts without sample accounts or reports.

The [release notes](docs/release-notes.md#known-issues-and-limitations) list the open dependency findings and [features not included in 1.0](docs/release-notes.md#deferred-work).

## Bugs fixed during development

Before shipping 1.0, we fixed report pins being cleared after a failed address lookup, map pins shifting or map images disappearing during zoom, and message threads opening after a report closed. We also fixed invalid edits to found reports, reunion display problems, and issues with hosted setup and local installation. See the [full list of development fixes](docs/release-notes.md#bugs-fixed-during-development).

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
