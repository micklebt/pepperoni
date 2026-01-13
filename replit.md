# Pepperoni Rollers Fundraising Management System

## Overview

This is a fundraising workflow management application for Pepperoni Rollers, a food-based fundraising business. The application provides visualization and documentation of the complete order-to-delivery workflow, including flowcharts, swim lane diagrams, and tech stack recommendations. The system is designed to help operations managers track customer contacts, orders, production, and delivery processes.

**See [CHANGELOG.md](./CHANGELOG.md) for a complete history of user-requested features and improvements.**

## Recent Changes (January 2026)

### Comprehensive Demo Data Seeding
- Added `server/seed-demo-data.ts` with high-fidelity test data generator
- **Load Demo Data** button in nav header triggers `/api/admin/seed` endpoint
- Creates 100+ organizations across WV, OH, PA, MD, VA with varied types (schools, churches, sports teams, civic groups)
- Generates 200+ contacts with varied lead statuses, roles, and contact info
- Creates 120 campaigns spanning January 2025 through July 2026 with proper status progression
- Populates 170+ orders with 700+ line items, state-based tax calculations, and optional fees
- Creates 150+ deliveries, payments, feedback entries, and 450+ communication log entries
- Adds 3 lead time templates (Standard 4-Week, Express 2-Week, Extended 6-Week)
- Respects foreign key constraints with proper insertion order

### Authentication & Role-Based Access Control
- Complete authentication system with login/logout functionality
- Four user roles: `admin`, `ops`, `driver`, `customer`
- Session-based authentication with SHA-256 password hashing
- Role-based route protection via `ProtectedRoute` component
- Default seeded users: admin/admin123, ops/ops123, driver/driver123, customer/customer123

### Permissions System
- **Admin**: Access to all routes and features
- **Ops (Operations Manager)**: Pipeline, Templates, Forms, About
- **Driver**: Forms (Delivery, Feedback only), About
- **Customer**: Forms (Lead Inquiry only), About

### Communication Templates
- Full CRUD for email/SMS templates at `/templates` route
- Template categories: lead_nurture, campaign_kickoff, order_confirmation, delivery_notification, feedback_request, campaign_reminder
- Mail merge variables: {{firstName}}, {{lastName}}, {{organizationName}}, {{campaignName}}, {{orderTotal}}, etc.
- 7 default templates seeded in demo data

### Inactive Contacts Management
- Toggle to show/hide inactive contacts in Pipeline
- Archive/restore operations via context menu and detail drawer
- Visual indicators for inactive contacts (strikethrough, muted styling)

### Campaign History
- "Previous Campaigns" tab in EntityDetailDrawer
- Shows past fundraisers for each organization with status and date range

### Alternate POC (Point of Contact) Display
- Organization contacts displayed in detail drawers for both leads and campaigns
- Shows primary contacts with highlighted styling and alternate contacts
- Full contact info: name, role, email, phone with clickable links

### Order Collection Form Enhancements
- **Campaign Pre-Population**: 
  - When navigating from Pipeline via "Add Order" context menu, form auto-populates with campaign data
  - Organization name, contact name, email, phone, and delivery state are pre-filled
  - Campaign context banner shows current campaign details
- **Order Editing Capability**:
  - Existing draft/submitted orders are shown in a panel for the campaign
  - Click an existing order to load all its details and line items for editing
  - "Start New Order" button to clear editing mode and begin fresh
  - Updates stay on form for continued editing; new orders show success screen
- **State-Based Tax Calculation**:
  - West Virginia (WV): 7.5% tax automatically applied (required)
  - Ohio (OH): 6.5% optional tax with opt-in toggle
  - Pennsylvania (PA): 6% optional tax with opt-in toggle
  - Other states: No tax applied
- **Optional Delivery Fees**:
  - Trip Fee: Optional flat fee for delivery trips
  - Mileage Fee: Optional fee for delivery mileage
