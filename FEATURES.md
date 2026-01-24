# Pepperoni Rollers Lite - Feature Summary

A comprehensive fundraising management system designed to streamline the entire order-to-delivery workflow for food-based fundraising operations.

---

## Page-by-Page Feature Summary

### 1. Login Page (`/login`)
**Purpose**: Secure authentication entry point for all users.

**Features**:
- Username/password authentication
- Role-based access control (Admin, Ops, Driver, Customer)
- Session management with secure cookies
- Password hashing with SHA-256

**Significance**: Ensures only authorized personnel can access sensitive fundraising data, with different permission levels for different job functions.

---

### 2. Pipeline Dashboard (`/`)
**Purpose**: Central command center for managing leads, campaigns, and orders.

**Features**:
- **Three main tabs**: Leads, Campaigns, Orders
- Interactive data tables with sorting and filtering
- Entity detail drawers for quick access to full details
- Context menus for quick actions (edit, archive, message)
- Bulk selection and archive functionality
- Salesperson filtering across all views
- Real-time status badges and progress indicators
- SMS inbox badge showing messages needing response

**Significance**: Provides a single view of all active fundraising operations, enabling quick decision-making and efficient workflow management.

---

### 3. Forms Page (`/forms`)
**Purpose**: Internal forms for operations staff to manage various workflow stages.

**Sub-sections**:

#### Customer Intake Tab
- Review and process incoming fundraiser inquiries
- Approve or reject submissions
- Edit intake details before conversion to campaigns

#### Order Collection Tab
- View and manage order collection forms
- Edit existing orders with tax calculations
- State-based tax rules (WV, OH, PA)
- Delivery fee management (trip fees, mileage)

#### Delivery Tab
- Schedule and track deliveries
- Mark orders as delivered
- Driver assignment

#### Feedback Tab
- Collect post-delivery customer feedback
- Track satisfaction metrics

**Significance**: Centralizes all internal workflow forms, ensuring operations staff have quick access to every stage of the fundraising process.

---

### 4. Templates Page (`/templates`)
**Purpose**: Create and manage reusable communication templates for emails and SMS.

**Features**:
- Full CRUD for email and SMS templates
- Rich text editor (TipTap) for HTML email composition
- Mail merge variables (e.g., `{{contact_name}}`, `{{organization}}`)
- Template categories for organization
- Preview mode before sending
- Save and update templates directly from composer

**Significance**: Saves time by enabling staff to quickly send professional, consistent communications without rewriting common messages.

---

### 5. Schedule Page (`/schedule`)
**Purpose**: Visual production and delivery scheduling.

**Features**:
- **Calendar View**: FullCalendar-based monthly/weekly/daily views
- **Kanban View**: Drag-and-drop cards for visual workflow management
- Support for both "Delivery" and "Pick-up" event types
- Color-coded status indicators
- Click-through to campaign details

**Significance**: Helps operations managers visualize and coordinate production schedules, preventing conflicts and ensuring timely deliveries.

---

### 6. Settings Page (`/settings`)
**Purpose**: Administrative configuration for the entire system.

**Features**:
- **Branding**: Logo, company name, contact info
- **Business Rules**: Profit margins, order limits
- **Tax Configuration**: State-specific tax rates
- **Products**: Manage available products and pricing
- **Delivery Fees**: Configure trip and mileage fees
- **Communication Settings**: Default templates, sender info
- **Workflow Statuses**: Customize pipeline status options

**Significance**: Allows administrators to customize the system to match their specific business rules without code changes.

---

### 7. Salespeople Page (`/salespeople`)
**Purpose**: Manage sales team members and their assignments.

**Features**:
- Add, edit, and remove salespeople
- View assigned leads and campaigns per salesperson
- Track performance metrics
- Active/inactive status toggle

**Significance**: Enables sales team management and provides visibility into who is responsible for which accounts.

---

### 8. Workflows Page (`/workflows`)
**Purpose**: Visual documentation of business processes.

