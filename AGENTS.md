# AGENTS.md

## Notes

Do not read environment files, such as any .env\* files, under any circumstances.

## Cursor Cloud specific instructions

Afinia is a **pnpm workspace monorepo** written in TypeScript:

- `apps/web` (`afinia-web`) — Next.js dashboard + tRPC API + better-auth. This is the product UI and the main thing to run locally.
- `apps/ingest` (`afinia-ingest`) — SST/AWS Lambdas (webhook + cron syncs) that pull data from the Up Banking API into Postgres. Runs on AWS; not needed to develop the web app against an existing/seeded DB.
- `packages/common` (`afinia-common`) — shared Drizzle schema + Up API client (consumed as TS source, no build step).

Standard commands live in each `package.json` (`dev`, `build`, `lint`, `typecheck`) and the root `package.json` (`web:dev`, `db:*`). Prefer those over reinventing commands.

### Environment / Runtime

- The dev VM runs Node 22, while `apps/ingest` targets Node 24 (its `engines.node >=24` plus the SST Node 24 Lambda runtime), so `pnpm` prints an "Unsupported engine" **warning** for it. This is expected and harmless for local web dev — installs/builds and the web dev server still succeed, so don't upgrade local Node to "fix" it.
- `apps/web` reads env from `apps/web/.env.local`. Several modules **throw at import** if their env vars are missing, so all of these must be set for the web app to run: `DATABASE_URL`, `UP_API_KEY` (any non-empty value for UI-only work), `AUTH_SECRET`, `BASE_URL` (`https://localhost:3000`, or `http://` if falling back; see below), `NEXT_PUBLIC_VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY`. Also set `AUTH_WHITELIST` (the single email allowed to sign in) and `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (may be dummy values unless an actual Google login is required). Generate VAPID keys with `web-push`'s `generateVAPIDKeys()`.

### Database (Docker for local development)

- Both web and ingest need Postgres via `DATABASE_URL`. Locally this is the Postgres container in `/docker-compose.yml`. Requires Docker running.
- `db:generate/migrate/seed` (no `-local` suffix) are wired through **SST** (`sst shell`), need AWS credentials and intended to target the **hosted** DB. Don't run them for local work.
- Local setup is done with the `-local` scripts in `apps/ingest`. They read `apps/ingest/.env.local`:

  ```bash
  # apps/ingest/.env.local
  DATABASE_URL=postgresql://postgres:example@localhost:5432/afinia
  UP_API_KEY=<Up personal access token>   # only needed for seeding actual data

  pnpm db:up                                     # start Postgres
  pnpm --filter afinia-ingest db:migrate-local   # create schema (drizzle-kit push)
  pnpm --filter afinia-ingest db:seed-local      # load accounts/categories/tags/transactions from the Up API
  pnpm --filter afinia-ingest db:reset-local     # wipe the volume and redo all of the above
  pnpm db:remove                                 # stop Postgres AND delete its volume (data is lost)
  ```

- `db:seed-local` runs the same `seed.ts` as `db:seed`, setting SST's env vars directly instead of using `sst shell`. It needs a valid `UP_API_KEY` and exits with a non-zero code if any sync step is incomplete.
- Use `db:migrate-local`, not `drizzle-kit migrate`, for a fresh local DB.
- App tables live in the `afinia` Postgres schema; better-auth tables live in `public`. `drizzle.local.config.ts` sets `schemaFilter: ['public', 'afinia']`. Without it, push doesn't see the `afinia` views and fails.
- Tables have RLS but no policies.
- Inspect the DB with `docker compose exec db psql -U postgres afinia`.
- Point `apps/web/.env.local`'s `DATABASE_URL` at the same local URL to run the web app against it.

### Running the web app (https, falling back to http)

- Prefer https: `pnpm web:dev --experimental-https` with `BASE_URL=https://localhost:3000`. Next generates a self-signed certificate into `apps/web/certificates/` (gitignored) via mkcert, which may prompt for your password the first time to trust its local CA.
- If that doesn't work, fall back to plain `pnpm web:dev` with `BASE_URL=http://localhost:3000`.
- `BASE_URL`'s protocol **must match** how the server is running. better-auth derives the session cookie from it: https gives a `Secure` cookie named `__Secure-better-auth.session_token`, which the browser never sends over http, so a mismatch will cause a redirect loop to `/login`. Restart the dev server after changing `BASE_URL`.

### Auth: logging in locally

- The only login provider configured is **Google OAuth**, gated by an email whitelist, so normal login can't be completed headlessly. `apps/web/proxy.ts` redirects every `/app/*` request without a valid session to `/login`.
- To get a session locally, run `pnpm --filter afinia-web dev:session`. It inserts the whitelisted user and a `session` row into the **local** DB, refusing a non-localhost `DATABASE_URL`, and prints `COOKIE_NAME` and `COOKIE_VALUE`. The cookie name comes from the auth config: with a https `BASE_URL` it is `__Secure-better-auth.session_token`. The cookie is httpOnly.
- For agent-browser, use `pnpm --filter afinia-web dev:login` instead (see `apps/web/AGENTS.md`). For curl, send `-k -H "Cookie: $COOKIE_NAME=$COOKIE_VALUE"`.

### Known caveat: writes hit the Up Banking API

- Editing a transaction's category (tRPC `transaction.reassignCategory`) first `PATCH`es the actual Up Banking API and only then updates the DB. With a placeholder `UP_API_KEY` this write **fails** — a genuine `UP_API_KEY` is required to exercise write flows. Read/insights flows (dashboard, spending, accounts, transaction detail) work fine against a seeded DB.
