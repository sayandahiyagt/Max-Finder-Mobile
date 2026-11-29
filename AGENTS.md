# Max Finder Version A agent instructions

## Read before changing behavior

- `README.md`: local setup, user flows, map API, and environment separation.
- `docs/later-considerations.md`: geocoding and usage limits, plus deferred work.
- `docs/release-acceptance.md`: local and hosted checks, migration and cutover gates.

Version A replaces the reference app in this branch; the previous design and
implementation remain in Git history. Ask before inventing behavior that
changes persistence, permissions, privacy, or a user-visible workflow.

## Boundaries

- Keep data access and authorization on the server. `src/app` owns routes and
  actions, `src/components` owns presentation, and `src/lib` contains server
  operations and shared helpers. Keep shared helpers free of provider and
  server-operation imports. Mark server operations `server-only`.
- Use `src/lib/db.ts` for Prisma, `src/lib/auth.ts` for Supabase Auth, and
  `src/lib/server-photos.ts` for Storage. Put new queries in server operations
  rather than in components, pages, or routes. Supabase Auth owns credentials.
- Enforce ownership and participant checks before returning private data or
  changing records. RLS is defense in depth. Public map and detail responses
  show only recovery information; no contact or account details go to guests.
- Device and search locations are temporary inputs, not saved report pins.
  Preserve explicit public-place consent and the shared geocoding limit.

## Verify before opening a PR

Use Node 24 and run the gates in `.github/workflows/ci.yml`. For database
changes, add SQL under `supabase/migrations` and verify it against local
Supabase. Do not use Prisma Migrate. For protected behavior, test
unauthenticated and wrong-user access as well as the allowed operation.

## Git and secrets

Use a feature branch and PR. Merging into `main` triggers Production and
requires separate cutover approval. Keep Preview and Production projects
separate. Never commit credentials, real user data, or build output.
`.env.example` lists environment variable names without credentials.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
