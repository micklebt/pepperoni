# Airtable Base Schema for Pepperoni Rollers

This document describes the equivalent Airtable base structure that mirrors the MySQL/PostgreSQL database schema. Use this as a reference when setting up your Airtable base.

## Base Name: Pepperoni Rollers CRM

---

## Table 1: Organizations

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Name | Single line text | Primary field |
| Type | Single select | School, Church, Sports Team, Nonprofit, Community Group, Other |
| Address | Long text | |
| City | Single line text | |
| State | Single select | List of US states |
| Zip Code | Single line text | |
| Phone | Phone number | |
| Email | Email | |
| Website | URL | |
| Notes | Long text | |
| Contacts | Linked record | → Contacts table |
| Campaigns | Linked record | → Campaigns table |
| Created | Created time | |

---

## Table 2: Contacts

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Full Name | Formula | CONCATENATE({First Name}, " ", {Last Name}) - Primary field |
| First Name | Single line text | |
| Last Name | Single line text | |
| Email | Email | |
| Phone | Phone number | |
| Role | Single select | Coordinator, Teacher, Coach, Parent, Director, Other |
| Organization | Linked record | → Organizations table |
| Is Primary Contact | Checkbox | |
| Lead Status | Single select | New, Contacted, Qualified, Converted, Lost |
| Lead Source | Single select | Web Form, Phone, Email, Referral, Event, Other |
| Notes | Long text | |
| Campaigns | Linked record | → Campaigns table |
| Created | Created time | |

---

## Table 3: Products

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Product Name | Single line text | Primary field |
| Description | Long text | |
| SKU | Single line text | |
| Unit Price | Currency | Cost to produce |
| Fundraiser Price | Currency | Price sold during fundraiser |
| Profit Margin | Formula | {Fundraiser Price} - {Unit Price} |
| Is Active | Checkbox | |
| Created | Created time | |

---

## Table 4: Campaigns (Fundraisers)

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Campaign Name | Single line text | Primary field |
| Organization | Linked record | → Organizations table |
| Primary Contact | Linked record | → Contacts table |
| Goal Amount | Currency | |
| Status | Single select | Pending, Active, Collecting Orders, Submitted, In Production, Scheduled for Delivery, Delivered, Completed |
| Start Date | Date | |
| End Date | Date | |
| Cutoff Date | Date | Order submission deadline |
| Expected Delivery | Date | |
| Participant Count | Number | |
| Assigned To | Collaborator | Staff member |
| Orders | Linked record | → Orders table |
| Total Raised | Rollup | SUM of Orders {Total} |
| Notes | Long text | |
| Created | Created time | |

---

## Table 5: Orders

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Order Number | Autonumber | Primary field, prefix "ORD-" |
| Campaign | Linked record | → Campaigns table |
| Status | Single select | Draft, Submitted, Invoiced, Paid, In Production, Ready, Delivered |
| Subtotal | Currency | |
| Tax | Currency | |
| Total | Currency | |
| Submitted Date | Date | |
| Line Items | Linked record | → Order Line Items table |
| Payments | Linked record | → Payments table |
| Delivery | Linked record | → Deliveries table |
| Notes | Long text | |
| Created | Created time | |

---

## Table 6: Order Line Items

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Item ID | Autonumber | Primary field |
| Order | Linked record | → Orders table |
| Product | Linked record | → Products table |
| Quantity | Number | |
| Unit Price | Currency | Rollup from Product at time of order |
| Line Total | Formula | {Quantity} * {Unit Price} |
| Participant Name | Single line text | Who sold this item |
| Notes | Long text | |
| Created | Created time | |

---

## Table 7: Payments

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Payment ID | Autonumber | Primary field, prefix "PAY-" |
| Order | Linked record | → Orders table |
| Amount | Currency | |
| Status | Single select | Pending, Invoiced, Partial, Paid, Refunded |
| Method | Single select | Check, Card, Cash, Bank Transfer |
| Reference Number | Single line text | Check number, transaction ID |
| Paid Date | Date | |
| Notes | Long text | |
| Created | Created time | |