- **Amount Raised Breakdown**:
  - Shows total amount raised for the organization (40% profit margin)
  - Per-product breakdown of fundraising profit
- All fees and tax data persisted to database for audit purposes
- Order line items stored in database with product references

### Production & Delivery Schedule
- New `/schedule` route for managing production and delivery timelines
- **Calendar View**: FullCalendar integration with drag-and-drop date rescheduling
- **Kanban View**: @dnd-kit powered drag-and-drop status changes across columns
- **Unified Timeline View**: Gantt-style chart showing ALL campaigns simultaneously
  - Absolute date X-axis spanning entire campaign date range
  - Campaign rows on Y-axis with organization names and status badges
  - Colored milestone dots for each milestone type (start, deadline, production, delivery)
  - Red vertical "Today" line that moves with each passing day
  - Zoom controls (20-80px per day) for adjusting timeline density
  - Auto-scrolls to today's position on load
  - Status legend with color coding
- Status-based color coding for orders and deliveries
- Accessible to Admin and Ops roles only

### Lead Time Templates
- New "Lead Time" tab on Templates page for managing milestone schedules
- **Template Management**: Create/edit/delete lead time templates with custom names
- **Milestone Rules**: Define milestone types with offset days (negative = before delivery, positive = after)
- **Milestone Types**: campaign_start, order_deadline, payment_due, final_order_due, production_start, production_complete, delivery_scheduled, delivery_date, followup_due, custom
- **Business Day Support**: Each milestone can use calendar days or business days for offset calculation
- **Color Coding**: Custom colors per milestone for visual distinction in timeline chart
- **Timeline Visualization**: TimelineChart component using Recharts shows waterfall/Gantt style chart
- Computes milestone dates dynamically from campaign delivery date and template offsets

### Pipeline Dashboard Enhancement
- Added interactive pipeline dashboard with drill-down capabilities
- Click on lead/campaign cards to open detail drawer with tabbed views (Overview, Orders, Communications)
- Right-click context menus for quick actions (status changes, edit, delete, view calendar, view timeline)
- Full CRUD operations for all entities through modal dialogs
- **View Calendar/Timeline**: Context menu options on leads and campaigns to navigate to Schedule page with selected view

### Application Configuration System
- **YAML Configuration File**: `server/config/app-config.yaml` stores all dynamic settings
- **Admin Settings Page**: `/settings` route for managing configuration (admin-only access)
- **Configuration Sections**:
  - **Branding**: Company name, tagline, support contact info
  - **Business Rules**: Profit margins, order limits, payment terms, delivery lead days
  - **Tax Rules**: State-by-state tax rates with required/optional flags
  - **Products**: Product catalog with pricing, costs, units per case
  - **Delivery Fees**: Trip fees, mileage rates, free delivery thresholds
  - **Communication**: Email/SMS settings, reminder timing
  - **Workflow**: Status definitions for leads, campaigns, orders, deliveries with colors
- **Zod Validation**: All configuration validated via `shared/config.ts` schemas
- **ConfigService**: Caching, loading, and saving with audit trail (updatedBy, lastUpdated)
- **API Endpoints**: GET/PUT /api/config for full config, GET/PUT /api/config/:section for sections

### Key Components
- `AuthContext`: Authentication state provider
- `ProtectedRoute`: Route protection by role
- `Templates.tsx`: Communication template management page with Lead Time tab
- `Login.tsx`: Login page with branded design
- `EntityDetailDrawer`: Slide-out drawer for viewing entity details with related data
- `EntityContextMenu`: Right-click menu with status changes and actions
- `EntityFormDialog`: Modal forms for creating/editing contacts, campaigns, organizations
- `DeleteConfirmDialog`: Confirmation dialog for delete operations
- `TimelineChart.tsx`: Recharts-based waterfall/Gantt chart for milestone visualization

