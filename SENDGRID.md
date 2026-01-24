## Executive summary

Below is a copy/paste-ready **agent instruction block** to add SendGrid (send + inbound parse receive) into a **Unified Communications → Activity** drawer tab. It defines scope, UI behavior, data model, APIs, security, logging, and failure handling.

---

## AI Agent Instructions: SendGrid in Unified Communications “Activity” Drawer Tab

### 1) Goal and scope

* Integrate **SendGrid Email** into the app’s **Consolidated Communications Activity** view (drawer tab), alongside existing SMS (Twilio).
* Support:

  * **Outbound email** (transactional + one-off messages) via SendGrid Web API.
  * **Inbound email** (replies, new inbound messages) via **SendGrid Inbound Parse** webhook to the app.
  * **Threading** so email conversations display as a single timeline thread within the drawer.

### 2) Core UX requirements (drawer tab)

* The drawer tab is the single place to see all communications for an entity (lead/customer/fundraiser/campaign/order).
* Drawer must show a unified timeline with these event types:

  * `sms.outbound`, `sms.inbound`
  * `email.outbound`, `email.inbound`
  * optional: `note`, `call` later if needed
* Each email timeline item must display:

  * Direction (Inbound/Outbound)
  * Timestamp (UTC stored, local rendered)
  * From / To
  * Subject
  * Snippet/preview (first ~160 chars)
  * Status (queued/sent/delivered/bounced/blocked/spam_reported/opened/clicked if tracked)
  * Attachments indicator (count + names), with safe download link if stored
* The “Compose” action in the drawer supports:

  * SMS (existing) and Email (new)
  * For Email: To, Subject, Body (plain + optional HTML), attachments (optional, phase 2)
  * Must default to the correct recipient email based on the current entity record

### 3) Data model (single normalized table/collection)

Create (or extend) a unified communications log with normalized fields:

**Table: `communications_activity`**

* `id` (uuid)
* `entity_type` (e.g., `customer`, `lead`, `campaign`)
* `entity_id` (string/uuid)
* `channel` (`sms` | `email`)
* `direction` (`inbound` | `outbound`)
* `provider` (`twilio` | `sendgrid`)
* `status` (string; normalized status values)
* `provider_message_id` (string; SendGrid message id / Twilio SID)
* `thread_id` (string; derived for email; see threading rules)
* `from_address` (string)
* `to_addresses` (json array of strings)
* `cc_addresses` (json array, optional)
* `bcc_addresses` (json array, optional)
* `subject` (string, nullable for sms)
* `body_text` (string)
* `body_html` (string, optional)
* `snippet` (string)
* `attachments` (json array: {name, mime, size, storage_url, sha256})
* `metadata` (json; raw provider payload subset + correlation tokens)
* `created_at_utc`
* `updated_at_utc`

### 4) Threading and entity linkage rules (critical)

The agent MUST ensure inbound/outbound email attaches to the correct entity.

**Threading (email)**

* Prefer:

  1. `In-Reply-To` and `References` headers (if provided)
  2. Fallback to normalized subject (strip “Re:”, “Fwd:”) + participant set
* Store `thread_id` deterministically (hash) so timeline groups reliably.

**Entity linkage**
Use one of these (implement at least one; two is better):

* **Reply-to token**: outbound email sets Reply-To like `reply+<entity_type>+<entity_id>+<randomToken>@replies.yourdomain.com`
* **Custom header**: outbound sets header `X-App-Entity: <entity_type>:<entity_id>` and store it in metadata
* Inbound webhook must parse token/header and attach to correct entity; if not resolvable:

  * create an “Unlinked inbound email” bucket for review
  * do not discard

### 5) Outbound email behavior (SendGrid Web API)

When sending an email:

* Validate:

  * recipient email exists for entity OR user entered a To address
  * subject non-empty (unless a specific template allows empty)
  * body non-empty
* Build SendGrid payload:

  * from: configured default `FROM_EMAIL`
  * reply_to: tokenized reply-to address (recommended)
  * subject/body
  * categories/tags: include `entity_type`, `entity_id`, `environment`
  * custom args: include `entity_type`, `entity_id`, `comm_activity_id` for correlation
