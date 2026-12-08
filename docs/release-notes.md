# Max Finder Mobile release notes

[README](../README.md) · [Installation guide](installation-guide.md) · [Detailed design (PDF)](Max_Finder_Detailed_Design_V2_Final.pdf)

## Version 1.0 (Version A)

This is the first customer delivery release. These notes cover the Version A source on `main` through the [report and Spotting update](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/59). The earlier reference app was a development predecessor, not a prior release covered by this handoff.

### New in Version 1.0

- **Explore the recovery map without signing in.** Browse active lost pet reports and Spottings, search by location and radius, and filter by activity, time, species, or breed. Open report details from a pin and return to the same map view.
- **Publish and manage a lost pet report.** Confirm your email to create a report with a photo, last-seen pin and time, and either in-app contact or a report-specific email address. Edit active reports, mark a pet found, or remove a report from the map. Find your reports and edit your display name in **Account**.
- **Publish a Spotting as a guest.** Add a photo, observation time, and verified public-place pin. Lost reports and Spottings share a photo crop editor that preserves the original upload.
- **Find possible matches.** Active reports rank nearby, same-species Spottings by timing, distance, and any available traits. Each suggestion explains its rank. Saving an active report refreshes its matches.
- **Contact an owner.** Only signed-in viewers see the contact option the owner selected. Owners and finders can continue a private text thread, with automatic refresh while it is open. Participants can read the history after a thread closes.
- **Share a reunion by choice.** Marking a pet found hides the active pin. A separate consent step can put the saved pet photo and details in **Reunited pets** without showing contact information.
- **Get recovery guidance.** The FAQ covers reporting, contacting owners, staying safe, and Atlanta-area shelter resources.

### Bugs fixed during development

