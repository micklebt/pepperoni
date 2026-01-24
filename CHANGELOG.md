# Pepperoni Rollers - Feature Changelog

This document tracks all user-requested changes, improvements, and UI/UX capabilities added to the fundraising management application.

---

## January 15, 2026 (Configuration Binding)

### Dynamic Configuration Binding

#### YAML Configuration as Single Source of Truth
- All business rules, tax rates, delivery fees, and workflow statuses now read from `server/config/app-config.yaml`
- Changes made in the Settings UI immediately take effect throughout the application
- No code changes required for business rule modifications

#### Tax Rules Integration
- State tax rates (WV, OH, PA, etc.) are read from YAML config at runtime
- Tax rates, required/optional flags, and state names configurable through Settings
- Backend order calculations use config service instead of hardcoded values
- Frontend order form fetches tax config from API for consistent calculations

#### Business Rules Integration
- Profit margin percentage now configurable (default: 40%)
- Order limits (minimum/maximum amounts) read from config
- Payment terms and delivery lead days configurable
- Order form uses config values for fundraising profit calculations

#### Delivery Fees Integration
- Default trip fee, mileage rate per mile, and free delivery threshold configurable
- Values fetched from config API for order form calculations
- Changes in Settings take immediate effect on new orders

#### Workflow Status Integration
- Lead and campaign statuses read from YAML config
- Status colors, labels, and order configurable through Settings
- Pipeline page dynamically builds status columns from config
- Terminal statuses excluded from pipeline columns (configurable)

### Fallback Safety
- All config values have safe defaults if YAML config fails to load
- Frontend components use default values while config is loading
- Graceful degradation ensures application continues to function

---

## January 15, 2026 (Codex Review Updates)

### Security Improvements

#### PBKDF2 Password Hashing
- Upgraded from SHA-256 to PBKDF2 with 120,000 iterations
- Random 16-byte salt per password for enhanced security
- Timing-safe password comparison to prevent timing attacks
- Automatic legacy hash upgrade on login (backward compatible)

#### Secure Session Secret
- Session secret now uses `crypto.randomBytes(32)` as fallback
- Eliminates hardcoded secrets in production environments

#### Authentication Middleware
- Added `requireAuthenticatedUser` middleware for protected routes
- Added `requireAdmin` middleware for admin-only operations
- Added `isPublicApiRoute` helper for unauthenticated endpoints

### New Validation Schemas
- `scheduleOrderStatusSchema` - validates order status updates
- `scheduleDeliveryStatusSchema` - validates delivery status updates
- `rescheduleDeliverySchema` - validates delivery rescheduling requests
- Lead time template and milestone validation schemas

### User Experience

#### Quick Start Guide (Home Page)
- Added "Quick Start (3 simple steps)" section below workflow tabs
- Step 1: Review the Pipeline - links to main pipeline view
- Step 2: Check the Schedule - links to schedule management
- Step 3: Confirm Settings - links to configuration page

#### Status Legend (Pipeline Page)
- Color-coded status legend above the tabs
- Dynamically shows lead statuses or campaign statuses based on active tab
- Helps users understand what each status color represents

### Delivery Scheduling

#### Default 9:00 AM Delivery Time
- When deliveries are scheduled without a specific time, defaults to "9:00 AM - 10:00 AM"
- Operators can then manually adjust the time window as needed

### Schedule View Enhancements

#### Calendar Week View Time Preservation
- Drag-and-drop in week view now saves the exact time window to the database
- When moving a delivery to a specific time slot, that time is preserved
- Supports precise scheduling adjustments by the hour

#### Collapsible Kanban Cards
- Kanban view cards can be collapsed/expanded
- Collapsed state shows organization name + city for compact viewing
- Expanded state shows full delivery/order details
- Helps manage large numbers of items on the board

### Integrations

#### GitHub Repository Connection
- Code repository connected to GitHub at https://github.com/micklebt/pepperoni
- API endpoints for repository management
- Automatic code synchronization capabilities

---

## January 2026

### Production & Delivery Schedule

#### Dual View Schedule Management
- New `/schedule` route for managing production and delivery timelines
- Toggle between **Calendar** and **Kanban** view modes
- Accessible to Admin and Ops roles

#### Calendar View
- FullCalendar integration with drag-and-drop date rescheduling
- Status-based color coding for visual identification:
  - **Orders**: Blue (Submitted), Purple (Invoiced), Green (Paid), Orange (In Production), Cyan (Ready), Emerald (Delivered)
  - **Deliveries**: Blue (Scheduled), Orange (In Transit), Green (Delivered), Emerald (Confirmed), Red (Issue Reported)
- Day, Week, and Month views available
- Click events to view order/delivery details

#### Kanban Board
- Drag-and-drop status changes across columns
- Separate tabs for Orders and Deliveries
- Visual feedback with ring highlight on drop targets
- Real-time status updates with toast notifications
- Cards display order ID, organization name, campaign, dates, and totals

