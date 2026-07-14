# MENA Mentor — Agent Guide

UAE business-formation / compliance SaaS. Turborepo monorepo.

## Repository shape
- `apps/web` — Next.js 15 frontend (the only built app).
- `packages/backend` — FastAPI backend (async SQLAlchemy).
- `packages/shared` — shared TS types; currently an **empty stub**, do not assume exports exist.
- `apps/mobile` — reserved, empty (Phase 2 Flutter). Do not scaffold yet.
- Root `npm run` scripts delegate to turbo: `dev`, `build`, `lint`, `typecheck`, `test`, `clean`.

## Frontend (`apps/web`)
- Commands (run from `apps/web`): `npm run dev` (port 3000), `build`, `lint` (`next lint`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:watch`.
- Path alias `@/*` → `src/*` (tsconfig + vitest). Prefer it over deep relative imports.
- i18n is bilingual `en`/`ar` with RTL. Strings live in `src/i18n/en.ts` and `src/i18n/ar.ts`; state in `src/i18n/index.ts` (`useI18n` zustand store). Locale is seeded from the `locale` cookie via `seedLocale()` to avoid hydration mismatch — add UI text to **both** locale files.
- `src/middleware.ts` route protection is UX-only (reads a forgeable `session_role` cookie). Real auth/authorization is enforced by the API (Bearer + CSRF). Do not treat middleware as a security boundary.
- `next.config.js` defines permanent redirects from legacy paths (`/admin/*`, `/reports`, `/requests`, `/invoices`, `/settings`, `/notifications`) to new portals — do not recreate those old routes.

## Backend (`packages/backend`)
- Python 3.14 (tested). Run: `uvicorn app.main:app --reload` (port 8000). Lint/format with `ruff`.
- Migrations: `alembic upgrade head` (script location = `migrations`).
- Tests: `pytest` (requires `DATABASE_URL` asyncpg Postgres + `REDIS_URL`). Run from `packages/backend`.
  - **13 tests** (1 health + 12 auth) — all passing.
  - Uses `loop_scope="session"` (pytest-asyncio 1.4+) so async fixtures share one event loop.
  - On Windows: forces `WindowsSelectorEventLoopPolicy`; `SlowAPIMiddleware` removed from test client to avoid `BaseHTTPMiddleware` anyio task-group loop mismatch.
  - CSRF is enforced in tests: each state-changing request first fetches `/api/v1/auth/csrf` for the cookie and `X-CSRF-Token` header.
  - `conftest.py` provides `engine` (session-scoped, creates tables), `db_session` (rollback per test), `client` (httpx ASGI), `registered_user`, `auth_client`.
- API routers are mounted under `/api/v1` in `app/main.py`. Notable shared prefixes: `auth` also hosts the `account` router; `admin` also hosts `employees`, `teams`, `tickets`. Register any new router in `app/main.py`.
- **CSRF is mandatory**: every state-changing request (POST/PUT/PATCH/DELETE) except `/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/auth/csrf` must send header `X-CSRF-Token` equal to the `csrf_token` cookie, or it returns 403. Any curl/scripted client or API test must fetch the CSRF token first.
- Auth: JWT access (15 min) + refresh (7 days) as cookies; API also accepts Bearer. `SECRET_KEY` must be ≥32 chars (set in `.env`).
- External services: Postgres, Redis, MinIO (S3-compatible, bucket `mena-mentor-documents`), Mailpit (SMTP), Jitsi (video), Typesense (search — **not** in docker-compose).

## Local dev via Docker
- `docker-compose up -d` starts everything. Host ports differ from the README: **postgres 5433, redis 6380, backend 8001, web 3001, minio 9000/9001, mailpit 8025/1025**. The README's `localhost:3000`/`8000` are stale.
- Backend env comes from `.env` at repo root (pydantic-settings `env_file=.env`).

## Conventions
- Commits: Conventional Commits, enforced by commitlint + husky (`feat(scope): ...`, `fix(scope): ...`). Pre-commit runs lint-staged (prettier + eslint on `apps/web`).
- Branches: `main` (prod), `develop` (integration), `feature/*`, `fix/*`, `hotfix/*`.
- CI (`.github/workflows/ci.yml`) runs in order: lint → typecheck → backend tests → frontend tests → build. Backend tests spin up Postgres/Redis service containers (`test_db` / `test_user` / `test_password`).
