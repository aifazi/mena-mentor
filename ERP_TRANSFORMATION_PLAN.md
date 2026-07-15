# ERP Transformation Plan — MENA Mentor → General-Purpose Multi-Tenant ERP

Status: **Active — Phase 1 complete, Phase 1A complete (9/9), Phase 1.5 5/8 done, Phase 1B in progress**
Scope: Turn the existing UAE-consultancy SaaS into a general-purpose, modular, multi-tenant ERP.
Modules targeted (in build order): **Accounting backbone → Inventory & Procurement → CRM/Sales → Projects & Costing → Payroll**

---

## 0. Where we're starting from

Current stack: Next.js 15 (App Router) + FastAPI (async SQLAlchemy) + PostgreSQL (Supabase) + Redis (Upstash) + R2 storage. Turborepo monorepo, npm workspaces.

Already usable as ERP foundations:
- Multi-tenancy via `Organization` + subdomain routing + `organization_id` FK on most tables.
- A boolean `Module` / `OrganizationModule` toggle table.
- RBAC: `Role.permissions` (string array) + `require_permission()` FastAPI dependency, mirrored permission catalog in `apps/web/src/lib/roles.ts`.
- JWT + CSRF auth, MFA token flow.
- Domain models worth keeping/generalizing: Employee/Department/Designation, Leave, Customer, Lead, Application, Document, Ticket, Appointment, Invoice/Payment, dynamic Forms.

Not usable as-is / needs rework:
- ~~Module toggles have no manifest, no dependency graph, no auto-registered permissions, no per-module migrations.~~ ✅ **Fixed in Phase 1** — ModuleRegistry with 13 manifests, dependency graph, permission auto-registration.
- ~~Frontend nav is hardcoded per portal folder, not module-driven.~~ ✅ **Fixed in Phase 1** — PortalShell now renders nav from module API with hardcoded fallback.
- ~~Roles are global, not per-organization.~~ ✅ **Fixed in Phase 1** — `Role.organization_id` added, org-scoped CRUD endpoints, cloned system roles on org creation.
- `Invoice`/`Payment` are consultancy-invoice shaped, not double-entry accounting.
- Domain language is UAE-consultancy specific (Application, FreeZone, consultant roles) — needs to become vertical-agnostic with the UAE-specific bits becoming *one optional module* rather than the core. 🟡 **Partial** — `uae_formation` module manifest + Service/FreeZone models moved.

---

## 1. Target architecture: the module framework

This is the highest-leverage phase — every ERP module (including the four you picked) plugs into this, so it must be right before building on top of it.

**Status: ✅ Complete** (all sub-items shipped)

### 1.1 Module manifest
Replace the current `Module` row (key/name/description/icon) with a manifest-driven registration. Each module lives at `packages/backend/app/modules/<key>/` (backend) and `apps/web/src/modules/<key>/` (frontend), and declares:

```python
# packages/backend/app/modules/inventory/manifest.py
MODULE = ModuleManifest(
    key="inventory",
    name="Inventory & Warehousing",
    version="1.0.0",
    category="operations",
    depends_on=["accounting"],          # hard dependency — accounting must be enabled first
    permissions=[
        Permission("inventory:view", "View stock levels"),
        Permission("inventory:manage", "Create/adjust items & stock"),
        Permission("inventory:transfer", "Transfer stock between warehouses"),
    ],
    nav_entries=[
        NavEntry(label="Inventory", icon="package", route="/erp/inventory", permission="inventory:view"),
    ],
    seed_fn="app.modules.inventory.seed:seed_defaults",   # optional: default warehouses/UOMs on enable
    migration_prefix="inv_",             # alembic migrations namespaced per module
)
```

A `ModuleRegistry` loaded at app startup scans `app/modules/*/manifest.py`, validates the dependency graph (topological sort, reject cycles/missing deps), and is the single source of truth for: what permissions exist, what nav entries exist, what enable/disable does.