---

### Authentication & Security

#### Role-Based Access Control
- Complete authentication system with login/logout functionality
- Four user roles: `admin`, `ops`, `driver`, `customer`
- Session-based authentication with SHA-256 password hashing
- Role-based route protection via `ProtectedRoute` component
- Default seeded users: admin/admin123, ops/ops123, driver/driver123, customer/customer123

#### Permissions System
| Role | Access |
|------|--------|
| **Admin** | All routes and features |
| **Ops** | Pipeline, Templates, Forms, About |
| **Driver** | Forms (Delivery, Feedback only), About |
| **Customer** | Forms (Lead Inquiry only), About |

---

### Pipeline Dashboard

#### Interactive Pipeline Dashboard
- Drill-down capabilities with click-to-open detail drawers
- Tabbed views in drawers: Overview, Orders, Communications
- Right-click context menus for quick actions (status changes, edit, delete, archive)
- Full CRUD operations for all entities through modal dialogs

#### Pipeline Card Layout
- **Row 1**: Organization name as prominent header (bold, larger font)
- **Row 2**: City and State with location pin icon
- **Row 3**: Primary contact name (bold) with email and phone
- Cards show organization-first layout for easier scanning

#### Quick Status Advancement
- "Advance" button on each card for one-click status progression
- Lead progression: New → Contacted → Qualified → Converted
- Campaign progression: Pending → Active → Collecting → Submitted → Production → Scheduled → Delivered → Completed

#### Dual View Modes
- Toggle between Card view (kanban-style columns) and Table view
- View mode selector with grid/list icons in top-right of each tab
- Shared view mode preference persists using localStorage

#### Advanced Filtering
- **Leads**: Search box, status filter, organization type filter
- **Campaigns**: Search box, status filter
- Real-time count display showing filtered results
- Filters apply to both card and table views

#### Inactive Contacts Management
- Toggle to show/hide inactive contacts in Pipeline
- Archive/restore operations via context menu and detail drawer
- Visual indicators for inactive contacts (strikethrough, muted styling)

#### Campaign History
- "Previous Campaigns" tab in EntityDetailDrawer
- Shows past fundraisers for each organization with status and date range

#### Alternate POC Display
- Organization contacts displayed in detail drawers for both leads and campaigns
- Shows primary contacts with highlighted styling and alternate contacts
- Full contact info: name, role, email, phone with clickable links

#### Google Maps Integration
- Organization addresses linked to Google Maps
- "View on Google Maps" link in lead and campaign detail drawers
- Opens address directly in Google Maps (no API key required)

#### Table Column Sorting
- Click any column header in table view to sort
- Visual sort indicators show current sort column and direction
- **Leads table**: Sort by Organization, Location, Contact, Status, Source
- **Campaigns table**: Sort by Campaign, Organization, Contact, Status, Progress
- Toggle between ascending/descending order

#### Status Change Confirmation
- Confirmation dialog before any status change
- Shows current status and new status with colored badges
- Visual arrow indicating status transition
- Cancel or Confirm options to prevent accidental changes

#### Clickable Contact Information
- Phone numbers use `tel:` protocol (click to call)
- Email addresses use `mailto:` protocol (click to compose)
- Available in cards, detail drawers, and table views

---

### Forms

#### Lead Inquiry Form
- Multi-step wizard for new fundraiser inquiries
- Progress tracking through form steps
- Organization and contact information collection
- Fundraising goals and participant count
- Preferred start date selection
- Lead source tracking

#### Order Collection Form

##### Campaign Pre-Population
- When navigating from Pipeline via "Add Order" context menu, form auto-populates with campaign data
- Organization name, contact name, email, phone, and delivery state are pre-filled
- Campaign context banner shows current campaign details

##### Order Editing Capability
- Existing draft/submitted orders shown in a panel for the campaign
- Click an existing order to load all its details and line items for editing
- "Start New Order" button to clear editing mode and begin fresh
- Updates stay on form for continued editing; new orders show success screen

##### State-Based Tax Calculation
| State | Tax Rate | Behavior |
|-------|----------|----------|
| West Virginia (WV) | 7.5% | Automatically applied (required) |
| Ohio (OH) | 6.5% | Optional with opt-in toggle (default) |
| Pennsylvania (PA) | 6% | Optional with opt-in toggle |
| Other states | 0% | No tax applied |

##### Optional Delivery Fees
- **Trip Fee - Minimum Order Not Met**: Optional flat fee for delivery trips
- **Mileage Fee**: Optional fee for delivery mileage
- Both fees added to order total and persisted to database

##### Amount Raised Breakdown
- Shows total amount raised for the organization (40% profit margin)
- Per-product breakdown of fundraising profit
- Real-time calculation as quantities change

##### Order Lifecycle Management
- Dropdown action menu on each order with:
  - Cancel Order (moves to cancelled status)
  - Archive Order (soft delete, removes from active view)
  - Restore Order (unarchives cancelled/archived orders)
  - Delete Order (permanent removal for draft/cancelled orders only)
