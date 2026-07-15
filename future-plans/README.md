# Future Plans

This folder holds forward-looking plans that sit outside the core ERP transformation roadmap (`../ERP_TRANSFORMATION_PLAN.md`) — things worth designing for now, but not necessarily building immediately.

| File | Covers |
|---|---|
| `email-system.md` | Scaling outbound email past Resend, adding real inbound email (IMAP) via Zoho/Microsoft, and rebuilding email as a document-threaded system the way ERPNext/Odoo do it |
| `chat-and-communication.md` | Internal team chat, a website live-chat widget, and the generic per-record "Chatter"/timeline pattern that ties email + chat + notes + activity together on every record (lead, ticket, invoice, deal...) |
| `module-roadmap.md` | Additional ERP modules to consider beyond the four already scoped in the main plan (Inventory/Procurement, CRM/Sales, Projects, Payroll) |

## Why these are separate from the main plan
The main `ERP_TRANSFORMATION_PLAN.md` phases (1–7) are the committed build order. Everything in this folder is either (a) dependent on decisions you haven't made yet (which email provider, how much real-time chat you actually need), or (b) genuinely "later" — worth having a documented direction for so nothing gets built in a way that blocks it, without committing engineering time yet.

## The throughline: "same flow as ERPNext/Odoo"
Both of your reference systems, Odoo and ERPNext (formerly Frappe), share one architectural idea that the current codebase doesn't have yet, and that both `email-system.md` and `chat-and-communication.md` are built around:

**Every record (Lead, Ticket, Invoice, Deal, Customer...) has a generic, threaded communication log attached to it** — emails sent/received, internal notes, chat handoffs, and system activity all land in one timeline on that record (Odoo calls this the "Chatter," ERPNext calls it "Communication" + "Activity"). Email isn't a side feature bolted onto specific screens; it's a first-class, polymorphic thing any module can attach to.

Today, this codebase has the opposite: a `MessageThread` model hardcoded to only link to `application_id` or `lead_id`, hand-built HTML email strings scattered across API endpoints, and no inbound email at all. Sections below lay out the path from where it is to that ERPNext/Odoo-style flow.