* Immediately create a `communications_activity` row with `status="queued"` then update status based on provider response/events.
* On provider API success: store returned identifiers and set status to `"sent"` (or `"accepted"` depending on your status naming).
* On failure: set `status="failed"` and store error details in `metadata.error`.

### 6) Inbound email behavior (SendGrid Inbound Parse webhook)

* Expose an endpoint: `POST /webhooks/sendgrid/inbound`
* Requirements:

  * Must accept SendGrid’s inbound parse fields (text, html, headers, attachments)
  * Must sanitize and store:

    * `from`, `to`, `cc`
    * `subject`
    * `text` and/or `html`
    * attachments (if enabled): store to object storage, record metadata, virus scan if available
  * Must link to entity using Reply-To token and/or custom header logic
  * Insert `communications_activity` with `direction="inbound"`, `channel="email"`, `provider="sendgrid"`, `status="received"`

**Security**

* Validate inbound webhook authenticity using best-available method for your setup:

  * allow-list SendGrid inbound IPs if feasible
  * require a secret path component (e.g., `/webhooks/sendgrid/inbound/<secret>`)
  * reject requests missing required fields
* Store raw payload (or key fields) in `metadata.raw_inbound` for debugging, but avoid storing unnecessary PII beyond what’s required.

### 7) Optional but recommended: Event webhook for delivery/bounce (status updates)

* Add SendGrid **Event Webhook** endpoint: `POST /webhooks/sendgrid/events`
* Update `communications_activity.status` based on event type:

  * delivered, bounce, blocked, deferred, dropped, spamreport, unsubscribe, open, click
* Correlate events using:

  * `provider_message_id`
  * or `custom_args.comm_activity_id` if configured

### 8) Normalized status mapping

Use a consistent set of statuses across channels:

* `queued`
* `sent` (provider accepted)
* `delivered`
* `failed`
* `bounced`
* `blocked`
* `spam`
* `unsubscribed`
* `received` (inbound)
* `unknown` (fallback)

### 9) Rendering rules in the drawer timeline

* Sort by `created_at_utc` ascending with lazy loading/pagination.
* Show channel icon + direction badge.
* Email items show subject line; SMS shows none.
* Clicking an email item expands to show:

  * full body text (preferred) and a “view HTML” toggle if stored
  * headers (minimal, advanced toggle)
  * attachments list
* Provide “Reply” action:

  * For email: prefill To = last inbound sender, Subject = `Re: <subject>`, include quoted text optional (phase 2)

### 10) Configuration (environment variables)

The agent must assume secrets are stored only in environment vars:

* `SENDGRID_API_KEY`
* `SENDGRID_FROM_EMAIL`
* `SENDGRID_FROM_NAME` (optional)
* `SENDGRID_REPLY_DOMAIN` (e.g., `replies.yourdomain.com`)
* `SENDGRID_INBOUND_WEBHOOK_SECRET` (if using secret path)
* `APP_PUBLIC_BASE_URL` (for webhook URLs where needed)

Never hardcode keys in source. Never log API keys.

### 11) Logging, audit, and error handling

* All send attempts create a timeline record, even if they fail.
* Any webhook parsing failures:

  * return 2xx only if safely processed
  * otherwise return 4xx/5xx and log error details
  * store failing payload in a quarantine log (redacted)
* Include an admin-only “Communications Diagnostics” view:

  * last 50 webhook hits
  * last 50 send attempts
  * correlation IDs

### 12) Implementation constraints

* Keep the UI “unified”: the user should not need to leave the app to send, receive, or review email.
* The agent must prioritize:

  1. Correct entity linking
  2. Reliable status logging
  3. Secure handling of inbound content
* If any part is ambiguous, implement a safe fallback:

  * store message as unlinked
  * flag for review

---

## Copy/paste acceptance checklist (what “done” means)

* Email compose sends successfully and logs to Activity drawer.
* Inbound Parse posts to the app and appears in the correct entity timeline.
* Threading keeps replies grouped.
* Status updates (at least sent/failed/received) are visible.
* Secrets are env-based; logs do not leak sensitive data.

If you want, paste your current drawer tab data structure (fields + naming) and I’ll adapt the instruction block to match your exact schema and UI labels.