- Status-based action availability

#### Delivery Scheduling Form
- Status tracking with driver assignment
- Location details and scheduled time windows
- Driver name and phone fields
- Delivery confirmation workflow

#### Customer Feedback Form
- Star ratings (1-5) for overall experience
- Product quality rating
- Delivery experience rating
- Would recommend toggle
- Comments and issues text fields

---

### Communication System

#### Communication Templates (CRUD)
- Full template management at `/templates` route
- Template categories:
  - lead_nurture
  - campaign_kickoff
  - order_confirmation
  - delivery_notification
  - feedback_request
  - campaign_reminder
- Support for Email and SMS template types
- 7 default templates seeded in demo data

#### Mail Merge Variables
| Variable | Description |
|----------|-------------|
| `{{firstName}}` | Contact first name |
| `{{lastName}}` | Contact last name |
| `{{organizationName}}` | Organization name |
| `{{campaignName}}` | Campaign name |
| `{{orderTotal}}` | Order total amount |
| `{{startDate}}` | Campaign start date |
| `{{endDate}}` | Campaign end date |
| `{{deliveryDate}}` | Scheduled delivery date |
| `{{orderNumber}}` | Order reference number |

#### Mail Merge Communication Composer
- 5 boilerplate communication templates:
  1. **Welcome & Introduction** - Initial outreach to new leads
  2. **Campaign Kickoff** - Sent when campaign is activated
  3. **Order Deadline Reminder** - Reminder as deadline approaches
  4. **Delivery Confirmation** - Confirms delivery date and details
  5. **Thank You & Follow-up** - Post-campaign thank you with feedback request
- Select recipient by Contact or Organization
- Optionally link to a Campaign for context
- Preview mode shows merged content before sending
- Edit mode allows customization before sending
- Enter sender initials to track who sent communication
- Supports Email, Letter, and SMS formats
- All communications logged to repository

#### Gmail Quick Access Panel
- Quick access to Gmail for sending emails
- Opens Gmail compose window with pre-filled recipient
- Available from communication composer and contact details

---

### System & Infrastructure

#### Auto-Seeding
- Admin user (admin/admin123) auto-created when no users exist
- Base products (prod-1 through prod-5) ensured on every startup
- Demo data seeding for development/testing

#### Product Health Check
- `/api/health/products` endpoint for production debugging
- Automatically seeds missing products with correct IDs
- Fixes product ID mismatches between development and production

#### Database Persistence
- All order data persisted including:
  - Tax rate and calculated tax amount
  - Trip fee and mileage fee
  - Delivery state and tax opt-in preference
  - Order line items with product references and names

---

## Components Added

| Component | Purpose |
|-----------|---------|
| `AuthContext` | Authentication state provider |
| `ProtectedRoute` | Route protection by role |
| `Login` | Login page with branded design |
| `Templates` | Communication template management page |
| `EntityDetailDrawer` | Slide-out drawer for viewing entity details with tabbed views |
| `EntityContextMenu` | Right-click menu with status changes and actions |
| `EntityFormDialog` | Modal forms for creating/editing contacts, campaigns, organizations |
| `DeleteConfirmDialog` | Confirmation dialog for delete operations |
| `StatusChangeConfirmDialog` | Confirmation dialog for status changes |
| `CommunicationComposer` | Mail merge communication composer with templates |
| `OrderCollectionForm` | Comprehensive order form with tax and fee calculations |

---

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | User authentication |
| POST | `/api/auth/logout` | Session logout |
| GET | `/api/auth/me` | Get current user |

### Contacts
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/contacts/active` | Get active contacts |
| GET | `/api/contacts/inactive` | Get inactive contacts |
| PUT | `/api/contacts/:id/archive` | Archive contact |
| PUT | `/api/contacts/:id/restore` | Restore contact |

### Campaigns
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/campaigns/:id/details` | Get campaign with organization and contact data |

### Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/orders/campaign/:campaignId` | Get orders for a campaign |
| GET | `/api/orders/:id/details` | Get order with line items |
| PUT | `/api/orders/:id` | Update order (full or partial) |
| DELETE | `/api/orders/:id` | Delete order (draft/cancelled only) |

### Health & Diagnostics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health/products` | Check and seed product data |

### Full CRUD Resources
- `/api/organizations` - Organization management
- `/api/contacts` - Contact/Lead management
- `/api/campaigns` - Campaign management
- `/api/orders` - Order management
- `/api/deliveries` - Delivery management
- `/api/feedback` - Feedback management
- `/api/communications` - Communication log management
- `/api/templates` - Communication template management

---

## Cache Invalidation Pattern

Mutations invalidate these query keys to refresh the pipeline:
- `/api/pipeline/metrics`
- `/api/pipeline/leads`
- `/api/pipeline/campaigns`
- `/api/orders/campaign/:campaignId`
