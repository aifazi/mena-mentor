# Future Plan: Chat & Record-Level Communication (Odoo Discuss/Chatter, ERPNext Chat/Activity equivalent)

This is the companion piece to `email-system.md`. Odoo and ERPNext both treat "communication" as one system with several channels (email, internal note, chat, system log) feeding into the same per-record timeline — this doc lays out that same shape for this codebase.

## 1. Where this stands today

- `Message` / `MessageThread` / `ThreadParticipant` models already exist and work — but `MessageThread` only links to `application_id` or `lead_id` (nullable FKs), so it can't attach to a Ticket, Invoice, Deal, Project, or anything added later without another schema migration per entity.
- No real-time transport — messages are presumably polled/fetched, not pushed (no WebSocket/Socket.IO layer in the backend today).
- No public-facing live chat widget.
- No "channels" concept (group/team chat) — only ad-hoc threads tied to a lead or application.

## 2. Three things "chat box" usually means — worth being explicit about which you want first

1. **Record-level Chatter/timeline** (Odoo's Chatter, ERPNext's Activity panel): the comment/email/log feed at the bottom of *every* record's detail page — "Sarah logged a note," "Email sent to customer," "Status changed to Won," all interleaved chronologically. This is the one that ties directly into the `Communication` model from `email-system.md` — build them together.
2. **Internal team chat** (Odoo Discuss, ERPNext's Chat): Slack-like DMs and channels between staff, separate from any specific record. Nice-to-have, not core to running the ERP.
3. **Website live chat widget** (Odoo Livechat): a chat bubble on the public site / customer portal where an anonymous visitor or logged-in customer talks to an available agent, which can convert into a Lead or Ticket. This is a sales/support tool, distinct from #2.

**Recommendation: build #1 first** (it's required infrastructure the moment you have Tickets/Deals/Invoices — every ERP screen needs it), **then #3** (it's a lead-gen/support tool with clear ROI once you're running the CRM/Sales module), **then #2** (genuinely nice to have, but Slack/Teams/WhatsApp already cover internal team chat for most small-to-mid orgs — lowest priority to build in-house).

## 3. Record-level Chatter (build alongside email-system.md Phase E2)

Backend: reuses the polymorphic `Communication` model from `email-system.md` — a chat/note entry is just a `Communication` row with `channel = "chat"` or `direction = "note"`, sitting in the same timeline as emails and system events. No separate schema needed.

Frontend: one shared component, `<RecordTimeline entityType="ticket" entityId={id} />`, reused across every module's detail page (Ticket, Lead, Deal, Invoice, Project, Customer...). Structurally:
- Composer at the top: "Log a note" (internal-only, never emailed — visible to staff, hidden from the customer) vs. "Send email" (goes out via the email system, threaded on reply), matching Odoo's two-button pattern exactly.
- Feed below: chronological, each entry tagged by channel (email/note/system), with system entries auto-generated on status changes, assignment changes, and field edits worth surfacing (e.g. "Status changed from Open → Resolved").
- Followers/subscribers list (optional, Odoo-style): specific users get notified on new activity on a record even if not directly assigned.

This is the single highest-leverage piece of this whole document — it's infrastructure every future module (Inventory, Payroll, Projects) benefits from immediately, for the cost of building it once.

## 4. Website live-chat widget

- Embeddable widget (`<script>` tag or a small iframe) on the public marketing site and inside the customer portal.
- Visitor starts anonymous → first message creates a `Communication` thread attached to a new `Lead` (or `Ticket` if launched from the portal, where the visitor is already a known Customer).
- Agent-side: a queue of active chat sessions in the admin portal, "available/away" status per agent, canned responses, and handoff between agents.
- Real-time transport needed here: WebSockets (FastAPI supports these natively) or a lightweight pub/sub over Redis (already provisioned) fanned out to connected clients — don't reach for a third-party chat SaaS unless you want to avoid building this piece at all, which is also a legitimate option worth weighing against build time.
- On session end, the transcript is retained on the Lead/Ticket's Chatter timeline automatically, since it's just another `Communication` row.

## 5. Internal team chat (lowest priority — scope only if you decide you need it in-house)

- Generalize `MessageThread` into `channel` (persistent, named, multi-user) + `direct_message` (1:1) on top of the same real-time transport as the live-chat widget.
- Would need: unread counts, mentions/notifications, presence ("online now"), file sharing (already partially there via `Message.file_url`).
- Given Slack/Teams/WhatsApp already solve this well for most teams, only build this if there's a specific reason to keep staff communication inside the ERP (e.g. compliance/data-residency requirements, or wanting chat directly next to the records being discussed).

## 6. Suggested build order relative to the main ERP plan

1. `Communication` model + Chatter component — build as part of Phase 1D (design system refresh) and Email Phase E2, since the UI component and the backend model are shared infrastructure other modules will assume exists.
2. Live chat widget — natural fit alongside the CRM/Sales module (Phase 4 in the main plan), since its primary job is lead capture.
3. Internal team chat — revisit only if/when it's an explicit ask, not before.