---

## Table 8: Deliveries

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Delivery ID | Autonumber | Primary field, prefix "DEL-" |
| Order | Linked record | → Orders table |
| Status | Single select | Scheduled, In Transit, Delivered, Confirmed, Issue Reported |
| Scheduled Date | Date | |
| Time Window | Single line text | e.g., "2:00 PM - 4:00 PM" |
| Delivery Address | Long text | |
| City | Single line text | |
| State | Single select | |
| Zip | Single line text | |
| Driver Name | Single line text | |
| Driver Phone | Phone number | |
| Actual Delivery Time | Date | With time |
| Signed By | Single line text | |
| Notes | Long text | |
| Created | Created time | |

---

## Table 9: Feedback

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Feedback ID | Autonumber | Primary field |
| Campaign | Linked record | → Campaigns table |
| Contact | Linked record | → Contacts table |
| Overall Rating | Rating | 1-5 stars |
| Product Quality | Rating | 1-5 stars |
| Delivery Experience | Rating | 1-5 stars |
| Overall Satisfaction | Rating | 1-5 stars |
| Would Recommend | Checkbox | |
| Comments | Long text | |
| Issues Reported | Long text | |
| Follow-up Required | Checkbox | |
| Created | Created time | |

---

## Table 10: Communication Log

| Field Name | Field Type | Options/Notes |
|------------|------------|---------------|
| Log ID | Autonumber | Primary field |
| Contact | Linked record | → Contacts table |
| Campaign | Linked record | → Campaigns table |
| Type | Single select | Email, Phone, SMS, In-Person |
| Direction | Single select | Inbound, Outbound |
| Subject | Single line text | |
| Content | Long text | |
| Sent By | Collaborator | |
| Created | Created time | |

---

## Views to Create

### Organizations Table
- **All Organizations** - Grid view, all records
- **By Type** - Grid view grouped by Type
- **Active Campaigns** - Grid view filtered where Campaigns is not empty

### Contacts Table
- **All Contacts** - Grid view
- **New Leads** - Grid view filtered by Lead Status = "New"
- **By Organization** - Grid view grouped by Organization

### Campaigns Table
- **All Campaigns** - Grid view
- **Active Campaigns** - Kanban by Status
- **Calendar View** - Calendar by Expected Delivery
- **By Status** - Grid view grouped by Status

### Orders Table
- **All Orders** - Grid view
- **Pending Orders** - Grid view filtered by Status in (Draft, Submitted)
- **Order Pipeline** - Kanban by Status

### Deliveries Table
- **Upcoming Deliveries** - Calendar by Scheduled Date
- **Today's Deliveries** - Grid view filtered by today's date
- **Delivery Status** - Kanban by Status

---

## Automation Suggestions (for Make.com)

1. **New Lead Notification**
   - Trigger: New record in Contacts with Lead Status = "New"
   - Action: Send email notification to sales team

2. **Campaign Status Updates**
   - Trigger: Status field changes in Campaigns
   - Action: Send status update email to Contact

3. **Order Submission Confirmation**
   - Trigger: Order Status changes to "Submitted"
   - Action: Send confirmation email, create Invoice record

4. **Delivery Reminder**
   - Trigger: 24 hours before Scheduled Date in Deliveries
   - Action: Send SMS/email reminder to Contact

5. **Feedback Request**
   - Trigger: Delivery Status changes to "Confirmed"
   - Action: Wait 2 days, send feedback request email

---

## Notes

- All linked record fields should be set up with appropriate permissions
- Consider enabling "Allow linking to multiple records" where appropriate
- Use Airtable Sync for connecting with Make.com automations
- The schema supports both simple form submissions and full CRM capabilities