**Features**:
- Interactive flowcharts showing fundraising workflow
- Swim lane diagrams for cross-functional processes
- Tech stack recommendations
- Process documentation

**Significance**: Provides visual guidance for training and process standardization, ensuring all team members follow consistent procedures.

---

### 9. URL Shortener Page (`/url-shortener`)
**Purpose**: Create short, trackable links for campaigns.

**Features**:
- Generate shortened URLs
- Custom slugs for memorable links
- Click tracking and analytics
- QR code generation

**Significance**: Makes it easy to share campaign links in SMS messages and printed materials while tracking engagement.

---

### 10. Edit Tables Page (`/edit-tables`)
**Purpose**: Direct data management for core entities.

**Features**:
- **Three tabs**: Campaigns, Organizations, Contacts
- Full CRUD operations for all entities
- **Instant search** across all fields:
  - Campaigns: name, organization, status, salesperson
  - Organizations: name, type, city, state, phone, email
  - Contacts: name, email, phone, organization, role, lead status
- Inline editing for salesperson assignments
- Active/inactive status toggles
- Bulk delete operations

**Significance**: Gives administrators direct control over all data, with powerful search capabilities for quick access to any record.

---

### 11. Public Intake Form (`/intake`)
**Purpose**: Customer-facing form for new fundraiser inquiries.

**Features**:
- Multi-step form wizard
- Organization and contact information collection
- Fundraising goal and timeline inputs
- **Spam Protection** (4 layers):
  1. Honeypot field (hidden input)
  2. Time-based validation (min 10 seconds)
  3. IP-based rate limiting (5/hour)
  4. Silent rejection with fake success
- Token-based edit access for form submitters

**Significance**: Provides a professional, spam-protected entry point for new customers while capturing all necessary information for follow-up.

---

### 12. Public Order Collection Form (`/order-collection/:campaignId`)
**Purpose**: Allow sponsor coordinators to collect group orders.

**Features**:
- Grid layout with group rows and product columns
- Real-time quantity totals per product and group
- Estimated earnings calculator based on profit percentage
- Auto-save with toast notifications
- Mobile-responsive design

**Significance**: Enables distributed order collection without requiring login, making it easy for schools and organizations to gather orders from multiple groups.

---

## Cross-Cutting Features

### Communication System
- **Email**: Full SendGrid integration with CC/BCC support
- **SMS**: Twilio integration for sending and receiving texts
- **Conversation UI**: Chat-style SMS interface with delivery status
- **File Attachments**: Upload and attach PDFs, images, audio to communications
- **Activity Logging**: Complete history of all communications per contact/campaign

### Entity Detail Drawer
- Unified component accessible from any view
- Tabs for Details, Orders, Delivery, Communications, History
- Quick actions without leaving current context

### Bulk Operations
- Multi-select with checkboxes
- Bulk archive for leads and campaigns
- Confirmation dialogs for destructive actions

### Integration Support
- **Make.com**: Webhook integration for workflow automation
- **Twilio**: SMS sending, receiving, and status tracking
- **SendGrid**: Transactional email with templates
- **GitHub**: Version control integration
- **Google Mail**: Quick-launch email composition

---

## User Roles & Permissions

| Feature | Admin | Ops | Driver | Customer |
|---------|-------|-----|--------|----------|
| Pipeline Dashboard | Full | Full | View | Limited |
| Forms | Full | Full | Delivery | Intake |
| Templates | Full | Full | - | - |
| Schedule | Full | Full | View | - |
| Settings | Full | - | - | - |
| Salespeople | Full | View | - | - |
| Edit Tables | Full | - | - | - |

---

## Technical Highlights

- **Real-time Updates**: TanStack Query for efficient data fetching and cache management
- **Responsive Design**: Mobile-friendly layouts throughout
- **Accessibility**: Radix UI primitives for accessible components
- **Dark Mode**: Full theme support with system preference detection
- **Type Safety**: Full TypeScript coverage frontend and backend

---

*Last Updated: January 2026*
