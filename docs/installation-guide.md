# Max Finder Mobile installation guide

For Version 1.0 (Version A). See the [README](../README.md) for features and [release notes](release-notes.md) for open issues.

If your team has already given you access to a hosted installation, open its URL in a browser. You do not need to install anything. This guide is for running your own local copy or setting up a hosted deployment.

## Prerequisites

| Requirement | What to install or check |
| --- | --- |
| Computer and container runtime | Use a Mac with virtualization enabled and [Colima](https://github.com/abiosoft/colima) plus the [Docker CLI](https://docs.docker.com/reference/cli/docker/), or a Windows PC that meets the [Docker Desktop requirements](https://docs.docker.com/desktop/setup/install/windows-install/) and can run Linux containers. On Windows, use a drive that supports Windows file permissions, such as NTFS. The local setup script selects one of these two Docker contexts; other runtimes are not covered by this guide. |
| Node.js and npm | Install [Node.js 24](https://nodejs.org/en/download) with npm. `node --version` should report `v24.x`. Use Node 24 for both local builds and Vercel. |
| Source access | Use [Git](https://git-scm.com/downloads) to clone the repository, or download its ZIP from GitHub. |
| Browser and network | Use a current browser. Internet access is needed for the first npm install, Docker images, and OpenStreetMap tiles. Location permission is optional. Docker needs enough disk space and memory for the [local Supabase stack](https://supabase.com/docs/guides/local-development). |
| Geocoder for all features | To test address search and publish Spottings locally, have a [Nominatim-compatible service](#enable-address-lookup-and-spotting-publication) available. You can browse the app, create an account, and submit a pin-only lost report without it. |

`npm ci` installs Next.js, React, Prisma, the Supabase SDK and CLI, Leaflet, and the remaining lockfile dependencies. It generates the Prisma client. Do not install these packages or PostgreSQL separately.

## Install and run locally

### 1. Download the source

```sh
git clone https://github.com/sayandahiyagt/Max-Finder-Mobile.git
cd Max-Finder-Mobile
```

You can also open the [GitHub repository](https://github.com/sayandahiyagt/Max-Finder-Mobile), choose **Code → Download ZIP**, extract it, and open a terminal in the folder that contains `package.json`. The checkout is the installation directory. No system-wide copy or binary is needed.

Use a fresh checkout if you ran the earlier reference app. Do not reuse its `.env.local` or database. If you need to keep an old `.env.local`, store it in a private location outside the new checkout.

### 2. Start Docker

On macOS, install [Homebrew](https://brew.sh/) if you do not already have it, then run:

```sh
brew install colima docker
colima start --profile maxfinder-local
docker --context colima-maxfinder-local info
```

On Windows, start Docker Desktop in Linux container mode. Wait for the engine to start and check it from PowerShell:

```powershell
docker --context desktop-linux info
```

Use a local terminal without a `DOCKER_HOST` or Vercel environment override. The setup script chooses the context above regardless of the default Docker context.

### 3. Install dependencies and start the app

From the repository root:

```sh
npm ci
npm run db:start
npm run dev
```

`db:start` runs the local Supabase services and applies the app's SQL migrations. It creates the private photo buckets and writes local credentials to an ignored `.env.local`, which it refuses to overwrite if the settings do not match. It does not seed accounts or reports. Do not commit or share `.env.local`.

Open [Max Finder](http://127.0.0.1:3041). Use a test email to sign up, then open the [local mail inbox](http://127.0.0.1:55324). Follow the confirmation link in the same browser where you signed up. Use `127.0.0.1` throughout, not `localhost`.

In a second terminal at the repository root, run:

```sh
npm run smoke:local
```

The smoke check exercises the app, database, Auth, and Storage. If you stop the app with Ctrl+C, Supabase keeps running until you run `npm run db:stop`. To restart the installation, run `npm run db:start` and `npm run dev` again.

| Local service | Address |
| --- | --- |
| App | `http://127.0.0.1:3041` |
| Supabase API | `http://127.0.0.1:55321` |
| PostgreSQL | `127.0.0.1:55322` |
| Test mail inbox | `http://127.0.0.1:55324` |

### Enable address lookup and Spotting publication

Ask the maintainer for an approved HTTPS Nominatim-compatible service, or use a service on `127.0.0.1` with known test addresses. To operate your own provider, see the [Nominatim installation guide](https://nominatim.org/release-docs/latest/admin/Installation/). The geocoder is separate from the app and the map tiles.

Add `GEOCODING_URL` to `.env.local` after running `npm run db:start`. Set it to the provider's origin, not a `/search` or `/reverse` endpoint. For example, if you are running a local fixture on port `8080`:

```dotenv
GEOCODING_URL=http://127.0.0.1:8080
```

Restart the app after changing `.env.local`. Search for a public landmark and try publishing a test Spotting. The public `nominatim.openstreetmap.org` endpoint is not enabled for local development. See the [pilot limits](later-considerations.md#public-nominatim-is-for-the-version-a-pilot) before choosing a hosted provider.

### Build and run the production configuration locally

Stop `npm run dev` first. Keep local Supabase running and run these commands from the repository root:

```sh
npm run lint
npm run lint:boundaries
npm run db:validate
npm run typecheck
npm test
npm run build
npm start
```

`npm run build` writes `.next/` inside the checkout. `npm start` serves that build at [127.0.0.1:3041](http://127.0.0.1:3041). Keep the checkout, installed dependencies, and local settings in place. The build is not a standalone executable and still needs Supabase.

Run `npm run smoke:local` in another terminal. Maintainers can run `npm run test:map`, `npm run test:report-status`, and `npm run test:messages` against their own local stack and repeat the [acceptance journey](release-acceptance.md#reproduce-the-local-run). Do not point these checks at a hosted database.

## Deploy on Vercel

This section is for the maintainer of the customer's hosted installation. For ordinary use, open the hosted URL provided by that maintainer. The [historical Preview handoff](release-acceptance.md#hosted-preview-result) is not approval to deploy or migrate Production.

1. Create distinct [Supabase](https://supabase.com/dashboard/projects) projects for Preview and Production. For a fresh project, use the [Supabase CLI migration workflow](https://supabase.com/docs/guides/deployment/database-migrations) from the repository root. After `npm ci`, run `npx supabase login` and `npx supabase link --project-ref <project-ref>` for the intended project. Check `npx supabase migration list --linked` and review `npx supabase db push --linked --dry-run`. Once that project and its migration plan are approved, `npx supabase db push --linked` applies the SQL in [`supabase/migrations`](../supabase/migrations). Do not use Prisma Migrate, apply the local seed to hosted environments, or apply these migrations over the reference schema.
2. [Import the GitHub repository into Vercel](https://vercel.com/docs/git/vercel-for-github). Use the repository root, the Next.js framework preset, Node 24, `npm ci` to install and `npm run build` to build. Enable Vercel's system environment variables so the app receives `VERCEL_ENV`. Configure [environment variables](https://vercel.com/docs/environment-variables) separately for Preview and Production. Vercel Development is not supported.
3. Set the variables below using values from the matching Supabase project. [`.env.example`](../.env.example) lists the variable names without values.

| Variable | Where and what to set |
| --- | --- |
| `SUPABASE_PREVIEW_PROJECT_REF`, `SUPABASE_PRODUCTION_PROJECT_REF` | Set both distinct project references in both stages. Keep the Preview/Production mapping the same in each. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The selected project's API origin and publishable key. Only these Supabase settings belong in browser variables. |
| `PREVIEW_DATABASE_URL`, `DATABASE_URL` | Set `PREVIEW_DATABASE_URL` only in Preview and `DATABASE_URL` only in Production. Use the corresponding project's PostgreSQL **transaction pooler** URL on port `6543`, without query parameters or a fragment. |
| `SUPABASE_DB_CA_CERT_BASE64` | The matching project's PostgreSQL CA certificate, base64-encoded as a single line. Keep TLS verification enabled. |
| `SUPABASE_SECRET_KEY` | The selected project's server-only Storage secret key. If hosted Storage rejects it with `Invalid Compact JWS`, set `SUPABASE_SERVICE_ROLE_KEY` to that same project's legacy service-role JWT as a server-only compatibility setting. This overrides the secret key for those photo operations. Never set either key in a browser variable. |
| `GEOCODING_URL`, `PUBLIC_NOMINATIM_PREVIEW_PILOT` | Use an approved HTTPS geocoder origin for address lookup and Spotting publication. The public Nominatim URL is for a low-volume pilot and may be active in only one hosted environment. Approved Preview use additionally requires `PUBLIC_NOMINATIM_PREVIEW_PILOT=1`. Disable every Preview deployment using the public endpoint before enabling it in Production. |

4. In each Supabase Auth project, enable email confirmation and set the Auth Site URL to the canonical app address plus `/auth/confirm`, for example `https://your-app.example/auth/confirm`. Sign up and confirm on the same host. The default sender reaches only Supabase project-team addresses; configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) with a verified sending domain and confirm delivery to a non-team inbox before allowing public signup.
5. On the stable Preview hostname, verify `/api/health` returns `200` with `{"ok":true}`. Check signup, sign-in, photo upload and access, map results, a public-place lookup, and guest Spotting publication. Complete the [Preview gate](release-acceptance.md#vercel-preview-gate) before considering a cutover. For existing data, get approval for the accounts, reports, and media migration, backups, validation, and rollback before deploying from `main` or changing the live database.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| `npm ci` fails or the build cannot find Node APIs | Run `node --version`. Use Node 24 and run `npm ci` from the folder with `package-lock.json`. Check network access to the npm registry and dependency download hosts. |
| `db:start` cannot reach Docker | Start Colima with the `maxfinder-local` profile or Docker Desktop with Linux containers. Verify the named context above works. Unset `DOCKER_HOST` and Vercel environment overrides in the local terminal. |
| A local port is already in use | Check for another process or another Supabase stack using `3041`, `55321`, `55322`, or `55324`. Stop only the conflicting service you control. Do not reset an unrelated database. If an older Version A stack is still running with stale Auth settings, stop it with `npm run db:stop` and start it again. |
| `.env.local` is rejected | Verify that this checkout targets Version A's local stack. Keep mismatched settings in a private backup, then let `db:start` create a new file. On macOS, restrict access to your account (`chmod 600 .env.local`). On Windows, use NTFS and ensure the file is not shared with other users. |
| No confirmation email or sign-in fails after the link | Locally, check the test inbox on port `55324` and use `127.0.0.1` in both tabs. For hosted setup, check the Auth Site URL, same-host link, and Supabase sender restriction. Use a team inbox until custom SMTP is verified. |
| Local health check returns `503`, or the Preview build rejects the database | For local use, verify `db:start` completed. For Preview, check `PREVIEW_DATABASE_URL`, stage, project reference, transaction pooler port, and matching CA. A Production `DATABASE_URL` cannot substitute for the Preview value. |
| Search says address lookup is not configured or is unavailable | Check `GEOCODING_URL` and the service's reachability from the app. Restart the local app or redeploy after changing the variable. Retry briefly if the app says the lookup is busy. For a lost report you can keep the pin and continue; a Spotting needs a verified public address. |
| Photo upload is rejected | Use a real JPEG, PNG, or WebP up to 4 MB. Renaming another file type does not convert it. If valid uploads fail on a hosted instance, check its private buckets and matching server-only Storage credential. |