### API Endpoints
- `POST /api/auth/login`: User authentication
- `POST /api/auth/logout`: Session logout
- `GET /api/auth/me`: Get current user
- `GET /api/contacts/active`: Get active contacts
- `GET /api/contacts/inactive`: Get inactive contacts
- `PUT /api/contacts/:id/archive`: Archive contact
- `PUT /api/contacts/:id/restore`: Restore contact
- `GET /api/campaigns/:id/details`: Get campaign with organization and contact data
- `GET /api/orders/campaign/:campaignId`: Get orders for a campaign
- `GET /api/orders/:id/details`: Get order with line items
- `GET /api/schedule`: Get all orders and deliveries with campaign/organization data for schedule views
- `GET /api/lead-time-templates`: Get all lead time templates with milestones
- `POST /api/lead-time-templates`: Create lead time template with milestones
- `PUT /api/lead-time-templates/:id`: Update lead time template and milestones
- `DELETE /api/lead-time-templates/:id`: Delete lead time template and milestones
- Full CRUD for templates, organizations, contacts, campaigns, orders, deliveries, feedback, communications

### Card Layout (Updated January 2026)
Lead and Campaign cards now display:
- **Row 1**: Organization name (prominent h3 header with bold styling)
- **Row 2**: City, State with location pin icon
- **Row 3**: Primary contact name (bold) with email and phone
- **Advance Button**: Quick status progression button on each card

### Cache Invalidation Pattern
Mutations invalidate these query keys to refresh the pipeline:
- `/api/pipeline/metrics`
- `/api/pipeline/leads`
- `/api/pipeline/campaigns`

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **Build Tool**: Vite with hot module replacement

The frontend follows a component-based architecture with reusable UI components in `client/src/components/ui/`. Custom application components like flowcharts and diagrams are in `client/src/components/`. The design follows Material Design-inspired principles focusing on clarity and efficiency for operations management.

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Server**: Node.js with HTTP server
- **API Pattern**: RESTful endpoints prefixed with `/api`
- **Build**: esbuild for production bundling

The backend uses a simple storage interface pattern (`IStorage`) allowing easy swapping between in-memory storage and database implementations. Routes are registered in `server/routes.ts`.

### Data Layer
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema**: Defined in `shared/schema.ts` using Drizzle's table definitions
- **Validation**: Zod schemas generated from Drizzle schemas via drizzle-zod
- **Migrations**: Managed via `drizzle-kit push`

The schema currently includes a users table with UUID primary keys. Workflow-related types (WorkflowStep, SwimLaneEntity) are defined as TypeScript types for frontend use.

### Project Structure
```
├── client/           # Frontend React application
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── hooks/        # Custom React hooks
│   │   ├── lib/          # Utilities and data
│   │   └── pages/        # Route page components
├── server/           # Backend Express application
├── shared/           # Shared types and schema
└── migrations/       # Database migrations
```

### Path Aliases
- `@/*` maps to `client/src/*`
- `@shared/*` maps to `shared/*`
- `@assets/*` maps to `attached_assets/*`

## External Dependencies

### Database
- **PostgreSQL**: Primary database (configured via DATABASE_URL environment variable)
- **connect-pg-simple**: Session storage for PostgreSQL

### UI Libraries
- **Radix UI**: Full suite of accessible UI primitives (dialog, dropdown, tabs, etc.)
- **Lucide React**: Icon library
- **embla-carousel-react**: Carousel component
- **cmdk**: Command palette component
- **vaul**: Drawer component
- **react-day-picker**: Calendar/date picker
- **recharts**: Charting library

### Form & Validation
- **react-hook-form**: Form state management
- **@hookform/resolvers**: Form validation resolvers
- **zod**: Schema validation

### Styling
- **Tailwind CSS**: Utility-first CSS framework
- **class-variance-authority**: Component variant management
- **tailwind-merge**: Tailwind class merging utility

### Build & Development
- **Vite**: Development server and bundler
- **esbuild**: Production server bundling
- **tsx**: TypeScript execution for development
- **drizzle-kit**: Database migration tooling