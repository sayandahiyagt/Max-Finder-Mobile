# Later considerations

## Public Nominatim is for the Version A pilot

Start with the free [public Nominatim service](https://operations.osmfoundation.org/policies/nominatim/)
for occasional, user-triggered lookups of public places. Keep Max Finder on
Vercel and Supabase; there is no separate geocoder to host for this pilot.

| Limitation | What it means for Max Finder |
| --- | --- |
| No autocomplete, periodic, or bulk lookups | In Explore, the lookup buttons combine public-place confirmation and the explicit lookup action. Report forms retain their confirmation dialogs. Typing, panning the map, and moving the Explore search pin or using device location in Explore do not trigger geocoding. |
| At most one upstream request per second across the entire app, not per user or server | Search, pin lookup, and spotting verification share a PostgreSQL limit. Results (including no matches) are cached for one hour. Uncached requests can be rejected as busy. Use the public URL in only one hosted Version A environment at a time; separate databases have separate counters. |
| No personal or confidential input | Address lookup sends confirmed search text or pin coordinates to OpenStreetMap Nominatim during the public-service pilot. Do not send home addresses or personal information. Ask users to confirm a public place before sending text or pin coordinates. This is a user declaration, not independent detection of private locations. A lost pet report can save its pin without a lookup. A spotting can only publish with a confirmed public pin and a verified address. OpenFreeMap vector tiles are a separate external request and reveal the approximate area shown. Report records, contact information, and geocoding search text are not included in tile requests. |
| Reverse lookup returns a nearby mapped address, not proof of an exact street address | Use a street-level label, preserve the submitted pin, and expect gaps in coverage. A missing label or an outage blocks new spottings, but not pin-only lost pet reports. |
| No uptime guarantee, and policy or access can change | Keep the provider behind the server-only `GEOCODING_URL`, send an identifying User-Agent, and display OpenStreetMap attribution. Review the ODbL terms before redistributing any collected geocoder data. |

The approved Preview pilot may set `PUBLIC_NOMINATIM_PREVIEW_PILOT=1` with the
public `GEOCODING_URL`. Local development still cannot use the public service.
Before enabling public Nominatim in Production, disable or remove every Preview
deployment that uses it, including old deployment URLs. Removing the pilot flag
from project settings alone does not update existing deployments.

Before launch, recheck the policy and verify the hosted flows with public
landmarks. Monitor busy responses and errors without logging query text or
pin coordinates. Share the above limits with the client at the Version A
handoff. Revisit the provider before enabling private address lookup,
autocomplete, or sustained traffic, or if geocoder outages block too many
spottings.

## Alternatives after the pilot

- **Private regional Photon:** supports autocomplete and reverse lookup.
  Run it as a separate Java service with a persistent index. Neither Vercel
  Hobby nor Supabase Edge Functions can host it. A free VM may suit a regional
  trial; verify capacity and uptime before relying on it.
- **Managed geocoder:** compare coverage, price, uptime, autocomplete and
  caching terms, and whether the provider may receive and retain report
  locations.

A Nominatim-compatible replacement only needs a new `GEOCODING_URL`. Photon
or a different API needs a server adapter and a policy review before changing
the shared picker or allowing private input.

## Signup during the Version A pilot

The Production pilot uses [Supabase's default email sender](https://supabase.com/docs/guides/auth/auth-smtp).
Email confirmation is required, and the sender delivers confirmation emails
only to addresses on the Supabase project team. Invite only team members to
sign up. This restriction does not require a Vercel upgrade or a sending
domain for the pilot.

Use the canonical app hostname for both signup and the confirmation link.
Before switching live traffic, verify in a team inbox that a signup email
arrives, the link confirms the account in the same browser, and the user
can sign out and sign back in.

Before inviting anyone outside the project team, configure custom SMTP with
a verified sending domain and repeat the same check with a non-team inbox.
The app can keep its Vercel hostname.
