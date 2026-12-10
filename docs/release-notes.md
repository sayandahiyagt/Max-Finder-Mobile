# Max Finder Mobile release notes

[README](../README.md) · [Installation guide](installation-guide.md) · [Detailed design (PDF)](Max_Finder_Detailed_Design_V2_Final.pdf)

## Version 1.0

This is the first public release of Max Finder Mobile. The features and limits below describe what is available in 1.0. The bug fixes are from development before the first release.

### Features

- **Explore without signing in.** Browse active lost pet reports and Spottings. Move the search point manually, use your device location, or look up a public place. Set a search radius and filter by activity, time, species, or breed. Switch between flat 2D vector rendering and an optional interactive 3D perspective. Open a pin's preview and detail page, then return to the same map view.
- **Create and manage an account.** Sign up with an email address and display name, confirm the email, and sign in. Edit your display name and see your own reports in **Account**.
- **Report a lost pet.** Use the three-step form to add a photo, pet details, the last-seen time and pin, and either in-app contact or a report-specific email address. A pin alone is enough when an address cannot be found. Edit an active report, mark it found, or remove it from Explore. Your account keeps the report history.
- **Publish a Spotting as a guest.** Add a photo, observation time, species, and a verified public-place pin. Share the resulting detail page without publishing contact information. Both report forms let you crop photos without changing the original upload.
- **Find possible matches.** An active lost report ranks nearby, same-species Spottings by timing, distance, and any available breed, description, or weight details. Each suggestion shows why it ranked. Saving an active report refreshes its matches.
- **Contact an owner.** Only signed-in viewers can use the contact method the owner selected. If they use in-app contact, the owner and finder can exchange private text messages. An open thread refreshes automatically. If the report closes or switches to email, both participants can still read the thread.
- **Share a reunion by choice.** Marking a pet found hides the active pin. A separate consent step can put the photo and pet details in **Reunited pets** without showing contact information.
- **Get recovery guidance.** The FAQ covers reporting, contacting owners, staying safe, and Atlanta-area shelters.

### Bugs fixed during development

| Area | What changed |
| --- | --- |
| Address lookup and report pins | We fixed address searches that returned an error even when there were simply no results. A failed lookup no longer clears the selected pin. Forms also guard repeat submissions and ignore results from lookups that have been replaced. [Location search issue](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/28) · [Pin fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/eeff9d7d89934d26807dc439452165ec2455fb2b) |
| Map and location picker | We corrected misaligned pins, a distorted radius during zoom, and disappearing map images. Manual pin selection remains available if device location fails. [Map and location changes](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/58) |
| Reports and reunions | We stopped stale edit forms from changing a report after it was marked found. Users can save a report with no description, and the form accepts the saved photo when editing. We also fixed missing details and broken photos on reunion cards during development. [Report forms](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/59) · [Reunion issue](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/20) |
| Message threads | A thread could open while its report was closing. The app now checks that the report accepts messages as part of opening a thread. Open threads also refresh without dropping an unsent draft. [Thread fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/43) · [Automatic refresh](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/681ec1b) |
| Hosted setup | We fixed database connection failures in the hosted test site and kept its database settings separate from the live site's settings. We also found a setting that restores photo uploads and reads when the hosted Storage service rejects the default server key. [Database fix](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/45) · [Connection settings](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/c99a2c7) · [Photo setup](installation-guide.md#deploy-on-vercel) |
| Local installation and build | We fixed missing database setup steps, support for Docker Desktop on Windows, and issues running the automated build checks. The release also includes patches for Next.js and a dependency used by Prisma. [Database setup fixes](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/34) · [Windows setup](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/59) · [Dependency patch](https://github.com/sayandahiyagt/Max-Finder-Mobile/commit/9f42560) |

### Known issues and limitations

| What customers may notice | What to do |
| --- | --- |
| **Public hosted signup is not ready with the default mail sender.** Email confirmation is required, but Supabase's default sender only delivers to team addresses. | Restrict signup to team members during the pilot. Configure custom SMTP with a verified sending domain before inviting the public, then test signup, confirmation, and sign-in with a non-team inbox. |
| **Address lookup can be slow, busy, unavailable, or find no street-level address.** The public Nominatim pilot shares one upstream request per second across the app. Matching lookup results, including empty results, are cached for one hour. | Use only public locations. Retry briefly after a busy response. If the provider has no result, verify the selected location before using a different mapped public point. If no address can be verified, a Spotting cannot publish. An owner can still submit a lost report using its pin. |
| **Location permission or map tiles may be unavailable.** Device location is optional, and OpenFreeMap vector tiles are a separate service from address lookup. | If device location is denied, move the search center or choose a pin manually. If tiles do not load, check network access to OpenFreeMap. |
| **Reports without a saved photo cannot be saved through the edit form.** | Add a supported photo before saving changes. |
| **Fresh local installs have no sample accounts or reports.** | Create temporary records to try the map, matching, and reunions. Do not copy live user data into a test installation. |
| **Open dependency advisories.** A clean Node 24 install reported one critical finding for transitive `cross-spawn` on Windows and one low finding for `minimatch` in lint tooling. The audit does not establish that a public app route is affected. | Review the [Windows advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) and [lint dependency advisory](https://github.com/advisories/GHSA-3924-r96c-gp9w). Update and retest the affected tooling before approving Production cutover. |

See the [pilot ledger](later-considerations.md) for geocoder policy, hosted email limitations, and options after the pilot.

### Deferred work

- **Public hosting.** The [live site setup](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/41) remains open. Checks on the hosted test site do not confirm a live rollout.
- **Administrative tools and app scope.** There is no [administrator interface](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/25), CSV export, fixed schedule for deleting stored records, standalone pet profile page, or native mobile app. Removing a report hides it from Explore without erasing it. A fresh install does not include the requested [sample dataset](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/24).
- **Image analysis.** [Image-assisted Spotting ranking](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/51), [Spotting field autofill](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/23), and [lost report photo autofill](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/33) are not included. Release 1.0 uses text and report attributes, not photo similarity.
- **Map panels and basemap.** The app uses MapLibre GL JS with OpenFreeMap vector tiles and separate forms and detail pages. The proposed [map panels](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/52) for viewing and submitting reports, a [report pin placed from Explore](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/56), and a [dark Mapbox basemap](https://github.com/sayandahiyagt/Max-Finder-Mobile/issues/53) are not included.
- **Geocoding after the pilot.** Private address lookup, autocomplete, and higher-volume geocoding need a different provider and a policy review. Do not extend the shared public Nominatim pilot to cover them.

### Verification at handoff

Local and restricted hosted testing covered report publishing, filtering, matching, contact privacy, private messages, and reunions. The [release checks](https://github.com/sayandahiyagt/Max-Finder-Mobile/pull/59) record 56 passing unit tests with one Windows-specific test skipped on macOS, plus local checks against the running app. A public hosted rollout has not been verified.
