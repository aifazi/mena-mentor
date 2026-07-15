# Core Modules Specification — Accounts, Inventory, Sales, Purchases, HR, CMS

Target: full functional parity with **Odoo** / **ERPNext** for these six modules. This document expands the module-by-module summaries in `ERP_TRANSFORMATION_PLAN.md` (§2–3) into the actual feature set, data model, and workflows each module needs to be "realistic," not a stripped-down demo. Two of these (CMS, full HR) are new scope beyond the original four-module pick; the other four are the deep-dive version of what was already planned.

Every module below follows the same shape: **what Odoo/ERPNext gives you** (the bar to hit) → **data model additions** (on top of what already exists in this codebase) → **core workflows** → **reports/screens** → **build notes specific to this codebase**.

---

## 1. Accounts (Accounting)

### Bar to hit
Full double-entry accounting: multi-level chart of accounts, AR/AP, bank reconciliation, multi-currency, tax handling, period close, and the standard financial statements — this is the backbone every other module posts into, so it has to be right, not approximate.

### Data model (extends `ERP_TRANSFORMATION_PLAN.md` §2)
- `chart_of_accounts` — hierarchical (parent_id), `account_type` (asset/liability/equity/income/expense/cogs), `account_subtype` (bank/receivable/payable/fixed_asset/current_asset/...), `is_group` (header vs postable leaf), org-scoped, seeded from a standard SME template on org creation (per Phase 1's module seed hook).
- `journal_entries` + `journal_entry_lines` — double-entry, each line carries optional `cost_center_id`/`project_id`/`department_id` for analytic reporting (Odoo's "Analytic Accounting" equivalent).
- `fiscal_years` + `fiscal_periods` — open/closed/locked per period; locked periods reject new postings.
- `tax_templates` + `tax_rates` — configurable per country (UAE VAT 5% as the default seed), applied on invoice/bill lines, feeding a VAT/tax return report.
- `bank_accounts` + `bank_statement_lines` — imported (CSV/OFX) or fetched, with a reconciliation UI matching statement lines to journal entries/payments (Odoo's bank-rec screen).
- `currencies` + `exchange_rates` (daily rate table) + realized/unrealized gain-loss postings on multi-currency transactions.
- `budgets` + `budget_lines` (account × period × amount) for budget-vs-actual reporting.
- Extend existing `Invoice`/`Payment` into full AR; add `Vendor`, `Bill`, `bill_lines`, `vendor_payments` for AP (already scoped in main plan §2.3).

### Core workflows
1. **Quote-to-cash close-out**: Sales Order → Customer Invoice → Payment Receipt → auto-reconciled against the bank statement line.
2. **Procure-to-pay close-out**: Purchase Order → Vendor Bill → Payment Voucher → bank reconciliation.
3. **Period close**: lock a fiscal period once reconciled; late entries require an explicit reopen with an audit trail.
4. **Recurring journal entries** (rent, depreciation, accruals) — templated, auto-posted on schedule.
5. **Multi-currency transaction** → booked at the transaction-date rate → revalued at period-end → gain/loss posted automatically.

### Reports/screens
Trial Balance, P&L (by period/quarter/year, comparative), Balance Sheet, Cash Flow Statement, General Ledger (filterable by account/dimension), AR Aging, AP Aging, VAT/Tax Return, Bank Reconciliation screen, Budget vs. Actual.

### Build notes for this codebase
This is Phase 2 in the main plan — the `LedgerService.post_entry()` seam is what every module below calls into. Build the analytic dimensions (`cost_center_id`/`project_id`/`department_id` on journal lines) from day one even if unused at first — retrofitting dimension tracking after other modules are already posting is expensive.

---

## 2. Inventory

### Bar to hit
Real warehouse operations: multi-location stock, proper valuation (not just a quantity counter), lot/serial traceability, and the receiving/shipping documents a warehouse actually uses.

### Data model (extends main plan §3.1)
- `items` — SKU, name, `item_type` (stock/service/non-stock), UOM, `uom_conversions` (buy in boxes, sell in pieces), category, barcode, reorder point, reorder quantity, preferred vendor, valuation method (FIFO/moving-average/standard).
- `item_variants` — for items with attributes (size/color), parent item + attribute combination.
- `warehouses` + `warehouse_locations` (bins/zones within a warehouse, optional granularity).
- `stock_levels` (item × warehouse × location × quantity), `stock_lots`/`stock_serials` (batch/serial numbers with expiry dates where applicable).
- `stock_moves` — every receipt/delivery/transfer/adjustment, always the single source of truth for quantity change, each move optionally posting a `LedgerService` entry when valuation-affecting.
- `stock_adjustments` (physical count / cycle count sessions — expected vs. counted, with a reconciliation posting).
- `landed_costs` — freight/duty/insurance allocated across a receipt's items, adjusting their landed unit cost.

### Core workflows
1. **Goods receipt** (against a Purchase Order or standalone) → increments `stock_levels`, applies landed costs if any, posts inventory-asset journal entry.
2. **Delivery** (against a Sales Order) → decrements `stock_levels` at chosen valuation method's cost, posts COGS journal entry.
3. **Internal transfer** between warehouses — two-step (issue from source, receive at destination) to model transit accurately.
4. **Cycle count / stocktake** — count sheet generation, variance report, adjustment posting.
5. **Reorder alerts** — items below reorder point surface on a dashboard and can auto-generate draft Purchase Requisitions (ties to Purchases module).
6. **Lot/serial traceability** — full forward/backward trace (which sales orders shipped from which receipt lot) for recall/compliance scenarios.

### Reports/screens
Stock levels by warehouse, Stock ledger (movement history per item), Valuation report, Reorder report, Lot/serial trace, Stock aging (slow-moving inventory).

### Build notes for this codebase
This is Phase 3 in the main plan. Start with moving-average valuation (simplest to get right) and add FIFO as a per-item configurable option once the moving-average path is solid — FIFO requires cost-layer tracking that's meaningfully more complex.

---

## 3. Sales

### Bar to hit
The full quote-to-cash pipeline, not just "issue an invoice" — pipeline management, pricing rules, and fulfillment tracking the way Odoo Sales / ERPNext Selling handle it.

### Data model (extends main plan §3.2)
- Generalize existing `Lead` → `Deal`/`Opportunity` (stage, probability, expected close date, `pipeline_id` for org-configurable pipelines per Phase 1C's customization framework).
- `price_lists` + `price_list_items` (customer-group-specific or currency-specific pricing), `discount_rules`.
- `quotations` + `quotation_lines` (versioned — a quote can be revised and re-sent, keeping history).
- `sales_orders` + `sales_order_lines` (converted from an accepted quotation), status (draft → confirmed → partially fulfilled → fulfilled → invoiced → closed).
- `sales_commissions` — rep × order × rate, for commission reporting.
- `sales_targets` — rep/team × period × target amount, feeding a pipeline/attainment dashboard.

### Core workflows
1. Lead → qualified Deal → Quotation (with price-list pricing applied automatically) → customer accepts (e-signature, reusing the existing `esign` capability already in the portal) → auto-converts to Sales Order.
2. Sales Order → partial or full Delivery (decrements Inventory) → Invoice generated from delivered quantities (not just ordered quantities — this distinction matters for accuracy).
3. Recurring Sales Orders for repeat customers (subscription-adjacent — ties to the future Subscription Billing module if/when built).
4. Commission calculation on paid invoices, surfaced to reps.

### Reports/screens
Pipeline/Kanban board (by stage), Sales forecast, Win/loss analysis, Sales by rep/customer/product, Quote conversion rate, Order fulfillment status.

### Build notes for this codebase
This is Phase 4 in the main plan. The existing `Lead` model and portal infrastructure (leads, applications, esign) are a real head start — this is more "generalize and extend" than "build from scratch," unlike Accounting/Inventory which are closer to greenfield.

---

## 4. Purchases

### Bar to hit
Full procure-to-pay: requisition → RFQ → PO → receipt → bill, with three-way matching, the way Odoo Purchase / ERPNext Buying handle it — not just "create a bill."

### Data model (extends main plan §3.1's procurement half)
- `vendors` (shared with AP in Accounts) — vendor master, payment terms, preferred currency, vendor-specific price lists.
- `purchase_requisitions` — internal request to buy, optionally requiring approval (ties to the Approval Workflow engine in the module roadmap) before becoming an RFQ/PO.
- `requests_for_quotation` (RFQs) + `rfq_lines`, sent to one or more vendors, vendor responses recorded for comparison.
- `purchase_orders` + `po_lines` (status: draft → sent → partially received → received → closed), optionally against a `blanket_po` (framework agreement drawn down over time).
- `goods_receipts` + `receipt_lines` — receiving against a PO, feeding Inventory's stock-move.
- **Three-way match**: PO quantity/price vs. Goods Receipt quantity vs. Vendor Bill quantity/price — flags discrepancies before a bill is approved for payment.
- `vendor_scorecards` — on-time delivery rate, quality/return rate, price competitiveness, computed from receipt/return history.

### Core workflows
1. Requisition (optionally approval-gated) → RFQ to 1+ vendors → compare quotes → issue PO to selected vendor.
2. PO → partial/full Goods Receipt (updates Inventory + applies landed costs) → Vendor Bill (three-way matched against PO + receipt) → Payment.
3. Blanket PO drawn down via multiple releases over its validity period.
4. Vendor performance review, feeding future PO vendor selection.

### Reports/screens
Open POs, PO status/aging, Vendor spend analysis, Three-way match exceptions, Vendor scorecards.

### Build notes for this codebase
Also Phase 3 in the main plan (paired with Inventory, since receiving is the seam between them). The approval-gating on requisitions/POs is the first real consumer of the generic Approval Workflow engine flagged in the module roadmap — worth building that primitive here rather than a Purchases-specific approval chain that gets duplicated later for expense claims, discounts, etc.

---

## 5. HR (full module, beyond current Employee/Leave/Payroll)

### Bar to hit
The full employee lifecycle Odoo HR / ERPNext HR cover — recruitment through offboarding — not just "store employee records and run payroll."

### Data model (extends existing Employee/Department/Designation/Leave + Payroll from main plan §3.4)
- `job_openings` + `job_applications` (applicant tracking: source, resume, stage — applied/screened/interview/offer/hired/rejected).
- `interviews` — scheduled rounds, interviewer(s), feedback/scorecards.
- `offer_letters` — templated, e-signed (reuses the existing esign capability), converts to an `Employee` record on acceptance.
- `onboarding_checklists` / `offboarding_checklists` — templated task lists (IT setup, document collection, induction) assigned on hire/exit date.
- `employee_contracts` — type, start/end, probation period, salary reference (feeds Payroll's `SalaryStructure`).
- `attendance_records` — check-in/out (manual, geo, or biometric-integration-ready), `shifts` + `shift_assignments`, overtime calculation feeding Payroll.
- `performance_cycles` + `appraisals` + `goals`/`kpis` — periodic review cycles, self/manager/peer feedback, goal tracking.
- `trainings` + `training_enrollments` — course catalog, completion tracking, certifications with expiry (relevant for compliance-heavy roles).
- `expense_claims` + `expense_claim_lines` — employee-submitted, approval-gated (same Approval Workflow engine), posts to Accounts AP on approval.
- `exit_interviews` + `full_final_settlements` — offboarding financial settlement (final pay, leave encashment, gratuity where applicable — ties into Payroll's UAE rules pack).

### Core workflows
1. **Recruitment**: Job Opening posted (optionally to the CMS module's public site as a careers page) → Applications received → Interview rounds → Offer → Acceptance → auto-creates Employee + triggers onboarding checklist.
2. **Attendance → Payroll**: daily attendance/overtime feeds the payroll run's hours calculation, alongside existing Leave balances.
3. **Performance cycle**: HR launches a review cycle → self-assessment + manager review → calibration → outcome (rating, feeds compensation review).
4. **Offboarding**: resignation/termination → offboarding checklist → exit interview → full & final settlement → posts to Accounts AP.

### Reports/screens
Headcount/org chart, Recruitment funnel, Attendance summary, Leave balance report, Performance review dashboard, Training compliance, Turnover/attrition report.

### Build notes for this codebase
Attendance and expense claims are the two pieces with the most cross-module dependency (Payroll and Accounts respectively) — sequence them after Phase 2 (Accounting) and alongside Phase 6 (Payroll) in the main plan rather than trying to ship all of HR in one phase. Recruitment and onboarding are comparatively standalone and can be built earlier if there's appetite.

---

## 6. CMS (Content Management System)

### Bar to hit
This maps to **Odoo's Website module** (not core ERPNext, which handles public pages more thinly via its Website doctype) — a real page builder and content system for the public marketing site and any customer-facing content, not just static Next.js pages hardcoded per route.

### Data model (new)
- `cms_pages` — org-scoped (relevant if orgs get their own public-facing site later), slug, title, `status` (draft/published/archived), SEO fields (meta title/description/og-image), published_at, versioned (revision history, rollback).
- `cms_blocks` — the actual page-builder content: an ordered list of typed content blocks (hero, rich-text, image-gallery, testimonial, pricing-table, form-embed, CTA) stored as structured JSON per page, rendered by matching frontend components — this is the "drag-and-drop builder" piece.
- `cms_blog_posts` + `cms_blog_categories`/`tags` — the existing `(public)/blog` folder becomes DB-driven instead of static.
- `cms_media_library` — asset references into the existing S3/R2 storage, with alt-text/captions for accessibility and SEO.
- `cms_menus` + `cms_menu_items` — admin-editable site navigation instead of hardcoded nav in the frontend.
- `cms_forms` — this is a natural reuse of the **existing `FormDefinition` dynamic-forms model** rather than a new one: any public page can embed a form definition (contact, newsletter signup, quote request) that submits into the relevant module (Lead, Ticket) — exactly the "form-embed" block type above.

### Core workflows
1. Admin builds/edits a page via block-based editor → saves as draft → previews → publishes (version history retained, rollback available).
2. Blog post authored, categorized, scheduled for future publish.
3. A public form block captures a submission → creates a Lead (marketing site) or Ticket (support page) automatically — this is the CMS module's actual integration point with the rest of the ERP, not just a content silo.
4. SEO: sitemap.xml and robots.txt auto-generated from published `cms_pages`.
5. Multi-language content — reuses the existing bilingual en/ar i18n infrastructure already in the codebase, extended to CMS content (translated fields per page/block).

### Reports/screens
Page list (draft/published/archived), Page performance (views, form conversion rate if analytics wired in), Media library, Menu builder, Form submission log (feeds into Leads/Tickets rather than living only in the CMS).

### Build notes for this codebase
Lower priority than the other five relative to running the actual business, but cheap to build well since two of its primitives already exist in the codebase (`FormDefinition` for forms, the S3/R2 storage layer for media, the i18n system for translation) — this is more "wire together and add a page-builder UI" than a from-scratch module. Natural fit alongside Phase 1D (design system refresh), since the page-builder blocks should be built from the same component kit as the rest of the redesign.

---

## Suggested phase placement summary

| Module | Rides on main plan phase | Notes |
|---|---|---|
| Accounts | Phase 2 | Backbone — build analytic dimensions from day one |
| Inventory | Phase 3 | Pair with Purchases (receiving is the shared seam) |
| Purchases | Phase 3 | First real consumer of the Approval Workflow engine |
| Sales | Phase 4 | Biggest head start — extends existing Lead/esign infra |
| HR (full) | Phase 6, spanning into 1B/1C | Attendance & expense claims depend on Accounts; recruitment/onboarding can start earlier |
| CMS | Alongside Phase 1D | Cheapest module here — reuses existing Forms, storage, i18n |

This doesn't replace the phase table in `ERP_TRANSFORMATION_PLAN.md` — it's the detailed spec for what "fully functional" means inside each of those phases. Pull specific workflows/data-model pieces into sprint-level tickets as each phase starts.
