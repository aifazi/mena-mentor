# Future Plan: Email System (Resend → Zoho/Microsoft, ERPNext/Odoo-style flow)

## 1. Where this stands today

- `app/core/notifications.py` sends email via **raw `smtplib`**, synchronously, inside the request that triggers it (e.g. `POST /admin/users` blocks on the SMTP call before responding). It talks to whatever `SMTP_HOST`/`SMTP_PORT` is configured — Mailpit in dev, Resend's SMTP relay (`smtp.resend.com:587`) in prod per `AGENTS.md`.
- `EmailLog` records every send attempt (sent/failed), but only reflects "handed off to SMTP," not real delivery — no bounce/open/click tracking.
- `NotificationTemplate` exists as a model but is **disconnected** from actual sends — real email bodies are hand-built HTML strings inline in each endpoint (`admin.py`, `auth.py`, etc.), duplicated and hard to keep consistent.
- **Outbound only.** There is no IMAP/POP polling anywhere — no inbound email at all. A customer replying to a notification email today goes nowhere.
- Single global SMTP config — no per-organization sender identity, no multiple mailboxes, no routing.
- No background job/queue system (`app/tasks/` is empty) — sending is fire-and-forget in-request with no retry.

This is a reasonable MVP state. The plan below is the path to the ERPNext/Odoo-style flow you're asking for, staged so you're not over-building before you need it.

## 2. Target architecture (what ERPNext/Odoo actually do)

Both systems converge on the same shape:
- A generic, **polymorphic communication log** (Odoo: `mail.message` / ERPNext: `Communication`) — one table that can attach to *any* record via `(related_type, related_id)`, not a table hardcoded to specific entities.
- One or more **Email Accounts**, each with independent outgoing (SMTP) and incoming (IMAP/POP) config, optionally bound to a specific module (e.g. a `support@` mailbox auto-creates Tickets from unmatched inbound mail; a `sales@` mailbox logs to Leads).
- A **fetch job** that polls each active incoming mailbox on a schedule, matches inbound mail to existing threads via `Message-ID`/`In-Reply-To`/`References` headers (or a reply-to alias token), and creates a new record when nothing matches and the mailbox is bound to a module.
- A **send queue** (not synchronous in-request) with retry/backoff, so a slow or down provider never blocks a user-facing request.
- **Templates** with merge variables, editable by admins without a deploy (ties into the customization framework in the main plan).

## 3. Target data model

```
EmailAccount (org-scoped)
  id, organization_id, label, direction (outgoing|incoming|both)
  provider_key (resend_api | resend_smtp | zoho_smtp | microsoft_smtp | generic_imap)
  smtp_host, smtp_port, smtp_use_tls
  imap_host, imap_port
  auth_type (basic | oauth2)
  credential_ref            -- pointer into a secrets store, never plaintext in DB
  from_address, reply_to
  bound_module_key (nullable) -- e.g. "tickets": unmatched inbound mail here creates a Ticket
  is_default_outgoing (bool)
  is_active (bool)

Communication (polymorphic — replaces the hardcoded MessageThread)
  id, organization_id
  related_type, related_id       -- e.g. "ticket", "<uuid>"
  direction (inbound | outbound | note)   -- "note" = internal, never emailed (Odoo's log-note)
  channel (email | chat | sms | system)
  email_message_id, in_reply_to, references   -- for threading
  from_address, to_addresses[], cc_addresses[]
  subject, body_text, body_html
  attachments (json: [{name, url, size}])
  sender_user_id (nullable — null for pure inbound-from-customer)
  created_at

MailQueue (outbound send queue)
  id, communication_id, email_account_id
  status (queued | sending | sent | failed | bounced)
  attempts, next_attempt_at, last_error
  created_at, sent_at

EmailTemplate (formalizes/replaces NotificationTemplate)
  id, organization_id (nullable = system default, org row overrides it)
  event_type, channel, subject, body_html
  variables (json schema for merge tags)
  is_active
```

`Communication.related_type/related_id` is the key change — it's what lets *any* future module (Deal, Invoice, Project, Purchase Order) get a threaded email/notes timeline for free, instead of building a bespoke messaging table per module the way `MessageThread` does today for just Applications and Leads.

## 4. Provider abstraction

```python
class EmailProvider(Protocol):
    async def send(self, message: OutboundMessage) -> SendResult: ...

class ResendAPIProvider(EmailProvider): ...   # Resend's HTTP API (preferred over SMTP — webhooks, batching)
class SMTPProvider(EmailProvider): ...        # generic SMTP — works for Resend's relay, Zoho, or Microsoft
```

