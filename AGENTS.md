# MENA Mentor — Agent Guide

UAE business-formation / compliance SaaS. Turborepo monorepo (npm workspaces).

## Repository shape
- `apps/web` — Next.js 15 frontend (the only active app).
- `packages/backend` — FastAPI backend (async SQLAlchemy, Python 3.11).
- `packages/shared/types` — empty; do not assume exports exist.
- `apps/mobile` — reserved, empty (Phase 2 Flutter). Do not scaffold.

## Frontend (`apps/web`)
- Commands (run from `apps/web`): `npm run dev` (port 3000), `build`, `lint` (`next lint`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:watch`.
- Path alias `@/*` → `src/*` (tsconfig + vitest). Prefer it over deep relative imports.
- i18n is bilingual `en`/`ar` with RTL. Strings live in `src/i18n/en.ts` (938 lines) and `src/i18n/ar.ts` (907 lines); state in `src/i18n/index.ts` (`useI18n` zustand store). Locale is seeded from the `locale` cookie via `seedLocale()` to avoid hydration mismatch — add UI text to **both** locale files.
- `src/middleware.ts` route protection is UX-only (reads a forgeable `session_role` cookie). Real auth/authorization is enforced by the API (Bearer + CSRF). Do not treat middleware as a security boundary.
- `next.config.js` defines permanent redirects from legacy paths (`/admin/*`, `/reports`, `/requests`, `/invoices`, `/settings`, `/notifications`) to new portals — do not recreate those old routes.
- Pre-commit (`npx lint-staged`) runs prettier + eslint on `apps/web` files.

## Backend (`packages/backend`)
- Python 3.11. Run: `uvicorn app.main:app --reload` (port 8000). Lint/format: `ruff`.
- Migrations: `alembic upgrade head` (script location = `migrations`).
- Tests: `pytest` (requires Postgres + Redis). Run from `packages/backend`.
  - **13 tests** (1 health + 12 auth) — all passing.
  - Uses `loop_scope="session"` (pytest-asyncio 1.4+) so async fixtures share one event loop.
  - On Windows: forces `WindowsSelectorEventLoopPolicy`; `SlowAPIMiddleware` removed from test client to avoid `BaseHTTPMiddleware` anyio task-group loop mismatch.
  - CSRF is enforced in tests: each state-changing request first fetches `/api/v1/auth/csrf` for the cookie and `X-CSRF-Token` header.
  - `conftest.py` provides `engine` (session-scoped, creates tables), `db_session` (rollback per test), `client` (httpx ASGI with SlowAPIMiddleware stripped), `registered_user`, `auth_client`.
- API routers are mounted under `/api/v1` in `app/main.py`. Multi-tenancy: `OrgContextMiddleware` reads org slug from `x-org-slug` header (set by frontend middleware from subdomain).
- **CSRF is mandatory**: every state-changing POST/PUT/PATCH/DELETE must send header `X-CSRF-Token` equal to the `csrf_token` cookie, or it returns 403. Exceptions: paths under `EXCLUDED_PREFIXES` in `app/core/middleware.py` (login, register, refresh, csrf, mfa, email verification, newsletter subscribe/unsubscribe, wizard, health). Requests with `Authorization: Bearer <token>` also bypass CSRF.
- Auth: JWT access (15 min) + refresh (7 days) as cookies; API also accepts Bearer. `SECRET_KEY` must be ≥32 chars (set in `.env`).

## Local dev via Docker
- `docker-compose up -d` starts everything. Host ports differ from README: **postgres 5433, redis 6380, backend 8001, web 3001, minio 9000/9001, mailpit 8025/1025**.
- Backend env from `.env` at repo root (pydantic-settings `env_file=.env`).

## SaaS multi-tenancy (org subdomains)

- Every user has an optional `organization_id` FK to `organizations`. Users without an org are standalone.
- Orgs have a unique `slug`. Members access their org at `<slug>.saas.aifazi.net`. Root domain serves super-admin.
- Subdomain routing: frontend middleware sets `x-org-slug` header → `OrgContextMiddleware` reads it → `resolve_org_from_host()` looks up the org.
- **Registration with org:** `POST /api/v1/auth/register` with `organization_name` creates a new `Organization`, sets the user as `org_admin`, creates a Cloudflare CNAME DNS record for the subdomain, and enables public modules. Without `organization_name`, the user registers as a standalone `customer`.
- **Admin creates user (no org):** `POST /api/v1/admin/users` — user is created without an `organization_id`. There is no endpoint to assign an existing user to an existing org post-creation.
- **Employee invite (assigns to org):** `POST /api/v1/employees/invite` — if the invited user has no org, their `organization_id` is set to the inviter's org. Rejects if the user already belongs to a different org.
- **Super-admin:** `GET /api/v1/admin/organizations` lists all orgs. `GET /api/v1/admin/organizations/{id}` shows org details. The `super-admin` frontend page (`/super-admin`) displays the org list with user counts.
- **Org-scoped data:** `Organization`, `User`, `Employee`, `Department`, and `OrganizationModule` all carry `organization_id`. Queries filter by `current_user.organization_id`.
- **Registration creates Cloudflare DNS:** `POST /api/v1/auth/register` with `organization_name` calls `cloudflare.create_dns_record(slug)` to create a `CNAME <slug> → <ROOT_DOMAIN>`. Failure is logged but does not block registration.
- **Modules:** Enabled per-org via `OrganizationModule`. Public modules are auto-assigned to new orgs on registration.

## Production deployment

- **Backend** — Railway project `mena-mentor-backend`. Deployed at `https://mena-mentor-backend-production.up.railway.app`. Health: `/health`.
- **Frontend** — Vercel project `web`, auto-deploys from GitHub `main`. Custom domain `saas.aifazi.net` (Cloudflare A + wildcard CNAME).
- **Database** — Supabase ref `zylowxvgvlneyfaaachl` (Tokyo). DB host: `db.<ref>.supabase.co:5432/postgres`.
- **Storage** — Cloudflare R2 bucket `mena-mentor-documents`. S3 endpoint: `https://<account-id>.r2.cloudflarestorage.com`, region `auto`, path-style.
- **Redis** — Upstash. Rate limiter switches from `memory://` to Upstash when `REDIS_URL` does not contain `localhost`.
- **Email** — Resend SMTP: `smtp.resend.com:587` (TLS), API key as username + password.
- Railway env vars are managed via `railway variable set KEY=VALUE --service mena-mentor-backend --skip-deploys`. After changes, `railway redeploy --service mena-mentor-backend --yes`.
- Root `.env` is **not** deployed — it is a local dev fallback. Railway env vars override it.

## Conventions
- Commits: Conventional Commits, enforced by commitlint + husky (`feat(scope): ...`, `fix(scope): ...`). Pre-commit runs `npx lint-staged` (prettier + eslint on `apps/web`).
- Branches: `main` (prod), `develop` (integration), `feature/*`, `fix/*`, `hotfix/*`.
- CI (`.github/workflows/ci.yml`) runs in order: lint → typecheck → backend tests → frontend tests → build. Backend tests spin up Postgres/Redis service containers (`test_db` / `test_user` / `test_password`).
