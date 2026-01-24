# Pepperoni Rollers Fundraising Management System

## Overview

This project is a fundraising workflow management system for Pepperoni Rollers, a food-based fundraising business. It provides comprehensive visualization and documentation for the entire order-to-delivery workflow. The system includes features for tracking customer contacts, orders, production, and delivery processes, aiming to streamline fundraising operations from lead inquiry to post-delivery feedback. Its core purpose is to assist operations managers in efficient workflow management.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter
- **State Management**: TanStack React Query
- **UI Components**: shadcn/ui built on Radix UI
- **Styling**: Tailwind CSS
- **Build Tool**: Vite
- **Design Principles**: Material Design-inspired, focusing on clarity and efficiency.

### Backend
- **Framework**: Express.js with TypeScript
- **Server**: Node.js
- **API Pattern**: RESTful endpoints
- **Build**: esbuild
- **Storage Interface**: Simple `IStorage` for swappable storage.

### Data Layer
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema**: Defined in `shared/schema.ts`
- **Validation**: Zod schemas generated from Drizzle.

### Core Features & Design Decisions
- **Authentication & Authorization**: Session-based authentication with SHA-256 password hashing and four user roles (`admin`, `ops`, `driver`, `customer`) for role-based route protection.
- **Application Configuration**: Dynamic settings managed via `server/config/app-config.yaml` and an Admin UI (`/settings`), covering branding, business rules, tax rules, products, delivery fees, communication settings, and workflow status definitions.
- **Communication Management**:
    - **Templates**: Full CRUD for email/SMS templates with mail merge variables.
    - **Composer**: Enhanced composer dialog with Rich Text Editor (TipTap), Twilio SMS integration, improved recipient selection, Gmail quick-launch, and file attachments (Replit Object Storage).
    - **Twilio SMS**: Sending and receiving via Replit's Twilio connector, including inbound SMS webhooks for contact matching and status webhooks for delivery updates. Supports optional token-based webhook security.
    - **SMS UI**: Chat-style interface in EntityDetailDrawer with threaded conversation, templates, character counter, delivery status, and a mechanism to link orphaned messages.
    - **SMS Inbox**: Nav bar badge and Pipeline dashboard "SMS" tab for messages needing replies, with "Resolve" functionality.
    - **SendGrid Email Integration**: Sending via Replit's SendGrid connector. Receiving via SendGrid Inbound Parse webhook. Supports email threading via Message-ID/In-Reply-To headers.
    - **Email UI**: Threaded email interface in EntityDetailDrawer (Email tab) with templates, rich text composition, CC/BCC management, and reply/compose functionality.
    - **Email Inbox**: Nav bar badge and Pipeline dashboard "Email" tab for emails needing replies, with "Resolve" functionality.
- **Workflow Management**:
    - **Pipeline Dashboard**: Interactive dashboard with drill-down, entity detail drawers, and context menus for Leads, Campaigns, and Orders, showing aggregated data.
    - **Order Collection Form**: Enhanced form with campaign pre-population, order editing, state-based tax calculation, and delivery fees.
    - **Production & Delivery Schedule**: `schedule` route with Calendar (FullCalendar) and Kanban (@dnd-kit) views for "Delivery" and "Pick-up" types.
    - **Unified Timeline View**: Gantt-style chart visualizing campaigns, milestones, and status.
    - **EntityDetailDrawer**: Unified component for viewing entity details from any view, with tabs for various information.
    - **Lead Time Templates**: Customizable milestone schedules with offset days, various milestone types, and color coding. Supports two-way date auto-population (Start → Delivery or Delivery → Start) with business day calculation. Per-campaign milestone adjustments are possible.
- **Contact & Campaign Management**:
    - **Inactive Contacts**: Toggle for showing/hiding inactive contacts with archive/restore.
    - **Bulk Archive**: Pipeline tables support bulk selection and archiving for Leads and Campaigns.
    - **Edit Tables Admin Page (`/edit-tables`)**: Full CRUD for Campaigns, Organizations, and Contacts, including inline editing of salesperson assignments and active/inactive status.
    - **Salesperson Assignment**: Leads and campaigns can be assigned to salespeople, with display and sorting in pipeline tables.
- **Webhook Integration**: Configurable outbound webhooks for events like `newCustomer`, `newCampaign`, and `deliveryDateChange`.
- **Public Order Collection Form**: (`/order-collection/:campaignId`) for sponsor coordinators to collect group orders, featuring grid layout, real-time quantity totals, estimated earnings, and auto-save.
- **Token-Based Form Access**: Public endpoints for submitters to reopen and edit intake forms before approval.
- **Spam Protection (Customer Intake Form)**: Multi-layered protection using a honeypot field, time-based validation (minimum form submission time), and IP-based rate limiting, with silent rejection for detected spam.

### Project Structure
- `client/`: Frontend React application.
- `server/`: Backend Express application.
- `shared/`: Shared types and database schema definitions.
- `migrations/`: Database migration scripts.

## External Dependencies

### Database
- **PostgreSQL**: Primary database.
- **connect-pg-simple**: Session storage.

### UI & Charting Libraries
- **Radix UI**: Accessible UI primitives.
- **Lucide React**: Icon library.
- **recharts**: Charting library.
- **FullCalendar**: Calendar component.
- **@dnd-kit**: Drag-and-drop library.

### Form & Validation
- **react-hook-form**: Form state management.
- **@hookform/resolvers**: Form validation resolvers.
- **zod**: Schema validation.

### Styling
- **Tailwind CSS**: Utility-first CSS framework.
- **class-variance-authority**: Component variant management.
- **tailwind-merge**: Tailwind class merging.

### Development Tools
- **Vite**: Development server and bundler.
- **esbuild**: Production server bundling.
- **tsx**: TypeScript execution.
- **drizzle-kit**: Database migration tooling.

## SendGrid Email Configuration

### Outbound Email (Sending)
Outbound email is handled via Replit's SendGrid connector, which manages API keys automatically. Emails are sent through the `/api/sendgrid/send-email` endpoint.

### Inbound Email (Receiving)
To receive emails, configure SendGrid's Inbound Parse feature:

1. **In SendGrid Dashboard**:
   - Go to Settings → Inbound Parse
   - Add a new Inbound Parse entry
   - Set domain (requires MX record configuration)
   - Set destination URL: `https://your-app.replit.app/api/webhooks/sendgrid/inbound`
   - Select "POST the raw, full MIME message" or just the parsed fields

2. **Webhook Endpoint**: `/api/webhooks/sendgrid/inbound`
   - Accepts multipart/form-data (SendGrid's format)
   - Parses email headers for threading (In-Reply-To, References, Message-ID)
   - Matches incoming emails to contacts by sender email address
   - Matches replies to original emails via Message-ID for proper threading
   - Stores emails in `communication_log` table

3. **Optional Security** (recommended for production):
   - Set `SENDGRID_INBOUND_WEBHOOK_SECRET` environment variable
   - Append `?token=YOUR_SECRET` to the webhook URL in SendGrid

### Email Threading
- When sending, the system generates a `threadId` and stores the SendGrid `messageId`
- When receiving replies, the `In-Reply-To` header is matched against stored `providerMessageId`
- Emails with matching threads share the same `contactId`, `campaignId`, and `organizationId`