# Turborepo starter

This Turborepo starter is maintained by the Turborepo core team.

## Using this example

Run the following command:

```sh
npx create-turbo@latest
```

## What's inside?

This Turborepo includes the following packages/apps:

### Apps and Packages

- `web`: a [Next.js](https://nextjs.org/) app
- `api`: a [NestJS](https://nestjs.com/) app (listens on port 3003 by default)
- `@repo/ui`: a stub React component library shared by the `web` application
- `@repo/database`: Prisma client, schema and migrations (`prisma`, `@prisma/client` and `@prisma/adapter-pg` are kept on the same 7.x line)
- `@repo/eslint-config`: `eslint` configurations (includes `@next/eslint-plugin-next` and `eslint-config-prettier`)
- `@repo/typescript-config`: `tsconfig.json`s used throughout the monorepo

Each package/app is 100% [TypeScript](https://www.typescriptlang.org/).

### Utilities

This Turborepo has some additional tools already setup for you:

- [TypeScript](https://www.typescriptlang.org/) for static type checking
- [ESLint](https://eslint.org/) for code linting
- [Prettier](https://prettier.io) for code formatting

### Formatting

Prettier owns code style across the monorepo:

```sh
pnpm format        # rewrite every file in place
pnpm format:check  # fail without writing (useful before pushing)
```

`.prettierignore` keeps build output, dependencies and the lockfile out of the run.

The `Format` GitHub Actions workflow (`.github/workflows/format.yml`) runs on
every `push` and on `pull_request`:

- On `push` (and on pull requests opened from this repository) it runs
  `pnpm format` and commits the result back with
  `chore: format code with Prettier [skip ci]`.
- On pull requests from forks it cannot push, so it fails the job when files are
  not formatted.

Commits pushed by `github-actions[bot]` are skipped, so the workflow does not
loop. If branch protection blocks direct pushes, run `pnpm format` locally
before pushing instead.

### Build

To build all apps and packages, run the following command:

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed (recommended):

```sh
cd my-turborepo
turbo build
```

Without global `turbo`, use your package manager:

```sh
cd my-turborepo
npx turbo build
pnpm exec turbo build
pnpm exec turbo build
```

You can build a specific package by using a [filter](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters):

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed:

```sh
turbo build --filter=docs
```

Without global `turbo`:

```sh
npx turbo build --filter=docs
pnpm exec turbo build --filter=docs
pnpm exec turbo build --filter=docs
```

### Docker

Each app ships a self-contained Dockerfile that uses `turbo prune` and the
Turborepo task graph, so only that workspace and its dependencies are installed
and built:

- `apps/web/Dockerfile` — Next.js standalone server on port `3002`
- `apps/api/Dockerfile` — NestJS server on port `3003`
- `infrastructure/postgres/Dockerfile` — PostgreSQL 18 for `packages/database`

Run the whole platform from the repository root:

```sh
docker compose up --build
```

Build one image at a time (the app contexts must be the repo root):

```sh
docker build -f apps/api/Dockerfile -t marketsense/api .
docker build -f apps/web/Dockerfile -t marketsense/web .
docker build -f infrastructure/postgres/Dockerfile -t marketsense/postgres infrastructure/postgres
```

To reuse the Turborepo remote cache during image builds, pass credentials as
build arguments:

```sh
docker build -f apps/web/Dockerfile . \
  --build-arg TURBO_TEAM=my-team \
  --build-arg TURBO_TOKEN=my-token
```

### Database

The `db` service builds `infrastructure/postgres/Dockerfile` (`postgres:18-alpine`)
and takes its credentials from the root `.env`:

```sh
POSTGRES_USER=marketsense
POSTGRES_DB=marketsense
POSTGRES_PASSWORD=<openssl rand -hex 24>
POSTGRES_PORT=5434
DATABASE_URL="postgresql://marketsense:<password>@localhost:5434/marketsense?schema=public"
```

`.env` is gitignored; `.env.example` is the committed template. `docker compose`
fails fast if `POSTGRES_USER`, `POSTGRES_PASSWORD` or `POSTGRES_DB` are missing,
and builds a second `DATABASE_URL` for the `api` container pointing at the `db`
service (`db:5432`) instead of `localhost`.

Details that matter for Prisma:

- The container publishes `${POSTGRES_PORT}` (`5434` by default, since `5432` is
  often taken by a local cluster) on `127.0.0.1` only, so `prisma` commands run
  from the host against `DATABASE_URL` and the cluster is not reachable from the
  network. Both URLs use `?schema=public`, the schema Prisma writes to.
- `packages/database/prisma.config.ts` reads the same root `.env` and passes
  `DATABASE_URL` to the CLI; `packages/database/src/index.ts` uses it through
  `@prisma/adapter-pg`. There is no connection string in `schema.prisma`, so the
  environment variable is the only source of truth.
- PostgreSQL 18 keeps the cluster in `/var/lib/postgresql/18/docker`, hence the
  `pgdata` volume mounts `/var/lib/postgresql`. Keep it when upgrading majors so
  `pg_upgrade` can reuse the files.
- The init script creates `citext` and `pg_trgm` and pins the cluster to UTC. It
  only runs on a fresh volume; `docker compose down -v` is what re-initialises.

Start just the database and apply the schema:

```sh
pnpm db:up                                                        # docker compose up -d db
pnpm db:migrate                                                   # prisma migrate dev (creates migrations)
pnpm --filter @repo/database exec prisma migrate deploy           # deployed environments
```

Other root shortcuts: `pnpm db:generate` regenerates the client after editing
`prisma/schema.prisma` (`src/index.ts` imports it from `src/generated/prisma`)
and `pnpm db:push` syncs the schema without creating a migration.

### Prisma Studio

Browse the database with one command from the repo root:

```sh
pnpm db:studio
# Prisma Studio is running at: http://localhost:5555
```

`db:studio` brings the `db` container up first (`docker compose up -d db`, a
no-op if it is already running), then runs `prisma studio` inside
`packages/database`, which loads the root `.env` through `prisma.config.ts`, so
it points at the same cluster the API uses (`localhost:5434`). Studio binds to
`127.0.0.1` only and does not try to open a browser (`--browser none`): in WSL
the URL is opened from Windows.

Everything is overridable without editing files:

```sh
PRISMA_STUDIO_PORT=5556 pnpm db:studio        # another host port
PRISMA_STUDIO_BROWSER=chrome pnpm --filter @repo/database run db:studio
```

Studio talks to Prisma through the generated client, so it shows the tables of
the applied schema; if the database is empty, apply the schema first
(`pnpm db:migrate`). It is a long-running server: `Ctrl+C` stops it.

### How the API uses the database

`@repo/database` is a regular Turborepo package: it compiles `src/` (Prisma
client included) to `dist/` and exposes `createPrismaClient()`, which wires
`@prisma/adapter-pg` and reads `DATABASE_URL`. Because `apps/api` imports it as
a workspace dependency, Turbo builds it first and caches the result:

```sh
./node_modules/.bin/turbo run build --filter=api   # builds @repo/database, then api
./node_modules/.bin/turbo run dev --filter=api     # same, then starts Nest in watch mode
```

`turbo.json` mirrors that with `build`/`check-types`/`dev` depending on
`^build`, so no script has to build packages by hand. The API owns the client
lifecycle: `apps/api/src/database/prisma.service.ts` calls `$connect()` in
`onModuleInit` (the app fails to boot if PostgreSQL is unreachable) and
`$disconnect()` on shutdown, which `main.ts` enables with
`app.enableShutdownHooks()`.

`GET /health` runs a real `SELECT 1` through that pool with a 2 s timeout using
`@nestjs/terminus`:

```sh
curl -i localhost:3003/health
# 200 {"status":"ok","info":{"database":{"status":"up",...}}}
# 503 {"status":"error","error":{"database":{"status":"down","message":"..."}}}
```

The compose healthcheck polls `/health`, so `api` is only marked healthy once it
can reach `db`.

Rotate credentials by editing `.env` and recreating the volume
(`docker compose down -v && docker compose up -d db`), or by running
`ALTER ROLE` against an existing cluster. Use a URL-safe password
(`openssl rand -hex 24`), otherwise it must be percent-encoded inside
`DATABASE_URL`.

### Authentication (sessions + JWT)

`apps/api/src/auth` implements registration, login, access tokens (JWT) and
opaque refresh tokens tied to rows in the `sessions` table:

- Passwords are hashed with **Argon2id** (`argon2`); the hash never leaves the
  database and is never selected in API responses.
- **Access token**: short-lived JWT signed with `JWT_ACCESS_SECRET` (HS256 via
  `@nestjs/jwt`), carrying `sub` (user id), `sid` (session id), `email` and a
  unique `jti`. `passport-jwt` validates it, and `JwtStrategy` also checks that
  the session row is still active, so logout / revoke invalidates outstanding
  access tokens immediately instead of waiting for expiry.
- **Refresh token**: opaque random string formatted `<sessionId>.<secret>`.
  Only its SHA-256 hash is stored in `sessions.refresh_token_hash`. Each refresh
  **rotates** the token; presenting an old or mismatched token for an active
  session is treated as reuse and revokes the whole session.

Environment variables (root `.env`, also forwarded to the `api` container by
`docker-compose.yml`):

```sh
JWT_ACCESS_SECRET=<openssl rand -hex 32>   # required; app fails to boot without it
JWT_ACCESS_TTL=900                          # access token lifetime in seconds (15 min)
AUTH_REFRESH_TTL_DAYS=30                   # absolute lifetime of a session in days
```

Endpoints (JSON bodies are validated by a global `ValidationPipe`, unknown
fields are rejected):

| Method   | Path                 | Auth                      | Description                                                          |
| -------- | -------------------- | ------------------------- | -------------------------------------------------------------------- |
| `POST`   | `/auth/register`     | public (throttled 5/min)  | `{ email, password, name }` → `201` user + tokens, opens a session   |
| `POST`   | `/auth/login`        | public (throttled 10/min) | `{ email, password }` → `200` user + tokens, opens a session         |
| `POST`   | `/auth/refresh`      | public (throttled 30/min) | `{ refreshToken }` → `200` new token pair, rotates the refresh token |
| `POST`   | `/auth/logout`       | Bearer                    | revokes the current session → `204`                                  |
| `GET`    | `/auth/me`           | Bearer                    | current user plus `sessionId`                                        |
| `GET`    | `/auth/sessions`     | Bearer                    | active sessions of the user, `current` flags the calling one         |
| `DELETE` | `/auth/sessions/:id` | Bearer                    | revokes one session owned by the user → `204` (or `404`)             |
| `DELETE` | `/auth/sessions`     | Bearer                    | revokes every active session of the user → `{ revoked }`             |

Registration and login responses:

```json
{
  "accessToken": "<jwt>",
  "refreshToken": "<sessionId>.<secret>",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "...",
    "email": "ana@example.com",
    "name": "Ana",
    "createdAt": "..."
  }
}
```

Typical flow:

```sh
curl -s -X POST localhost:3003/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"ana@example.com","password":"supersecret123","name":"Ana"}'

curl -s localhost:3003/auth/me -H "authorization: Bearer $ACCESS_TOKEN"

curl -s -X POST localhost:3003/auth/refresh \
  -H 'content-type: application/json' \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}"
```

Sessions store `userAgent`, `ipAddress`, `createdAt`, `lastUsedAt`, `expiresAt`
and `revokedAt`; expired or revoked rows are excluded from `/auth/sessions` and
rejected on refresh. Unit tests live beside the code
(`src/auth/auth.service.spec.ts`, `session-token.spec.ts`,
`strategies/jwt.strategy.spec.ts`).

### Web authentication (BFF + HttpOnly cookies)

`apps/web` never exposes tokens to client JavaScript. The browser talks to
Route Handlers under `/api/auth/*` and `/api/backend/*`; each handler reads the
`HttpOnly` cookies and attaches the bearer token on the server:

- `ms_access_token`: the JWT, with a cookie `Max-Age` equal to `expiresIn`.
- `ms_refresh_token`: the opaque refresh token, kept for the session lifetime.

`apps/web/proxy.ts` (Next 16's renamed middleware) runs before pages render. It
rotates the refresh token when the access token is missing or expired, forwards
the fresh cookie to the Server Component rendering that request, mirrors the
rotated pair on the response, and guards `/dashboard`. Refreshes are
single-flight per process (the in-flight entry lives on `globalThis`) because
the API revokes a session when it sees a refresh token reused.

BFF endpoints:

| Method   | Path                     | Description                                                       |
| -------- | ------------------------ | ----------------------------------------------------------------- |
| `POST`   | `/api/auth/register`     | validates, calls `/auth/register`, stores tokens in cookies       |
| `POST`   | `/api/auth/login`        | validates, calls `/auth/login`, stores tokens in cookies          |
| `POST`   | `/api/auth/refresh`      | rotates the refresh cookie and returns the new `expiresIn`        |
| `POST`   | `/api/auth/logout`       | revokes the session, then always clears the cookies → `204`       |
| `GET`    | `/api/auth/session`      | `{ user }` or `{ user: null }`; refreshes first when needed       |
| `GET`    | `/api/auth/sessions`     | proxies `/auth/sessions`                                          |
| `DELETE` | `/api/auth/sessions`     | revokes every session and clears the cookies                      |
| `DELETE` | `/api/auth/sessions/:id` | revokes one session, clearing cookies when it is the current one  |
| `ANY`    | `/api/backend/[...path]` | authenticated proxy for non-auth API paths, adds the bearer token |

Authentication state is read from TanStack Query. The root layout fetches the
session on the server (`src/lib/auth/session.ts`) and seeds the query cache in
`app/providers.tsx`, so there is no anonymous flash on first paint. Components
use the hooks in `src/hooks/use-auth.ts` (`useSession`, `useLogin`,
`useRegister`, `useLogout`, `useSessions`, `useRevokeSession`,
`useRevokeAllSessions`); the reusable query definitions live in
`src/lib/api/query-options.ts`. For arbitrary authenticated requests, call
`/api/backend/<path>` with `apiFetch` from `src/lib/api/client.ts` and the BFF
attaches the token.

Pages:

| Path         | Description                                                    |
| ------------ | -------------------------------------------------------------- |
| `/login`     | email/password form; honours a same-origin `?redirectTo=`      |
| `/register`  | name/email/password form; strong-password rules mirror the API |
| `/logout`    | ends the session on mount and redirects to `/login`            |
| `/dashboard` | protected page showing the user and revocable active sessions  |

Configuration (`apps/web/.env.example`, also set on the `web` service in
`docker-compose.yml`):

```sh
API_URL=http://localhost:3003   # http://api:3003 inside Docker
AUTH_COOKIE_SECURE=false       # true only behind HTTPS
AUTH_REFRESH_TTL_DAYS=30       # keep in sync with the API
```

`API_URL` is server-only: it is read by Route Handlers, Server Components and
the Proxy, never exposed as a `NEXT_PUBLIC_` variable.

### Develop

To develop all apps and packages, run the following command:

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed (recommended):

```sh
cd my-turborepo
turbo dev
```

Without global `turbo`, use your package manager:

```sh
cd my-turborepo
npx turbo dev
pnpm exec turbo dev
pnpm exec turbo dev
```

You can develop a specific package by using a [filter](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters):

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed:

```sh
turbo dev --filter=web
```

Without global `turbo`:

```sh
npx turbo dev --filter=web
pnpm exec turbo dev --filter=web
pnpm exec turbo dev --filter=web
```

### Remote Caching

> [!TIP]
> Vercel Remote Cache is free for all plans. Get started today at [vercel.com](https://vercel.com/signup?utm_source=remote-cache-sdk&utm_campaign=free_remote_cache).

Turborepo can use a technique known as [Remote Caching](https://turborepo.dev/docs/core-concepts/remote-caching) to share cache artifacts across machines, enabling you to share build caches with your team and CI/CD pipelines.

By default, Turborepo will cache locally. To enable Remote Caching you will need an account with Vercel. If you don't have an account you can [create one](https://vercel.com/signup?utm_source=turborepo-examples), then enter the following commands:

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed (recommended):

```sh
cd my-turborepo
turbo login
```

Without global `turbo`, use your package manager:

```sh
cd my-turborepo
npx turbo login
pnpm exec turbo login
pnpm exec turbo login
```

This will authenticate the Turborepo CLI with your [Vercel account](https://vercel.com/docs/concepts/personal-accounts/overview).

Next, you can link your Turborepo to your Remote Cache by running the following command from the root of your Turborepo:

With [global `turbo`](https://turborepo.dev/docs/getting-started/installation#global-installation) installed:

```sh
turbo link
```

Without global `turbo`:

```sh
npx turbo link
pnpm exec turbo link
pnpm exec turbo link
```

## Useful Links

Learn more about the power of Turborepo:

- [Tasks](https://turborepo.dev/docs/crafting-your-repository/running-tasks)
- [Caching](https://turborepo.dev/docs/crafting-your-repository/caching)
- [Remote Caching](https://turborepo.dev/docs/core-concepts/remote-caching)
- [Filtering](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters)
- [Configuration Options](https://turborepo.dev/docs/reference/configuration)
- [CLI Usage](https://turborepo.dev/docs/reference/command-line-reference)
