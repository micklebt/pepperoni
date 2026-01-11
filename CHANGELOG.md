# Pepperoni Rollers - Feature Changelog

This document tracks all user-requested changes, improvements, and UI/UX capabilities added to the fundraising management application.

---

## January 2026

### Interactive Pipeline Dashboard Enhancement
- Added interactive pipeline dashboard with drill-down capabilities
- Click on lead/campaign cards to open detail drawer with tabbed views (Overview, Orders, Communications)
- Right-click context menus for quick actions (status changes, edit, delete)
- Full CRUD operations for all entities through modal dialogs

### Pipeline Card Layout Redesign
- **Row 1**: Organization name as prominent header (bold, larger font)
- **Row 2**: City and State with location pin icon
- **Row 3**: Primary contact name (bold) with email and phone
- Cards now show organization-first layout for easier scanning

### Quick Status Advancement
- "Advance" button on each card for one-click status progression
- Lead progression: New → Contacted → Qualified → Converted
- Campaign progression: Pending → Active → Collecting → Submitted → Production → Scheduled → Delivered → Completed
- Button only appears when next status is available

### Dual View Modes
- Toggle between Card view (kanban-style columns) and Table view
- View mode selector with grid/list icons in top-right of each tab
- Shared view mode across Leads and Campaigns tabs

### Advanced Filtering
- **Leads**: Search box, status filter, organization type filter
- **Campaigns**: Search box, status filter
- Real-time count display showing filtered results
- Filters apply to both card and table views

### Google Maps Integration
- Organization addresses linked to Google Maps
- "View on Google Maps" link in lead and campaign detail drawers
- Opens address directly in Google Maps (no API key required)
- Available in Organization section of detail views

### Status Change Confirmation
- Confirmation dialog before any status change
- Shows current status and new status with colored badges
- Visual arrow indicating status transition
- Cancel or Confirm options to prevent accidental changes
- Loading state shows "Updating..." during processing

### Clickable Contact Information
- Phone numbers now use `tel:` protocol (click to call)
- Email addresses now use `mailto:` protocol (click to compose)
- Available in:
  - Lead and Campaign cards
  - Detail drawer contact sections
  - Table view contact columns
- Click events properly isolated (don't trigger card navigation)

### Table Column Sorting
- Click any column header in table view to sort
- Visual sort indicators show current sort column and direction
- **Leads table**: Sort by Organization, Location, Contact, Status, Source
- **Campaigns table**: Sort by Campaign, Organization, Contact, Status, Progress
- Toggle between ascending/descending order by clicking the same column
- Progress column sorts by percentage completion

### Mail Merge Communication Composer
- 5 boilerplate communication templates:
  1. **Welcome & Introduction** - Initial outreach to new leads
  2. **Campaign Kickoff** - Sent when campaign is activated
  3. **Order Deadline Reminder** - Reminder as deadline approaches
  4. **Delivery Confirmation** - Confirms delivery date and details
  5. **Thank You & Follow-up** - Post-campaign thank you with feedback request
- Select recipient by Contact or Organization
- Optionally link to a Campaign for context
- Mail merge replaces placeholders with actual data (name, organization, dates, etc.)
- Preview mode shows merged content before sending
- Edit mode allows customization before sending
- Enter sender initials to track who sent communication
- Supports Email, Letter, and SMS formats
- All communications logged to repository with:
  - Date and time
  - Sender initials
  - Communication type (email/letter/sms)
  - Template used
  - Full content

---

## Components Added

| Component | Purpose |
|-----------|---------|
| `EntityDetailDrawer` | Slide-out drawer for viewing entity details with tabbed views |
| `EntityContextMenu` | Right-click menu with status changes and actions |
| `EntityFormDialog` | Modal forms for creating/editing contacts, campaigns, organizations |
| `DeleteConfirmDialog` | Confirmation dialog for delete operations |
| `StatusChangeConfirmDialog` | Confirmation dialog for status changes |
| `CommunicationComposer` | Mail merge communication composer with templates |

---

## API Endpoints Added

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/campaigns` | Create new campaign |
| GET | `/api/orders/campaign/:campaignId` | Get orders by campaign |
| Full CRUD | `/api/organizations` | Organization management |
| Full CRUD | `/api/contacts` | Contact/Lead management |
| Full CRUD | `/api/campaigns` | Campaign management |
| Full CRUD | `/api/orders` | Order management |
| Full CRUD | `/api/deliveries` | Delivery management |
| Full CRUD | `/api/feedback` | Feedback management |
| Full CRUD | `/api/communications` | Communication log management |

---

## Cache Invalidation Pattern

Mutations invalidate these query keys to refresh the pipeline:
- `/api/pipeline/metrics`
- `/api/pipeline/leads`
- `/api/pipeline/campaigns`