Because the current code already talks plain SMTP, **swapping Resend → Zoho/Microsoft later is mostly configuration**, not a rewrite — as long as the provider abstraction above goes in first so nothing hardcodes Resend-specific assumptions. Two things do differ meaningfully by provider and are worth planning for now:

- **Resend** is fundamentally an **outbound/transactional ESP** — it does not give you a real inbox to receive replies into. If you want true two-way threaded email (a customer hitting "reply" on a notification and it landing back on the record) *before* you add Zoho/Microsoft, you'd need either (a) Resend's inbound-routing feature if it's available on your plan/region — check current docs, this has been evolving — or (b) stand up a lightweight receiving mailbox (even a free Zoho Mail account) now, just for inbound, while keeping Resend for outbound. The `EmailAccount` model above supports mixing providers per direction from day one specifically so this isn't a blocker.
- **Microsoft 365/Exchange Online requires OAuth2** for SMTP/IMAP — Microsoft deprecated basic-auth (username/password) SMTP AUTH for Exchange Online in September 2025. So "adding SMTP from Microsoft" isn't a config-only swap like Zoho is; it needs an Azure AD app registration with `Mail.Send`/`Mail.ReadWrite` permissions and an OAuth token-refresh flow. Budget real engineering time for this specifically when you get there.
- **Zoho Mail** supports standard SMTP/IMAP with app-specific passwords (simpler — closer to a drop-in config swap), with OAuth2 available as an option too.

## 5. Phased plan

### Phase E1 — Make outbound production-grade on Resend (do this soon, cheap, unblocks everything else)
- Introduce the `EmailProvider` abstraction; wrap current Resend SMTP usage in `SMTPProvider`.
- Move sending off the request path: a background worker (Celery, arq, or RQ — Redis is already provisioned via Upstash) consumes `MailQueue` with retry/backoff. A request that triggers an email just enqueues a row and returns immediately.
- Wire `EmailTemplate` into actual sends (replace the hand-built HTML strings in `admin.py`/`auth.py`) so templates are editable centrally, and per-org overridable later via the customization framework.
- Add Resend's delivery webhook (delivered/bounced/complained) → updates `MailQueue`/`EmailLog` status accurately instead of only "handed off."

### Phase E2 — Generic threading + inbound (the actual ERPNext/Odoo behavior)
- Introduce `Communication` (polymorphic) and migrate `MessageThread`'s two special cases (`application_id`, `lead_id`) onto it.
- Build the "Chatter"-equivalent panel — see `chat-and-communication.md` for the shared frontend piece.
- Add one inbound mailbox (even a single Zoho address to start) with a scheduled IMAP poll job: parse `Message-ID`/`In-Reply-To`, match to existing `Communication` threads, else create a new record if the mailbox is bound to a module (e.g. unmatched mail to `support@` creates a Ticket — this is exactly Odoo's `mail.alias`/ERPNext's "Email Account restricted to Doctype" behavior).

### Phase E3 — Multi-provider, multi-mailbox at scale
- Add Zoho SMTP/IMAP as a second `EmailAccount` provider (simpler auth) when you're ready to move real inboxes there — e.g. `sales@yourdomain.com` on Zoho routed to CRM, `support@yourdomain.com` routed to Tickets.
- Add Microsoft 365 SMTP/IMAP with OAuth2 when needed (separately scoped — see the auth note above).
- Multi-provider failover for outbound (if the primary ESP has an outage, fall back automatically).
- Per-organization sender identity (custom "From" name/address, reply-to, DKIM on a subdomain) — ties into the branding/white-label work in the main plan's customization framework.
- Email analytics surfaced in-app: open/click rates, bounce rate, deliverability dashboard for admins.
- Suppression list (bounces/complaints) enforced globally so a bad address can't keep getting retried and damaging sender reputation.

## 6. What to decide before Phase E2
1. Which mailbox becomes the first real inbound address (support@, sales@, or a single catch-all) — this determines the first module binding to build.
2. Whether you want per-organization email accounts (each tenant brings their own mailbox — full multi-tenant white-label) or one platform-level set of mailboxes shared across all orgs to start. ERPNext/Odoo both support per-tenant, but it's meaningfully more setup (each org needs its own DNS/DKIM); most SaaS ERPs start with the platform's own domain and add per-org sending later as a paid feature.
