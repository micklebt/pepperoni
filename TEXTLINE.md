# TextLine-Inspired SMS Features

This document outlines all the TextLine-inspired SMS features incorporated into Pepperoni Rollers.

---

## 1. Conversational SMS Threading (Chat-Style Interface)

**Location:** `SmsConversation.tsx` component, accessible from EntityDetailDrawer

- **Chat bubble UI**: Messages display in a chat-style interface with sent messages on the right (primary color) and received messages on the left (muted background)
- **Sender attribution**: Each message shows who sent it - outbound messages display "Pepperoni Rollers (INITIALS)" while inbound shows the contact's name
- **Chronological ordering**: Messages sorted by timestamp, oldest to newest, just like a texting app
- **Auto-scroll**: View automatically scrolls to show the latest messages
- **Real-time polling**: Messages refresh every 5 seconds to show new incoming texts

---

## 2. Delivery Status Indicators

Icons show message delivery state:
- Double checkmarks (blue) = **Delivered**
- Single checkmark (green) = **Sent**
- Clock icon = **Pending**
- Alert icon (red) = **Failed/Undelivered**

This mirrors TextLine's real-time delivery tracking.

---

## 3. SMS Inbox with Reply Status Tracking

**Location:** Pipeline Dashboard → "Messages" tab, and Nav header badge

**Features:**
- **Unified inbox**: Shows all inbound SMS messages across all contacts
- **"Needs Reply" badge**: Automatically detects if an inbound message has been responded to
- **Reply detection logic**: Checks if any outbound SMS was sent to that contact AFTER the inbound message
- **Mark as Resolved**: Button to mark a message as handled without sending a reply (for messages that don't need a response)
- **Contact details**: Shows sender name, organization, phone number, and message preview

---

## 4. Navigation Badge with Unread Count

**Location:** NavHeader component

- **Red badge on SMS link**: Shows count of messages needing a reply
- **Auto-refresh every 30 seconds**: Badge updates automatically without page refresh
- **Only for authenticated users**: Badge only appears when logged in

---

## 5. SMS Templates with Mail Merge

**Features:**
- **Template dropdown**: Select from pre-defined SMS templates in the conversation UI
- **Mail merge variables**: Templates support placeholders that auto-populate:
  - `{{firstName}}`, `{{lastName}}`, `{{fullName}}`
  - `{{organizationName}}`, `{{campaignName}}`
  - `{{cutoffDate}}`, `{{deliveryDate}}`
  - `{{supportPhone}}`, `{{intakeFormLink}}`, `{{shortUrl}}`
  - `{{timeWindow}}`
- **Case-insensitive matching**: Both `{{FirstName}}` and `{{firstName}}` work
- **Template usage logged**: When a template is used, the template name is recorded in communication history

---

## 6. Two-Way Inbound/Outbound SMS

**Webhooks:** `/api/twilio/webhook/incoming` and `/api/twilio/webhook/status`

- **Inbound webhook**: Receives SMS from customers and logs to communication history
- **Contact matching**: Automatically matches inbound SMS to contacts by phone number (exact 10-digit match)
- **Orphaned message handling**: Messages from unknown numbers are logged without contact association
- **Status webhook**: Updates delivery status (sent → delivered → failed) in real-time

---

## 7. Character Counter

**Location:** SMS compose area

- Shows character count as you type
- Helps users stay within SMS length limits (160 characters standard, or longer for concatenated messages)

---

## 8. Sender Initials Tracking

- When sending SMS, users enter their initials
- Initials are stored with the message and displayed in the conversation view
- Provides team accountability (know who sent what)

---

## 9. Complete Conversation History Linking

**Special feature:**
- When viewing a contact's SMS conversation, the system finds any "orphaned" messages (inbound SMS not yet linked to a contact) that match by phone number
- These are automatically linked to show the **complete two-way conversation history**
- Ensures no messages are missed even if they arrived before the contact was created

---

## 10. Webhook Security

- **Token-based authentication**: Webhooks can require a secret token via `TWILIO_WEBHOOK_SECRET` environment variable
- Token can be passed as `?token=SECRET` query param or `X-Twilio-Webhook-Token` header
- Unauthorized attempts are logged and rejected

---

## 11. Connection Status Checking

- **API endpoint**: `GET /api/twilio/status` returns connection status
- **UI feedback**: If Twilio isn't connected, the SMS interface shows a clear warning that messaging is unavailable

---

## 12. Click-to-Open Contact from Inbox

- Clicking a message in the Messages tab opens the EntityDetailDrawer
- Automatically switches to the "SMS" tab so you can immediately reply

---

## Summary

These features collectively create a TextLine-like experience:
- Centralized inbox for managing customer SMS
- Threaded conversations with chat-style UI
- Template-based messaging with personalization (mail merge)
- Real-time delivery tracking
- Team collaboration through initials attribution
- Automatic reply status detection
- Mark as resolved workflow for inbox zero
