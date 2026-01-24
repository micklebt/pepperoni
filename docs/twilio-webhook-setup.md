# Twilio Webhook Configuration Guide

## Overview

This document describes the one-time configuration required to enable **inbound SMS receiving** in the Pepperoni Rollers application. Without this configuration, the app can send SMS messages but cannot receive replies.

## Background

When a customer replies to an SMS sent from the application, Twilio needs to know where to forward that message. This is done by configuring webhook URLs in the Twilio Console. This is a one-time setup per phone number.

## Prerequisites

- Access to the Twilio Console (https://console.twilio.com)
- The application's public URL (e.g., `https://your-app.replit.app`)
- Admin access to configure the Twilio phone number

## Configuration Steps

### Step 1: Access Twilio Console

1. Log in to https://console.twilio.com
2. Navigate to **Phone Numbers** → **Manage** → **Active Numbers**
3. Click on the phone number used by the application (e.g., +1 330-875-3500)

### Step 2: Configure Incoming Message Webhook

Under the **Messaging Configuration** section:

| Setting | Value |
|---------|-------|
| **A message comes in** | Webhook |
| **URL** | `https://YOUR-APP-URL/api/twilio/webhook/incoming` |
| **HTTP Method** | POST |

Replace `YOUR-APP-URL` with the actual application domain.

### Step 3: Configure Status Callback (Optional but Recommended)

To receive delivery status updates (sent, delivered, failed):

| Setting | Value |
|---------|-------|
| **Status Callback URL** | `https://YOUR-APP-URL/api/twilio/webhook/status` |
| **HTTP Method** | POST |

### Step 4: Save Changes

Click **Save** at the bottom of the page.

## Security Configuration (Recommended for Production)

### Token-Based Authentication

For added security, the webhooks support token-based authentication:

1. Add environment variable in Replit:
   - Key: `TWILIO_WEBHOOK_SECRET`
   - Value: A secure random string (e.g., generate with `openssl rand -hex 32`)

2. Update the Twilio webhook URLs to include the token:
   ```
   https://YOUR-APP-URL/api/twilio/webhook/incoming?token=YOUR_SECRET
   https://YOUR-APP-URL/api/twilio/webhook/status?token=YOUR_SECRET
   ```

When `TWILIO_WEBHOOK_SECRET` is set, requests without the correct token will be rejected with a 403 error.

## Verification

To verify the configuration is working:

1. Send an SMS from the application to a test phone number
2. Reply to the SMS from the test phone
3. Check the application logs for: `Incoming SMS webhook received`
4. Verify the message appears in the SMS conversation view

## Webhook Endpoints Reference

| Endpoint | Purpose | Expected Twilio Parameters |
|----------|---------|---------------------------|
| `POST /api/twilio/webhook/incoming` | Receive inbound SMS | `From`, `To`, `Body`, `MessageSid` |
| `POST /api/twilio/webhook/status` | Delivery status updates | `MessageSid`, `MessageStatus` |

### Delivery Status Values

- `queued` - Message queued for sending
- `sent` - Message sent to carrier
- `delivered` - Message delivered to recipient
- `failed` - Message failed to send
- `undelivered` - Message could not be delivered

## Troubleshooting

### Messages not being received

1. Verify the webhook URL is publicly accessible
2. Check that the URL is correctly entered in Twilio (no typos)
3. Review application logs for webhook attempts
4. Ensure the app is running and accessible

### 403 Forbidden errors

- If using webhook security, verify the token matches `TWILIO_WEBHOOK_SECRET`
- Check that the token is included in the URL query parameter

### Contact not matched to incoming message

- The system matches phone numbers by their last 10 digits
- Ensure the contact's phone number is stored in the database
- Check logs for "Multiple contacts match phone" warnings

## Configuration Date

Initial configuration: January 2026

## Related Files

- `server/routes.ts` - Webhook endpoint implementations
- `server/twilio-service.ts` - Twilio client and SMS sending logic
- `client/src/components/pipeline/SmsConversation.tsx` - SMS conversation UI
