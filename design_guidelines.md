# Pepperoni Rollers Fundraising Management System - Design Guidelines

## Design Approach

**Selected Approach:** Design System (Material Design-inspired)
**Justification:** This is a utility-focused operations management application requiring clarity, efficiency, and information density. The focus is on workflow management, order processing, and status tracking - not visual marketing.

**Core Principles:**
- Clarity over decoration - every element serves a functional purpose
- Scannable information hierarchy for quick decision-making
- Consistent status indicators and visual feedback
- Efficient data entry and navigation

---

## Typography

**Font Family:** Inter (primary), Roboto Mono (data/codes)

**Scale:**
- Page Headers: text-2xl font-semibold
- Section Headers: text-lg font-medium
- Body Text: text-base font-normal
- Labels/Meta: text-sm font-medium
- Data/Codes: text-sm font-mono

---

## Layout System

**Spacing Primitives:** Use Tailwind units of 2, 4, 6, and 8 primarily
- Component padding: p-4 or p-6
- Section spacing: space-y-6 or space-y-8
- Tight groupings: space-y-2 or space-y-4
- Page margins: px-6 lg:px-8

**Grid Structure:**
- Main container: max-w-7xl mx-auto
- Two-column layouts: grid-cols-1 lg:grid-cols-3 (sidebar + main content)
- Card grids: grid-cols-1 md:grid-cols-2 xl:grid-cols-3

---

## Component Library

### Navigation
**Top Bar:** Fixed header with logo, main navigation tabs, notification bell, user menu
**Sidebar:** Collapsible left sidebar with Dashboard, Orders, Customers, Calendar, Settings

### Dashboard Components
**Stat Cards:** 2x2 or 3x1 grid showing key metrics (Active Orders, Pending Deliveries, Revenue This Month)
**Activity Feed:** Chronological list of recent actions with timestamps and status badges
**Quick Actions:** Prominent CTA buttons for "New Order" and "New Customer"

### Order Management
**Order List/Table:** Sortable/filterable table with columns: Order ID, Customer, Date, Status, Total, Actions
**Order Detail View:** Split layout - left side shows order summary, right side shows timeline/activity log
**Status Badges:** Pill-shaped badges with distinct states (Pending, In Production, Scheduled, Delivered)

### Forms
**Order Form:** Multi-step wizard or single long-form with clear sections
- Customer selection (searchable dropdown)
- Product selection (checkboxes with quantities)
- Delivery details (date picker, address fields)
- Notes/special instructions (textarea)
**Validation:** Inline error messages, required field indicators, success confirmations

### Data Display
**Tables:** Striped rows, hover states, sortable headers, pagination or infinite scroll
**Cards:** Rounded corners (rounded-lg), subtle shadows, clear hierarchy within card content
**Empty States:** Friendly illustrations/icons with actionable text when no data exists

### Status Indicators
**Timeline View:** Vertical stepper showing order progression (Ordered → In Production → Ready → Delivered)
**Progress Bars:** For batch production status
**Color Coding:** Neutral for pending, blue for in-progress, green for completed, red for issues

### Calendar/Scheduling
**Calendar Grid:** Month/week views showing delivery schedules
**Time Slots:** Visual blocks showing scheduled deliveries with customer names

### Communication Log
**Message Thread:** Chat-like interface showing email/SMS/call logs with timestamps and sender info
**Quick Reply:** Inline text input with template options

---

## Interactions & States

**Buttons:**
- Primary: Solid background, medium font-weight
- Secondary: Outlined border, transparent background
- Sizes: Small (py-2 px-4), Medium (py-2.5 px-6), Large (py-3 px-8)

**Hover States:**
- Table rows: Subtle background change
- Cards: Slight shadow elevation
- Buttons: Opacity or brightness shift

**Loading States:** Skeleton screens for tables, spinner for buttons, shimmer for cards

**Notifications:** Toast messages (top-right) for confirmations, errors, or updates

---

## Mobile Responsiveness

- Stack sidebar navigation into hamburger menu
- Convert tables to card lists on mobile
- Single column layouts for forms
- Bottom navigation bar for primary actions
- Swipeable cards for order details

---

## No Images Required

This is a data-driven application - no hero images or decorative photography needed. Use icons from **Heroicons** (outline style) for navigation, actions, and status indicators.