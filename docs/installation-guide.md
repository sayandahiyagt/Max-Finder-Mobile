# Max Finder Mobile installation guide

For Version 1.0. See the [README](../README.md) for what the app does and the [release notes](release-notes.md) for known issues.

## Use Max Finder in your browser

If the project team gives you a website link, open it in your browser. You do not need an app-store download, Node.js, or Docker. You can browse **Explore** and read the **FAQ** without a Max Finder account. To publish a lost pet report or contact an owner, create an account and open the confirmation email in the same browser. If the site uses the default mail service, only the project team can receive confirmation emails. Ask the team about access if you don't receive one.

If you were not given a website link, use the [local installation steps](#install-and-run-locally) to run Max Finder on your computer. If you want to provide a website other people can visit, ask a technical maintainer to follow [Deploy on Vercel](#deploy-on-vercel).

## Prerequisites for a local install

| You need | What to install or check |
| --- | --- |
| A supported Mac or Windows PC | On Mac, use an Apple silicon or Intel Mac that can run [Colima](https://github.com/abiosoft/colima) with the [Docker CLI](https://docs.docker.com/reference/cli/docker/). On Windows, use a PC that meets the [Docker Desktop requirements](https://docs.docker.com/desktop/setup/install/windows-install/), including hardware virtualization and at least 8 GB of RAM. Use a local drive that supports Windows file permissions, such as NTFS. Leave room for the app files, dependencies, and [local database and container images](https://supabase.com/docs/guides/local-development). |
| Node.js and npm | Install [Node.js 24](https://nodejs.org/en/download) for your operating system. The installer includes npm, which downloads the app's libraries. |
| Git or a ZIP download | [Git](https://git-scm.com/downloads) is optional if you download the ZIP in the next section. |
| A current browser and internet access | Internet access is needed to download the code, libraries, and database images, and to load OpenFreeMap vector tiles built from OpenStreetMap data. You can deny location permission and move the map yourself. |
| An address lookup service, if you need it | A [Nominatim-compatible service](#enable-address-lookup-and-spotting-publication) is required for address search and publishing Spottings. You can browse, register, and submit a lost report using only a pin without setting up that service. |

Open **Terminal** in Applications → Utilities on Mac, or **PowerShell** from the Start menu on Windows. Paste each command one line at a time and press Enter. Check Node.js and npm before continuing:

```sh
node --version
npm --version
```

The Node.js version should start with `v24.` and npm should print a version number.

## Install and run locally

### 1. Download the source

**ZIP download:** Open the [Version 1.0 source on GitHub](https://github.com/sayandahiyagt/Max-Finder-Mobile/tree/docs/customer-delivery). Choose **Code → Download ZIP** and extract the archive. Open a terminal in the extracted folder that contains `package.json`. For example, type `cd ` in your terminal, drag the folder into the window to insert its path, and press Enter. If you type the path yourself, put quotes around it if it has spaces.

**Git:** Open a terminal in the folder where you want to keep the source, then run:

```sh
git clone --branch docs/customer-delivery https://github.com/sayandahiyagt/Max-Finder-Mobile.git
cd Max-Finder-Mobile
```

The folder containing `package.json` is where you install and run Max Finder. In this guide, it's called the project folder. Use a folder you can write to, such as one under Documents. You don't need to copy files into Applications or Program Files.

### 2. Start Docker

The app uses a local database to save test accounts, reports, and photos. Docker runs that database on your computer.

**On Mac:** Install [Homebrew](https://brew.sh/) if you don't already have it. Follow its terminal setup instructions, then run:

```sh
brew install colima docker
colima start --profile maxfinder-local
docker --context colima-maxfinder-local info
```

**On Windows:** Install [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/), open it, and make sure it's using Linux containers. Wait until Docker Desktop says the engine is running. Check it from PowerShell:

```powershell
docker --context desktop-linux info
```

The `docker ... info` command should print server information. If it reports a connection error, wait for Colima or Docker Desktop to finish starting and try again. Use a terminal on your computer, not a cloud shell.

### 3. Install the libraries and set up the local database

In the project folder, run:

```sh
npm ci
npm run db:start
```

`npm ci` installs the app's libraries in `node_modules/`. They include Next.js, React, Prisma, Supabase, and MapLibre GL JS. You don't need to install them one by one or install PostgreSQL separately.

`npm run db:start` starts Supabase on your computer, sets up the database and photo storage, and creates a settings file called `.env.local` in the project folder. The first start can take longer while Docker downloads its images. Wait for the message that Supabase is ready. Keep `.env.local` private. The database starts without sample accounts or reports.

### 4. Run Max Finder and confirm a test account

In the same terminal, run:

```sh
npm run dev
```

Leave that terminal open and visit [Max Finder](http://127.0.0.1:3041). You should see **Explore**. This address opens the app on your computer only.

To try signing in, use a test email address to sign up. Open the [local mail inbox](http://127.0.0.1:55324) in the same browser, open the confirmation email, and follow its link. The message goes to the local inbox, not to your real email account. Use `127.0.0.1` throughout, not `localhost`.

To check the installation, open a second terminal in the project folder and run:

```sh
npm run smoke:local
```

This checks that the app, database, sign-in service, and photo storage can be reached. When you're done, press Ctrl+C in the first terminal to stop the app. To stop the database too, run `npm run db:stop` in the project folder. To use the app again, start Docker, run `npm run db:start` and then `npm run dev`, and reopen the same browser address.

| Local service | Address |
| --- | --- |
| App | `http://127.0.0.1:3041` |
| Supabase API | `http://127.0.0.1:55321` |
| PostgreSQL | `127.0.0.1:55322` |
| Test mail inbox | `http://127.0.0.1:55324` |

### Enable address lookup and Spotting publication

Address lookup needs a separate service that connects map pins to street addresses. Ask the maintainer for an approved HTTPS Nominatim-compatible service. A maintainer can also run a test service on `127.0.0.1` with known test addresses or operate a provider using the [Nominatim installation guide](https://nominatim.org/release-docs/latest/admin/Installation/).

After running `npm run db:start`, open `.env.local` in a plain-text editor. On macOS, press Command+Shift+Period in Finder to show hidden files if needed. Add `GEOCODING_URL` on a new line. Use the service's base address, without `/search` or `/reverse`. This example only works if a test service is already running on port `8080`:

```dotenv
GEOCODING_URL=http://127.0.0.1:8080
```

Save the file and restart the app. Search for a public landmark and try publishing a test Spotting. The public `nominatim.openstreetmap.org` service cannot be used for a local installation. See the [pilot limits](later-considerations.md#public-nominatim-pilot) before choosing a hosted provider.

## Build and run from source

You can use `npm run dev` without making a build. To run the same kind of optimized build used for hosting, stop the app with Ctrl+C but leave Docker and the local database running. In the project folder, run:

```sh
npm run build
npm start
```

`npm run build` puts the built website in `.next/` inside the project folder. There is no separate installer or executable to copy. Keep the project folder, `node_modules/`, `.env.local`, and `.next/` in place. To run the built app again later, start Docker and the database, run `npm start` from the same folder, and open [Max Finder](http://127.0.0.1:3041). If you change the source, run `npm run build` again before starting it.

Run `npm run smoke:local` in a second terminal to check the built app. The [maintainer acceptance checklist](release-acceptance.md#reproduce-the-local-run) lists the additional tests to run before hosting.

## Deploy on Vercel

This section is for technical maintainers. **Preview** is a restricted test website. **Production** is the live website. Use a separate database for each and finish the [maintainer acceptance checks](release-acceptance.md#vercel-preview-gate) before approving the live site.

1. Create distinct [Supabase](https://supabase.com/dashboard/projects) projects for Preview and Production. For a fresh project, use the [Supabase CLI migration workflow](https://supabase.com/docs/guides/deployment/database-migrations) from the project folder. After `npm ci`, run `npx supabase login` and `npx supabase link --project-ref <project-ref>` for the intended project. Replace `<project-ref>` with the project reference in the Supabase dashboard. Check `npx supabase migration list --linked` and review `npx supabase db push --linked --dry-run`. Once that project and its migration plan are approved, `npx supabase db push --linked` applies the SQL in [`supabase/migrations`](../supabase/migrations). Do not use Prisma Migrate or load local test data into either hosted project. For a database with existing user data, back it up and approve a migration and rollback plan before applying any changes.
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
| `node` or `npm` is not recognized | Install Node.js 24, close and reopen the terminal, and run `node --version` and `npm --version` again. |
| `npm ci` fails or says `package-lock.json` is missing | Open the project folder that has `package.json` and `package-lock.json`, check internet access, and rerun `npm ci`. |
| `db:start` cannot reach Docker | Start Colima with the `maxfinder-local` profile or Docker Desktop with Linux containers. Retry the `docker ... info` command above. If you set `DOCKER_HOST` or Vercel settings in the terminal, remove those overrides and try again. |
| The browser cannot open Max Finder, or a port is already in use | Check that `npm run dev` or `npm start` is still running and that you opened `http://127.0.0.1:3041`. If `npm start` cannot find a build, run `npm run build` first. If another service is using `3041`, `55321`, `55322`, or `55324`, stop only the conflicting service you control. Do not reset an unrelated database. |
| `.env.local` is rejected | The setup will not overwrite mismatched settings. Move the file to a private backup outside the project folder and rerun `npm run db:start`. If the file has the right settings but the permissions are too broad, on Mac run `chmod 600 .env.local`. On Windows, use NTFS and do not share the file with other users. |
| No confirmation email or sign-in fails after the link | Locally, check the test inbox on port `55324` and use `127.0.0.1` in both tabs. For hosted setup, check the Auth Site URL, same-host link, and Supabase sender restriction. Use a team inbox until custom SMTP is verified. |
| Local health check returns `503`, or the Preview build rejects the database | For local use, verify `db:start` completed. For Preview, check `PREVIEW_DATABASE_URL`, stage, project reference, transaction pooler port, and matching CA. A Production `DATABASE_URL` cannot substitute for the Preview value. |
| Search says address lookup is not configured or is unavailable | Check `GEOCODING_URL` and the service's reachability from the app. Restart the local app or redeploy after changing the variable. Retry briefly if the app says the lookup is busy. For a lost report you can keep the pin and continue; a Spotting needs a verified public address. |
| Photo upload is rejected | Use a real JPEG, PNG, or WebP up to 4 MB. Renaming another file type does not convert it. If valid uploads fail on a hosted instance, check its private buckets and matching server-only Storage credential. |