| Area | What changed |
| --- | --- |
| Selected pins and address lookup | A failed or empty reverse lookup no longer clears a pin selected for a lost report. A Spotting still needs a verified address. The report forms also guard repeat submissions and discard superseded lookups. [Pin fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/eeff9d7d89934d26807dc439452165ec2455fb2b), [Version A import](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/58) |
| Explore map and location picker | Fixed misaligned activity dots, jitter and radius distortion during zoom, and disappearing picker tiles. Device location failure leaves a usable map. [Version A import](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/58) |
| Report editing | Found reports now show a read-only summary instead of the edit form. Stale edits are rejected. The saved photo is easier to see and can be kept when editing. Descriptions can be left blank in the form and database. [Recorded lifecycle checks](release-acceptance.md#local-result-passed), [form and schema update](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/59) |
| Message threads | Fixed the development bug that could open a thread as its report was being resolved. Thread creation now checks eligibility in the same transaction. Visible threads refresh without dropping a draft. Closed threads keep history but block sends. [Reported race](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/42), [fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/43), [automatic refresh](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/681ec1b) |
| Hosted database configuration | Fixed the Preview connection setup, including encoded pooler usernames. Preview now requires its own URL and does not fall back to a Production setting. Hosted connections verify the matching Supabase CA. [Hosted database fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/45), [encoded usernames](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/8aff81c), [separate Preview URL](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/c99a2c7) |
| Preview photo storage | The hosted development project rejected the modern server key with `Invalid Compact JWS` during acceptance. The matching legacy service-role key worked as a server-only compatibility setting. [Recorded Preview result](release-acceptance.md#hosted-preview-result), [setup](installation-guide.md#deploy-on-vercel) |
| Local setup and build | Added support for Docker Desktop's Linux container context and private `.env.local` permissions on Windows. CI generates route types before type checking and builds with local placeholders. Next.js and Prisma's transitive Effect dependency were patched during release development. [Windows setup changes](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/59), [CI changes](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/58), [dependency patch](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/9f42560) |

#### Earlier reference app fixes

The reference app had broken location searches, success stories that rendered incorrect or missing details and photos on the deployed site, and an incomplete Supabase migration history. The team repaired those, added repeatable local seed data for that app, and added display-name save feedback. [Development fixes](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/34) · [Location search issue](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/28) · [Success stories issue](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/20)

The reference app also had a [type-check failure](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/58458f8), a [Jest CI configuration failure](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/f2abecf), and a [shared development database setup issue](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/35). Version A uses `node:test` and deliberately keeps local, Preview, and Production databases separate. The old seed, schema, and API contracts do not carry over.

### Known issues and limitations

| What customers may notice | What to do |
| --- | --- |
| **Public hosted signup is not ready with the default mail sender.** Email confirmation is required, but Supabase's default sender only delivers to team addresses. | Restrict signup to team members during the pilot. Configure custom SMTP with a verified sending domain before inviting the public, then test signup, confirmation, and sign-in with a non-team inbox. |
| **Address lookup can be slow, busy, unavailable, or find no street-level address.** The public Nominatim pilot shares one upstream request per second across the app. Matching lookup results, including empty results, are cached for one hour. | Use only public locations. Retry briefly after a busy response. If the provider has no result, verify the selected location before using a different mapped public point. If no address can be verified, a Spotting cannot publish. An owner can still submit a lost report using its pin. |
| **Location permission or map tiles may be unavailable.** Device location is optional, and OpenStreetMap tiles are a separate service from address lookup. | If device location is denied, move the search center or choose a pin manually. If tiles do not load, check network access to OpenStreetMap. |
| **Old reports without photos cannot be saved through the edit form.** | Add a supported photo before saving changes. |
| **Fresh local installs have no sample accounts or reports.** | Create temporary records to try the map, matching, and reunions. Do not reuse reference app seed data or copy Production data into development. |
| **Open dependency advisories.** A clean Node 24 install reported one critical finding for transitive `cross-spawn` on Windows and one low finding for `minimatch` in lint tooling. The audit does not establish that a public app route is affected. | Review the [Windows advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) and [lint dependency advisory](https://github.com/advisories/GHSA-3924-r96c-gp9w). Update and retest the affected tooling before approving Production cutover. |

See the [pilot ledger](later-considerations.md) for geocoder policy, hosted email limitations, and options after the pilot.

### Deferred work

- **Production cutover and legacy data.** The [Production setup issue](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/41) remains open. The recorded Preview migration is not evidence of a Production migration. Accounts, reports, and media require a separate migration and rollback plan. Existing pets must not be assumed to have reunion consent.
- **Earlier app and administrative tools.** Version A does not include standalone Pet Profile pages, reference app API compatibility, an [administrator interface](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/25), CSV export, a fixed retention schedule, or a native mobile app. Removing a report hides it from Explore rather than physically deleting it. The fresh install does not include the requested [sample dataset](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/24).
- **Image analysis.** [Image-assisted Spotting ranking](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/51), [Spotting field autofill](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/23), and [lost report photo autofill](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/33) are not included. Release 1.0 uses text and report attributes, not photo similarity.
- **Map redesign.** The proposed [map-first panels](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/52) for previewing and submitting reports, a separate [reportable pin on Explore](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/56), and a [dark Mapbox basemap](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/53) are not shipped. Standalone pages and the OpenStreetMap basemap remain. The [older refactor issue](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/40) is still open, but Version A already centers on device location with permission, caps the matching distance, and does not use separate Pet Profile pages.
- **Geocoding after the pilot.** Private address lookup, autocomplete, and higher-volume geocoding need a different provider and a policy review. Do not extend the shared public Nominatim pilot to cover them.

### Verification at handoff

The [acceptance record](release-acceptance.md) preserves the local browser journey and earlier authenticated Preview results, including report publishing, filtering, matching, contact privacy, private threads, and reunions. The later [report and Spotting update](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/59) records Node 24 checks, 56 passing unit tests with one Windows-specific test skipped on macOS, and local integration checks. These are records of those runs, not verification of a Production deployment.
