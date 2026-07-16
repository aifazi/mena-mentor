# MENA Mentor — Agent Guide

UAE business-formation / compliance SaaS. Turborepo monorepo (npm workspaces).

## Repository shape
- `apps/web` — Next.js 15 frontend (the only active app).
- `packages/backend` — FastAPI backend (async SQLAlchemy, Python 3.11).
- `packages/shared/types` — empty; do not assume exports exist.
- `apps/mobile` — reserved, empty. Do not scaffold.

## Frontend (`apps/web`)
- Commands: `npm run dev` (port 3000), `build`, `lint` (`next lint`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:watch`. Run from `apps/web/`.
- Path alias `@/*` → `src/*` (tsconfig + vitest).
- Bilingual `en`/`ar` with RTL. Strings in `src/i18n/en|ar.ts`; state via `useI18n` zustand store. Locale seeded from `locale` cookie via `seedLocale()` — add text to **both** locale files.
- `src/middleware.ts` route protection is UX-only (reads a forgeable `session_role` cookie). Real auth/authorization is enforced by the API (Bearer + CSRF).
- `next.config.js` defines **temporary** (`permanent: false`) redirects from legacy paths (`/admin/*`→`/admin-portal/*`, `/reports`→`/admin-portal/reports`, etc.) — do not recreate those old routes.
- Pre-commit (`npx lint-staged`) runs prettier + eslint on `apps/web` files. Commit message enforced by commitlint (conventional commits) + husky.

## Backend (`packages/backend`)
- Python 3.11. Run: `uvicorn app.main:app --reload` (port 8000). Lint/format: `ruff`.
- Migrations: `alembic upgrade head` (script location = `migrations`).
- Tests: `pytest` (requires Postgres on 5433 + Redis on 6380 via docker-compose). Run from `packages/backend/`.
  - **13 tests** (1 health + 12 auth) — all passing.
  - Uses `loop_scope="session"` (pytest-asyncio). On Windows: forces `WindowsSelectorEventLoopPolicy`.
  - `SlowAPIMiddleware` removed from test client to avoid `BaseHTTPMiddleware` anyio task-group loop mismatch.
  - CSRF is enforced in tests: each state-changing request first fetches `/api/v1/auth/csrf` for the cookie and `X-CSRF-Token` header.
  - `conftest.py` (in `tests/`) provides `engine`, `db_session`, `client`, `registered_user`, `auth_client`.
- API routers are mounted under `/api/v1` in `app/main.py`. Multi-tenancy: `OrgContextMiddleware` reads org slug from `x-org-slug` header (set by frontend middleware from subdomain).
- **CSRF is mandatory**: every state-changing request must send header `X-CSRF-Token` matching the `csrf_token` cookie, or returns 403. Exceptions: paths in `CSRFMiddleware.EXCLUDED_PREFIXES` (`/health`, `/api/v1/auth/{login,register,refresh,csrf,forgot-password,reset-password,accept-invite}`, `/api/v1/auth/mfa/`, `/api/v1/auth/email/`, `/api/v1/auth/oauth/`, `/api/v1/newsletter/{subscribe,unsubscribe}`, `/api/v1/wizard/`). Requests with `Authorization: Bearer <token>` also bypass CSRF.
- Auth: JWT access (15 min) + refresh (7 days) as cookies; API also accepts Bearer.
- **Self-referential model gotcha**: `ChartOfAccount.children` uses `cascade="all"` (NOT `delete-orphan`). Adding `delete-orphan` on a self-referential one-to-many with `backref` crashes SQLAlchemy mapper init at import time (`InvalidRequestError`). [packages/backend/app/models/accounting.py:29](packages/backend/app/models/accounting.py:29)

## Local dev via Docker
- `docker-compose up -d` starts everything. Host ports: **postgres 5433, redis 6380, backend 8001, web 3001, minio 9000/9001, mailpit 8025/1025**.
- `docker-compose.yml` uses `packages/backend/Dockerfile` for the backend (local dev). The root `Dockerfile` is separate (Railway monorepo build — see below).
- Backend env loaded from `.env` at repo root (pydantic-settings `env_file=.env`).

## Production deployment

- **Backend** — Railway project `mena-mentor-backend`. Deployed at `https://mena-mentor-backend-production.up.railway.app`. Health: `/health`.
  - Railway uses the **root `Dockerfile`** (copies `packages/backend/` into container). The `packages/backend/railway.json` directs builder to `DOCKERFILE` at root path.
  - `CORS_ORIGINS` env var must be **valid JSON** — Pydantic `Settings` parses list fields as JSON. Example: `["https://saas.aifazi.net"]` (double-quoted strings required).
  - Manage Railway env: `railway variable set KEY=VALUE --service mena-mentor-backend --skip-deploys && railway redeploy --service mena-mentor-backend --yes`.
- **Frontend** — Vercel project `web` at `saas.aifazi.net` (Cloudflare A + wildcard CNAME).
  - Deploy from `apps/web/`: `npx vercel deploy --prod --yes` (or via GitHub workflow).
  - GitHub auto-deploy workflows (`.github/workflows/cd-{production,staging}.yml`) use `amondnet/vercel-action@v42` with secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. If `VERCEL_TOKEN` is expired, generate a new one at https://vercel.com/account/tokens.
  - Vercel's `rootDirectory` must be set to `apps/web` in dashboard (not configurable via `vercel.json`). Currently configured manually.
- **Database** — Supabase ref `zylowxvgvlneyfaaachl` (Tokyo).
- **Storage** — Cloudflare R2 bucket `mena-mentor-documents`. S3 endpoint: `https://<account-id>.r2.cloudflarestorage.com`, region `auto`, path-style.
- **Redis** — Upstash. Rate limiter switches from `memory://` to Upstash when `REDIS_URL` does not contain `localhost`.
- **Email** — Resend SMTP: `smtp.resend.com:587` (TLS), API key as username + password.
- Root `.env` contains production secrets; used as local dev fallback **and** matches Railway env values. Do not commit changes to `.env` without verifying.

## CI / Workflows (`.github/workflows/`)
- `ci.yml` runs on push/PR to `main`/`develop`: lint → typecheck → backend tests (with Postgres + Redis service containers) → frontend tests → build.
- `cd-production.yml` deploys frontend to Vercel (`--prod`) on push to `main`.
- `cd-staging.yml` deploys frontend to Vercel (`--pre`) on push to `develop`.

## SaaS multi-tenancy (org subdomains)

- Every user has an optional `organization_id` FK to `organizations`. Users without an org are standalone.
- Orgs have a unique `slug`. Members access their org at `<slug>.saas.aifazi.net`. Root domain serves super-admin.
- Subdomain routing: frontend middleware sets `x-org-slug` header → `OrgContextMiddleware` reads it → `resolve_org_from_host()` looks up the org.
- **Registration:** Users always register as standalone `customer` (no `organization_name`). An admin must assign org access after approval.
- **Admin assigns org:** `PUT /api/v1/admin/users/{user_id}/organization` with body `{"organization_id": "..."}` sets the user's `organization_id`. Rejects if the user already belongs to another org. Requires `admin` or `super_admin` role.
- **Admin creates user:** `POST /api/v1/admin/users` — user is created without an `organization_id`. Must be assigned separately.
- **Employee invite:** `POST /api/v1/employees/invite` — if the invited user has no org, their `organization_id` is set to the inviter's org. Rejects if the user already belongs to a different org.
- **Super-admin:** `GET /api/v1/admin/organizations` lists all orgs. `GET /api/v1/admin/organizations/{id}` shows org details.
- **Org-scoped data:** `Organization`, `User`, `Employee`, `Department`, and `OrganizationModule` all carry `organization_id`. Queries filter by `current_user.organization_id`.
- **Registration creates Cloudflare DNS:** `POST /api/v1/auth/register` with `organization_name` calls `cloudflare.create_dns_record(slug)` to create a `CNAME <slug> → <ROOT_DOMAIN>`. Failure is logged but does not block registration.
- **Modules:** Enabled per-org via `OrganizationModule`. Public modules are auto-assigned to new orgs on registration.

## Conventions
- Commits: Conventional Commits, enforced by commitlint + husky (`feat(scope): ...`, `fix(scope): ...`).
- Branches: `main` (prod), `develop` (integration), `feature/*`, `fix/*`, `hotfix/*`.
