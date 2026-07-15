# Future Plan: Module Roadmap (beyond the six committed modules)

The main plan (`../ERP_TRANSFORMATION_PLAN.md`) scopes the phase order, and **`../CORE_MODULES_SPEC.md`** now gives the full Odoo/ERPNext-parity spec for the six committed modules: **Accounts, Inventory, Sales, Purchases, HR, and CMS**. This document is the backlog of *further* modules worth having a documented direction for beyond those six — none scheduled yet. Pull items into the main plan's phase table when you're ready to commit to one.

Given `email-system.md` and `chat-and-communication.md`, and now that CORE_MODULES_SPEC.md formalizes full HR (which already includes expense claims, approvals, and attendance), note that **Support/Helpdesk** and the **Approval Workflow engine** both deserve early promotion out of this backlog — CORE_MODULES_SPEC.md's Purchases and HR sections already assume the Approval Workflow engine exists, so it's effectively pulled forward as a dependency, not purely speculative anymore.

## Near-term candidates (natural next picks after the six committed modules)

- **Helpdesk / Support, formalized as a module** — the `Ticket`/`TicketMessage` models already exist; promote them into a proper module with SLAs, priority auto-routing, canned responses, and CSAT surveys, and wire them directly into the email/chat system above (tickets created from inbound email or live chat, not just manually).
- **Approval Workflows engine** — a generic, cross-module "this needs sign-off" primitive (multi-step approval chains, already informally present in `RequestType.approval_chain`) generalized so any module (POs over a threshold, leave requests, expense claims, discounts on a quote) can attach an approval flow without bespoke code per module.
- **Business Intelligence / Reporting dashboards** — cross-module dashboards (already flagged as Phase 7 in the main plan) — listed here as a reminder it depends on Accounting + whichever operational modules are live by the time you build it.

## Mid-term candidates

- **Point of Sale (POS)** — relevant if any customer segment sells in person (retail counter, walk-in services); needs offline-tolerant sync and a simplified touch UI, distinct enough from the back-office admin-portal to be its own frontend surface.
- **Fixed Assets** — asset register, depreciation schedules, disposal — posts to the Accounting backbone the same way Payroll does.
- **Subscription & Recurring Billing** — recurring invoices, dunning, plan upgrades/downgrades — relevant both as a customer-facing module *and* as how you'd eventually bill your own org customers if you monetize this platform per-seat/per-module.
- **Time & Attendance** — clock-in/out (geo or biometric), timesheets feeding both Payroll and Projects costing; complements the existing Leave module rather than replacing it.
- **Manufacturing / Bill of Materials (BOM)** — only relevant if a customer segment actually manufactures; meaningfully more complex than the other modules (work orders, routing, capacity planning) — don't build speculatively.

## Longer-term / platform-level

- **Integrations hub** — outbound webhooks + a Zapier/Make-style connector so external tools can react to ERP events, and inbound webhooks so external tools can push data in. Complements the MCP-style extensibility already implicit in the module framework.
- **Marketplace/plugin ecosystem** — once the Phase 1 module framework (manifest, dependency graph, permission auto-registration) is proven internally on your own modules, the same interface is what a third-party developer would build against. Only pursue if you want other developers building modules for this platform, not just your own team.
- **Localization packs** — the module framework's `depends_on`/sub-module pattern (already noted for Payroll's country-specific rules in the main plan) extends naturally to tax/compliance packs per country (UAE VAT is the current default; a general-purpose ERP will eventually need others).
- **Mobile app** — once the API surface is stable across the core modules, a companion mobile app (approvals on the go, timesheets, expense capture) is usually higher-value than a fully-featured mobile web experience for these use cases specifically.

## Explicitly out of scope unless asked
E-commerce storefront, field-service/work-order dispatch, and full manufacturing MRP are all real Odoo/ERPNext modules but represent significant standalone product surfaces in their own right — worth naming here so they're not forgotten, but they shouldn't be picked up opportunistically; each deserves its own scoping conversation like the original four modules got.