### 1.2 Enable/disable lifecycle
`PUT /api/v1/organizations/modules` becomes a lifecycle call, not just a boolean flip:
- **On enable**: check `depends_on` are already enabled → run `seed_fn` (e.g., seed default Chart of Accounts, default warehouse) → merge the module's permissions into the org's available permission catalog → return updated nav.
- **On disable**: soft-hide (module's data stays, nav disappears, API routes 403 with "module not enabled" rather than 404) — never destructive by default. A separate explicit "uninstall" action (super-admin only) is required to purge data, and is blocked if dependent modules are still enabled.

### 1.3 Frontend: module-driven navigation
Today `admin-portal`/`portal` folders are hardcoded route trees. Replace the sidebar with a nav builder that:
1. Calls `GET /organizations/modules` (already exists, just needs enrichment) to get `{key, enabled, nav_entries}` per module.
2. Filters `nav_entries` by the current user's permissions (already have `useAuth`/permissions client-side).
3. Renders sidebar sections grouped by module category (Finance, Operations, Sales, HR, Admin).

Each module owns its own route segment under `apps/web/src/app/erp/<module-key>/`, so adding a module doesn't touch other modules' code.

### 1.4 Per-organization custom roles
- `Role` gets `organization_id` (nullable — null = system/global template role like `admin`, `owner`).
- New orgs get cloned copies of system role templates (`owner`, `admin`, `member`) on registration; org admins can then create custom roles (`GET/POST/PUT /api/v1/roles`) scoped to their org, composed from any permission currently unlocked by their enabled modules.
- `require_permission()` stays the same shape — no change needed to route protection code, just to where permissions come from.

### 1.5 Rename/generalize the vertical-specific bits
- `Application`, `FreeZone`, `consultant` role, wizard flow → extract into an optional **"UAE Business Setup"** module (`uae_formation`) that ships disabled-by-default for new generic orgs, but stays enabled for the existing MENA Mentor org so nothing breaks for current users.
- Generic replacements become core: `Customer`→ keep as core CRM entity (all businesses have customers), `Lead` → core CRM.

**Deliverable of Phase 1**: module registry + lifecycle endpoints + dynamic frontend nav + per-org roles, proven by converting the 12 existing modules (dashboard, organization, hr, leave, forms, requests, tickets, documents, appointments, customers, invoices, tasks) to the new manifest format with zero behavior change. This is the regression-safe way to validate the framework before adding new modules.

---

### ✅ Phase 1 completion details

| Item | Status | Notes |
|------|--------|-------|
| **1.1 Module manifest** | ✅ Complete | `ModuleManifest`/`Permission`/`NavEntry` Pydantic models at `app/modules/__init__.py` |
| **ModuleRegistry** | ✅ Complete | Auto-discovers `app/modules/*/manifest.py`, validates dependency graph via `topological_sort()` |
| **Module manifests** | ✅ Complete | 13 manifests: dashboard, organization, hr, leave, forms, requests, tickets, documents, appointments, customers, invoices, tasks, uae_formation |
| **1.2 Enable/disable lifecycle** | ✅ Complete | `PUT /organizations/modules` checks `depends_on` before enabling; `seed_fn` field reserved on manifest but not yet wired |
| **1.3 Frontend dynamic nav** | ✅ Complete | `useModuleNav` hook fetches `GET /organizations/modules`; PortalShell renders nav from API data, falls back to hardcoded arrays; `NAV_ICONS` map resolves short icon names to SVG paths |
| **1.4 Per-org custom roles** | ✅ Complete | `Role.organization_id` added (nullable FK); `GET/POST/PUT/DELETE /organizations/roles` for org-scoped CRUD; `PUT /organizations/members/{id}/roles` for member role assignment; system roles cloned as editable org copies on org creation |
| **1.5 Generalize UAE bits** | 🟡 Partial (5/8 done) | `uae_formation` module manifest created with 11 permissions + 6 nav entries; `Service`, `FreeZone`, `Application`, `ApplicationStage`, `UaeCustomerProfile` models; wizard + services API; frontend wizard + services pages moved into module |

### 🔜 1.5 remaining work

| Item | Status | Notes |
|------|--------|-------|
| Move `Application`/`ApplicationStage` models | ✅ Complete | Moved to `app/modules/uae_formation/models/application.py` with backward-compatible re-export |
| Move `Customer` UAE fields (residency_status, setup_type, etc.) | ✅ Complete | `UaeCustomerProfile` model in module; data migrated; fields removed from `Customer`/`BusinessProfile`; `BusinessProfile` table dropped |
| Move wizard endpoint | ✅ Complete | Moved to `app/modules/uae_formation/api/wizard.py` with backward-compatible re-export |
| Move services API | ✅ Complete | Moved to `app/modules/uae_formation/api/services.py` with backward-compatible re-export |
| Move frontend wizard page | ✅ Complete | Component moved to `apps/web/src/modules/uae-formation/wizard-page.tsx`, route re-exports |
| Move frontend services pages | ✅ Complete | Moved to `apps/web/src/modules/uae-formation/services-page.tsx` + `service-detail-page.tsx`, route re-exports |
| Move i18n UAE strings | 🟡 Deferred | Module components consume core i18n via `useI18n()` — separating into module-level i18n requires i18n system restructuring (out of scope for 1.5) |

---

## 1A. Authentication & identity, hardened for all user types

**Status: ✅ All 9 gaps shipped**

### Current state (already solid, worth keeping)
JWT access (15 min) + refresh (7–30 days) as httpOnly cookies with rotation and reuse detection, Bearer support for API clients, CSRF double-submit cookie on state-changing requests, TOTP-based MFA with a proper login-time challenge (`mfa_token` → `/account/mfa/challenge`), per-device session listing (`/account/sessions`) with revoke/revoke-all, rate limiting on `/auth/login` (5/min), bcrypt password hashing. This is a good base — the gaps below are additive, not a rewrite.

### Gaps closed — completion status

| # | Gap | Status | Implementation |
|---|-----|--------|----------------|
| 1 | Password-reset flow | ✅ Complete | `POST /auth/forgot-password` (signed, single-use, bcrypt-hashed token, 30 min expiry) + `POST /auth/reset-password` (validates token, sets new password, invalidates all refresh tokens) + frontend page at `/(auth)/reset-password/page.tsx` |
| 2 | MFA recovery codes | ✅ Complete | `MfaBackupCode` model; 8 codes generated at MFA-enable time, shown once; `POST /mfa/challenge` accepts backup codes; `GET /mfa/backup-codes` (remaining count); `POST /mfa/backup-codes/regenerate` |
| 3 | Account lockout / backoff | ✅ Complete | `failed_login_attempts` + `locked_until` columns on `User`; progressive backoff (5→10→20 min after 5 failed attempts); resets on successful login or password reset; 429 with remaining seconds |
| 4 | Invite-token flow (no plaintext passwords) | ✅ Complete | Admin-created users get signed invite link (`/accept-invite?token=...`); `POST /auth/accept-invite` sets password + verifies email; no password ever in email |
| 5 | SSO/OAuth | ✅ Complete | `oauth_identities` table + `GET /auth/oauth/{provider}/login` (redirect) + `GET /auth/oauth/{provider}/callback` (handles code exchange) — Google & Microsoft; auto-creates/links accounts; frontend OAuth buttons on login page; `/auth/callback` page for token capture |
| 6 | Differentiated auth policy per tier | ✅ Complete | `require_role("super_admin")` enforces MFA is enabled; super_admin gets 5-min access token TTL (vs 15-min default) via `SUPER_ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES` config |
| 7 | Auth event audit trail | ✅ Complete | `_log_auth_event()` helper logs to `AuditLog` for: login success/failure/locked, password reset, MFA enable/disable, backup code regenerate, invite acceptance |
| 8 | Org-boundary check at login | ✅ Complete | Login validates `x-org-slug` header; rejects if user doesn't belong to org (super_admin bypasses) |
| 9 | Impersonation for support | ✅ Complete | `POST /admin/users/{user_id}/impersonate` — 15-min token, audit-logged |

### Suggested endpoint additions
```
POST /api/v1/auth/forgot-password
POST /api/v1/auth/reset-password
POST /api/v1/account/mfa/backup-codes/regenerate
POST /api/v1/auth/oauth/{provider}/start
GET  /api/v1/auth/oauth/{provider}/callback
POST /api/v1/auth/accept-invite
POST /api/v1/admin/users/{user_id}/impersonate   (super_admin only, audit-logged)
```

---

## 1B. Customer & organization management — main portal improvements

**Status: 🟡 In progress (backend complete, frontend list+detail done)**

Today, `customers.py` and `organizations.py` exist as backend APIs, but there is **no dedicated frontend page for either** in `admin-portal` (only `appointments, employees, mail, newsletter, reports, roles, teams, tickets, users, leads`) and `super-admin` is a single `page.tsx`. This is the biggest visible gap between "backend supports it" and "an admin can actually do it."

### 1B.1 Admin-portal: Customers
New `apps/web/src/app/admin-portal/customers/` section:
- List view: searchable/filterable table (status, account manager, org if applicable) backed by the existing `GET /customers` (needs pagination + filter params added).
- Detail view: profile, linked user account, applications/leads/tickets/invoices timeline (reuse the aggregation pattern already built for `GET /admin/users/{id}/profile`), account-manager assignment, notes.
- Inline edit: profile fields, status (active/inactive), account manager — permission-gated on `customers:manage`.
- Bulk actions: reassign account manager, export to CSV.

### 1B.2 Super-admin: Organizations
Expand the single `super-admin/page.tsx` into a proper section, `apps/web/src/app/super-admin/organizations/`:
- List + create org (currently there's no `POST /admin/organizations` — orgs are only created implicitly at registration; add an explicit create-org endpoint for super-admins provisioning orgs directly).
- Org detail page: profile (name, logo, settings), member list with role management (reuses `organizations.py` member endpoints), module enablement toggles (reuses/extends the module UI from Phase 1), billing/plan tier if you add subscription billing later, suspend/reactivate/delete-org actions (soft-delete with a confirmation + data-retention window, not a hard delete).
- Usage/health widgets per org: user count, storage used, last activity — cheap wins once the module framework's per-module metrics exist.

### 1B.3 Backend additions — completion status

| Endpoint | Status | Notes |
|----------|--------|-------|
| `GET /api/v1/admin/customers` (paginated) | ✅ Complete | Paginated with search + status + account_manager filter |
| `GET /api/v1/admin/customers/{id}` | ✅ Complete | Full customer detail with UAE profile + counts |
| `PUT /api/v1/admin/customers/{id}` | ✅ Complete | Inline edit (name, contact, account manager) |
| `POST /api/v1/admin/organizations` | ✅ Complete | Added in Phase 1 work (admin.py line 1089) |
| `PUT /api/v1/admin/organizations/{id}` | ✅ Complete | Added in Phase 1 work (admin.py line 1145) |
| `POST /api/v1/admin/organizations/{id}/suspend` | ✅ Complete | Dedicated suspend endpoint with status check |
| `POST /api/v1/admin/organizations/{id}/reactivate` | ✅ Complete | Dedicated reactivate endpoint with status check |
| `GET /api/v1/admin/organizations/{id}/usage` | ❌ | Not built |

---

## 1C. Platform-wide customization framework ("editable by admins with access")

**Status: ⬜ Not started**

Your requirement — *"make everything editable and customizable from the main portal or by admins with access"* — is a distinct, cross-cutting capability rather than a single module. It's the difference between an ERP that needs a developer for every tweak and one where an admin can reconfigure it themselves. Concretely, this means:

1. **Custom fields on core entities.** A generic `custom_field_definitions` table (org-scoped: entity_type, key, label, field_type, options, required, visible_to) + a `custom_field_values` JSONB column (or side table) on the entities that need it (Customer, Lead, Deal, Item, Employee, Project...). Admins add fields from the UI; forms and detail pages render them automatically without code changes. The existing `FormDefinition`/dynamic-forms model already proves this pattern works in this codebase — generalize it beyond the current "Forms" module into a shared primitive every module can use.
2. **Configurable statuses/pipelines.** Deal stages, ticket statuses, project statuses, lead stages — currently likely hardcoded enums/strings in a few places. Move these to org-scoped, admin-editable lists (`pipeline_stages` table: entity_type, org_id, key, label, order, color, is_terminal) so an admin can rename "Negotiation" to whatever fits their sales process, add/remove/reorder stages, without a deploy.
3. **Branding/white-label settings.** `Organization.settings` (JSONB) already exists — formalize it into a schema (logo, primary color, email sender name, custom domain) surfaced in an org "Branding" settings page, applied to the frontend theme and outbound emails per-org.
4. **Permission-gated inline editing everywhere.** A shared frontend pattern (one `<EditableField>`/`<EditableCard>` component wired to the permission system already in `lib/roles.ts`) so any admin screen can expose "click to edit" on fields the current user has `*:manage` permission for, rather than building a bespoke edit form per page. This is mostly a frontend-conventions decision, cheap to standardize now while the codebase is still small.
5. **Feature flags per org**, riding on the module system from Phase 1 — an org-level `config` JSONB already exists on `OrganizationModule` for exactly this (e.g., "which invoice numbering scheme", "require 2-person approval on POs over X").

| Sub-item | Status | Notes |
|----------|--------|-------|
| Custom fields on core entities | ❌ | `custom_field_definitions` + `custom_field_values` table needed |
| Configurable statuses/pipelines | ❌ | `pipeline_stages` table needed |
| Branding/white-label settings | 🟡 Partial | `Organization.settings` JSONB exists, not formalized into schema |
| Permission-gated inline editing | ❌ | Frontend `<EditableField>` pattern not built |
| Feature flags per org | 🟡 Partial | `OrganizationModule` config JSONB exists, not used by UI yet |

This framework is best built **alongside Phase 1** (module framework) since custom fields, pipelines, and module config all live in the same "org admin can reconfigure this" conceptual bucket, and the ERP modules in Phases 3–6 should be built to *use* this framework from day one rather than retrofitted later.

---

## 1D. Website & UI redesign

**Status: ⬜ Not started**

### Current state — worth knowing before redesigning it
This isn't a blank slate or a generic template. There's already a genuine, deliberate design system in place:
- A dark "marketing" theme (teal `hsl(188 80% 27%)` ≈ `#0B6E7C` primary, **Space Grotesk** display / **IBM Plex Sans** body / **IBM Plex Mono** utility, a signature **corner-cut** motif — one clipped corner on cards/badges/buttons instead of rounded corners — plus gradient-text and glass-card blur treatments), and a separate, deliberately lighter **`.portal-shell`** theme scoped to the authenticated app (white cards, softer shadows) so marketing and product don't compete for the same register. That split is a real decision, not an accident.
- A genuine component kit in `components/ui/` (button, card, dialog, dropdown-menu, table, tabs, toast, select, avatar, skeleton...) — shadcn/Radix-based, not raw ad-hoc markup.
- Marketing content lives in `(public)/{about,blog,contact,services}`.

What needs to change isn't "start over" — it's: (a) the brand and copy are still UAE-formation-consultancy specific ("MENA Mentor") and need to generalize for the ERP pivot, and (b) the component kit needs extending to cover ERP-grade data density (tables, forms, dashboards) that a consultancy CRM never needed.

### Redesign scope, by surface
1. **Marketing/public site** (`(public)/*`, homepage) — content and visual rewrite for the new positioning ("ERP for any business" instead of UAE company formation). Recommend **keeping** the teal + corner-cut identity as the throughline — it's a distinctive point of view worth carrying forward — but revisiting hero content, service copy, and imagery so nothing reads as UAE-specific anymore.
2. **Auth pages** (login/register/forgot-password/MFA/accept-invite) — bring under the same token system and design the new flows from the auth-hardening plan (password reset, SSO buttons, invite-accept) as real screens from the start, not bolted on after the backend ships.
3. **App shell** (admin-portal / portal / super-admin sidebar + nav) — needs a structural redesign anyway to support Phase 1's module-driven dynamic navigation (sections appear/disappear per enabled module). Do the visual redesign of the shell alongside that engineering change rather than twice.
4. **Data-dense screens** (tables, forms, detail views) — an ERP lives and dies on tables + forms + detail panels. Extend `components/ui/` with what a consultancy CRM didn't need as heavily: sortable/filterable/resizable data tables, multi-step forms, split-panel detail views, a command palette / quick-search, bulk-action toolbars, empty states, and a consistent stat-card pattern for dashboards.
5. **New module UI** (Accounting, Inventory, CRM, Projects, Payroll) — build these against the refreshed kit as each ships in Phases 2–6, so they're consistent by construction instead of needing a follow-up redesign pass later.

### Suggested approach — two passes
**Pass 1 — design system refresh (once, up front):**
- Lock a small token set: confirm the teal-forward palette (or add one deliberate second accent for the rebrand), keep the Space Grotesk/IBM Plex pairing and the corner-cut signature, formalize the existing marketing-dark vs. portal-light shadow split.
- Extend `components/ui/` with the ERP-grade primitives above, built as reusable components rather than one-offs per module.
- Redesign the app shell navigation in step with Phase 1's dynamic module nav.

**Pass 2 — page-by-page rollout, prioritized by usage:**
1. App shell + dashboard (used every session, by everyone — highest leverage).
2. Auth flow (first impression, and where the new security features surface).
3. Marketing homepage + core public pages.
4. Remaining admin-portal/portal screens, module by module, riding along with each ERP module's build phase (2–6) rather than as a separate redesign backlog.

### How I'd actually execute the pixel-level work
When we move from planning to building this, I'd audit the current tokens and components first, then propose a small revised token set plus 2–3 key screens as a concrete, reviewable design before touching everything else — rather than a wall of "modern, clean" adjectives. Happy to start that whenever you want to move from plan to build on this piece.

---

## 2. Accounting backbone (prerequisite for Inventory, CRM invoicing, Payroll, Projects costing)

All four of your chosen modules need to post financial transactions somewhere. Build this once, correctly, rather than bolting ad-hoc `amount` columns onto each module.

### 2.1 Core tables
- `chart_of_accounts` (org-scoped, hierarchical: type=asset/liability/equity/revenue/expense, parent_id, code, is_system)
- `journal_entries` + `journal_entry_lines` (double-entry: every entry balances debits=credits; lines reference `account_id`, optional `dimension` fields: `department_id`, `project_id`, `customer_id`, `vendor_id` for later reporting cuts)
- `fiscal_periods` (org-scoped open/closed periods to prevent posting into closed months)
- `currencies` + `exchange_rates` (multi-currency from day one, since this is now general-purpose — don't hardcode AED)

### 2.2 Ledger service
A single `LedgerService.post_entry(org_id, lines, source_type, source_id, memo)` that every other module calls (AR invoice posted → journal entry; AP bill posted → journal entry; stock movement with a costing impact → journal entry; payroll run → journal entry). This is the seam that keeps modules decoupled but financially consistent.

### 2.3 Extend existing Invoice/Payment into full AR, add AP
- `Invoice` gains `organization_id`, line items (`invoice_lines`), and posts to the ledger on issue/payment.
- New: `Vendor`, `Bill`, `bill_lines`, `vendor_payments` (AP mirror of AR).
- Reports unlocked: Trial Balance, P&L, Balance Sheet, AR/AP aging — these become the "Accounting" module's own nav entries (`/erp/accounting/reports/*`).

---

## 3. The four modules, in build order

### 3.1 Inventory & Procurement
- **Inventory**: `Item` (SKU, UOM, item_type: stock/service/non-stock), `Warehouse`, `StockLevel` (item × warehouse × qty), `StockMovement` (in/out/transfer/adjustment, always creates a ledger entry via `LedgerService` when perpetual costing is on — average cost method to start; FIFO/standard cost as a later refinement).
- **Procurement**: `Vendor` (shared with AP above), `PurchaseOrder` + `po_lines` (status: draft→sent→partially_received→received→closed), `GoodsReceipt` (receiving against a PO updates `StockLevel` + posts ledger entry), then flows into `Bill` (AP) from §2.3.
- Depends on: `accounting`. Optional soft-dependency on `projects` (POs can be tagged to a project for cost tracking).

### 3.2 CRM / Sales pipeline
- Generalize existing `Lead` → add `Deal`/`Opportunity` (stage: new→qualified→proposal→negotiation→won/lost, `pipeline_id` for custom pipelines per org), `Quote`/`Estimate` + `quote_lines` (convertible to a `SalesOrder`).
- `SalesOrder` + `sales_order_lines` → on fulfillment, decrements `StockLevel` (if item is a stock item) and generates an AR `Invoice`.
- Depends on: `accounting`. Soft-dependency on `inventory` (sales orders for stock items need it; service-only businesses can enable CRM/Sales without Inventory).

### 3.3 Projects & Costing
- `Project` (org-scoped, budget, status), `ProjectTask` (can reuse/extend existing `Task` model), `Timesheet`/`TimeEntry` (hours logged by employee against a project/task), `ProjectExpense`.
- Costing: every `JournalEntryLine`, `StockMovement`, and `TimeEntry` that carries a `project_id` rolls up into a project P&L (budget vs. actual) view.
- Depends on: `accounting`. Soft-dependency on `hr` (timesheets need Employee) and `inventory` (materials consumed on a project).

### 3.4 Payroll
- `SalaryStructure` (per employee: basic, allowances, deductions as JSONB or structured components table), `PayrollRun` (period, org-scoped, draft→processed→paid), `Payslip` (generated per employee per run, references `LeaveType` balances already in the system for unpaid-leave deductions), posts a single summarized journal entry per run (salary expense, payable, deductions) rather than one per employee for ledger sanity.
- Depends on: `accounting`, `hr` (existing Employee/Department module — already built).
- This is the most regulated module (WPS in UAE, end-of-service gratuity, etc. if UAE customers matter) — flag country-specific payroll rules as a **sub-module/plugin point** (`payroll.rules.<country>`) so it stays general-purpose at the core with country packs layered on.

---

## 4. Suggested delivery order & rough sizing

| Phase | Scope | Size | Status |
|---|---|---|---|---|
| 1 | Module framework (manifest, registry, lifecycle, dynamic nav, per-org roles) — migrate existing 12 modules onto it | 2–3 weeks | ✅ Complete |
| 1A | Auth hardening (password reset, MFA backup codes, account lockout, invite-token flow, audit trail, SSO, auth policy, org check, impersonation) | 1.5–2 weeks | ✅ Complete (9/9) |
| 1.5 | Generalize UAE-specific bits into optional `uae_formation` module | 1 week | 🟡 5/8 done (models, API, frontend pages moved; i18n remaining) |
| 1B | Customer & Organization management portals (admin-portal Customers section, super-admin Organizations section, suspend/reactivate org endpoints) | 1.5–2 weeks | 🟡 In progress (backend done, frontend list+detail done) |
| 1C | Platform-wide customization framework (custom fields, configurable pipelines/statuses, branding settings, permission-gated inline editing pattern) | 2 weeks | ⬜ Not started |
| 1D | Design system refresh + app-shell redesign (token set, extended component kit, module-driven nav visuals) — Pass 1 only; Pass 2 (page rollout) rides along Phases 2–6 | 1.5–2 weeks | ⬜ Not started |
| 2 | Accounting backbone (CoA, journal entries, ledger service, fiscal periods, multi-currency) + AR/AP extension | 2–3 weeks | ⬜ Not started |
| 3 | Inventory & Procurement module | 2 weeks | ⬜ Not started |
| 4 | CRM/Sales pipeline module | 1.5–2 weeks | ⬜ Not started |
| 5 | Projects & Costing module | 1.5 weeks | ⬜ Not started |
| 6 | Payroll module (core + UAE rules pack) | 2 weeks | ⬜ Not started |
| 7 | Cross-module reporting/BI dashboard | 1–2 weeks | ⬜ Not started |

(Sizing assumes one full-stack engineer at a steady pace. Phases 1, 1A, 1B, 1C are foundational and largely independent of each other — 1A and 1B in particular can be parallelized with 1/1C if you have more than one engineer. Phases 3–6 only share the accounting seam and can also be parallelized once Phase 2 lands.)

## 5. Immediate next steps
1. **Deploy to production** — deploy backend to Railway (off-peak) + verify frontend auto-deploy on Vercel.
2. **Phase 1.5 cont'd** — move deeper UAE-specific code (Application model, wizard endpoint, services API) into `uae_formation` module.
3. **Phase 1B** — build admin-portal Customers section and expand super-admin Organizations UI.
4. **Phase 1A gaps** — SSO/OAuth, org-boundary check at login, impersonation, differentiated auth policy.
5. **Phase 2** — Accounting backbone (Chart of Accounts, journal entries, ledger service, AR/AP).

---
*Updated 2026-07-15 — Phase 1 complete, Phase 1A complete (9/9), uae_formation module scaffolded.*
