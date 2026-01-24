# Pepperoni Rollers Database Schema

This document provides an overview of the data structure used in the Pepperoni Rollers Fundraising Management System.

---

## Entity Relationship Overview

```
                                    ┌─────────────────┐
                                    │   Salespeople   │
                                    └────────┬────────┘
                                             │ assigns
                    ┌────────────────────────┼────────────────────────┐
                    │                        │                        │
                    ▼                        ▼                        ▼
            ┌───────────────┐        ┌───────────────┐        ┌───────────────┐
            │  Contacts     │◄──────►│ Organizations │◄───────│   Campaigns   │
            │   (Leads)     │        │   (Groups)    │        │               │
            └───────┬───────┘        └───────────────┘        └───────┬───────┘
                    │                                                  │
                    │                                                  │
                    │              ┌───────────────┐                   │
                    └──────────────►│    Orders     │◄─────────────────┘
                                   └───────┬───────┘
                                           │
                    ┌──────────────────────┼──────────────────────┐
                    │                      │                      │
                    ▼                      ▼                      ▼
            ┌───────────────┐      ┌───────────────┐      ┌───────────────┐
            │  Line Items   │      │   Payments    │      │  Deliveries   │
            └───────────────┘      └───────────────┘      └───────────────┘
```

---

## Core Business Entities

### Organizations
Groups or institutions running fundraisers (schools, churches, sports teams, etc.)

| Field | Description |
|-------|-------------|
| name | Organization name |
| type | Category (school, church, sports team, etc.) |
| address, city, state, zipCode | Physical location |
| phone, email, website | Contact information |
| isActive | Whether the organization is currently active |

### Contacts (Leads)
Primary contact people at organizations who coordinate fundraisers.

| Field | Description |
|-------|-------------|
| firstName, lastName | Contact's name |
| email, phone | Contact information |
| organizationId | Link to their organization |
| salespersonId | Assigned salesperson |
| role | Position (coordinator, teacher, coach, etc.) |
| leadStatus | Pipeline stage: new → contacted → qualified → converted → lost |
| leadSource | How they found us (web form, referral, phone, etc.) |
| isPrimary | Whether this is the main contact for the org |

### Salespeople
Sales team members who manage relationships with organizations.

| Field | Description |
|-------|-------------|
| firstName, lastName | Salesperson's name |
| email, phone | Contact information |
| territory | Geographic area (e.g., "North Ohio", "West Virginia") |
| commissionRate | Percentage commission on sales |

---

## Campaign & Order Flow

### Campaigns
Fundraising events with defined timeframes and goals.

| Field | Description |
|-------|-------------|
| name | Campaign name |
| shortCode | Unique code for public order links (e.g., /o/ABC123) |
| organizationId | Organization running the campaign |
| contactId | Primary contact for this campaign |
| salespersonId | Assigned salesperson |
| status | Stage: pending → active → collecting → submitted → production → scheduled → delivered → completed |
| goalAmount | Fundraising target |
| startDate, endDate | Campaign duration |
| cutoffDate | Last day to accept orders |
| expectedDeliveryDate | When orders will be delivered |
| participantCount | Number of people selling |
| flagged, flagReason | For campaigns needing attention |

### Orders
Aggregate orders from a campaign (one order per campaign typically).

| Field | Description |
|-------|-------------|
| campaignId | Associated campaign |
| orderNumber | Unique order identifier |
| status | draft → submitted → invoiced → paid → in_production → ready → delivered |
| subtotal | Pre-tax/fee total |
| tripFee, mileageFee | Optional delivery fees |
| taxRate, tax | Applied tax |
| total | Final amount |
| deliveryState | State for tax calculation |

### Order Line Items
Individual products within an order.

| Field | Description |
|-------|-------------|
| orderId | Parent order |
| productId | Product being ordered |
| productName | Name at time of order |
| quantity | Number ordered |
| unitPrice | Price per unit |
| lineTotal | quantity × unitPrice |
| participantName | Who sold this item |

### Order Groups & Group Line Items
For group-based order collection (e.g., by classroom).

| Order Groups | Description |
|--------------|-------------|
| campaignId | Associated campaign |
| groupName | Group identifier (e.g., "Grade 1, Room 1A") |
| sortOrder | Display order |

| Group Line Items | Description |
|------------------|-------------|
| orderGroupId | Parent group |
| productId | Product |
| quantity | Number ordered by this group |

---

## Products

### Products
Items available for sale.

| Field | Description |
|-------|-------------|
| name | Product name |
| description | Product details |
| sku | Stock keeping unit |
| unitPrice | Regular retail price |
| fundraiserPrice | Wholesale/fundraiser price |

---

## Delivery & Payments

### Deliveries
Scheduling and tracking of order deliveries.

| Field | Description |
|-------|-------------|
| orderId | Associated order |
| status | scheduled → in_transit → delivered → confirmed → issue_reported |
| deliveryType | "delivery" or "pickup" |
| scheduledDate | Planned delivery date |
| scheduledTimeWindow | Time range (e.g., "2:00 PM - 4:00 PM") |
| deliveryAddress, deliveryCity, deliveryState, deliveryZip | Location |
| driverName, driverPhone | Assigned driver |
| actualDeliveryTime | When delivered |
| signedBy | Person who received delivery |

### Payments
Payment tracking for orders.

| Field | Description |
|-------|-------------|
| orderId | Associated order |
| amount | Payment amount |
| status | pending → invoiced → partial → paid → refunded |
| method | check, card, cash |
| referenceNumber | Check number or transaction ID |
| paidAt | When payment was received |

---

## Communications

### Communication Templates
Reusable email and SMS templates.

| Field | Description |
|-------|-------------|
| name | Template name |
| type | "email" or "sms" |
| subject | Email subject line |
| content | Message body (supports merge variables) |
| variables | Available merge fields (e.g., {{firstName}}, {{organizationName}}) |
| category | lead_nurture, campaign_kickoff, order_confirmation, etc. |

### Communication Log
Record of all communications sent and received.

| Field | Description |
|-------|-------------|
| contactId, campaignId, organizationId | Related entities |
| type | email, phone, sms, letter, note |
| direction | inbound or outbound |
| subject, content | Message details |
| templateUsed | Which template was used |
| senderInitials | Staff member who sent it |

---

## Intake & Workflow

### Form Submissions (Intake Queue)
Customer intake forms with approval workflow.

| Field | Description |
|-------|-------------|
| token | Unique public link token |
| organizationName | Submitted organization name |
| primaryContactFirstName/LastName/Phone/Email | Main contact info |
| secondaryContact... | Backup contact info |
| participantCount | Expected sellers |
| fundraisingGoal | Target amount |
| city, state, zipCode | Location |
| deliveryAddress | Where to deliver |
| preferredStartDate | Requested start date |
| status | pending → approved / rejected / needs_review |
| createdOrganizationId, createdContactId, createdCampaignId | Created entities after approval |

### Intake Submission Notes
Staff notes and comments on intake submissions.

| Field | Description |
|-------|-------------|
| submissionId | Associated submission |
| authorId | Staff member who wrote note |
| content | Note text |
| noteType | comment, concern, edit_note, status_change |

---

## Scheduling & Templates

### Lead Time Templates
Configurable milestone schedules for campaigns.

| Field | Description |
|-------|-------------|
| name | Template name |
| description | What this template is for |
| isDefault | Whether to use by default |

### Lead Time Milestones
Individual milestone rules within a template.

| Field | Description |
|-------|-------------|
| templateId | Parent template |
| milestoneType | campaign_start, order_deadline, payment_due, delivery_date, etc. |
| customLabel | Custom name for "custom" type milestones |
| offsetDays | Days before (negative) or after (positive) delivery |
| useBusinessDays | Whether to count only business days |
| color | Display color for timeline charts |

---

## User Management

### Users
System users with role-based access.

| Field | Description |
|-------|-------------|
| username | Login name |
| email | Email address |
| password | Hashed password |
| role | admin, ops, driver, or customer |
| firstName, lastName | Display name |
| isActive | Account status |

**Roles:**
- **admin** - Full system access including settings
- **ops** - Operations staff with full workflow access
- **driver** - Delivery drivers with limited access
- **customer** - External customers (organization contacts)

---

## Feedback

### Feedback
Post-delivery customer feedback.

| Field | Description |
|-------|-------------|
| campaignId | Associated campaign |
| contactId | Who provided feedback |
| rating | Overall rating (1-5) |
| productQuality | Product rating (1-5) |
| deliveryExperience | Delivery rating (1-5) |
| overallSatisfaction | Satisfaction rating (1-5) |
| wouldRecommend | Would recommend to others |
| comments, issues | Written feedback |
| followUpRequired | Needs staff attention |

---

## Status Workflows

### Lead Status Flow
```
new → contacted → qualified → converted
                           ↘ lost
```

### Campaign Status Flow
```
pending → active → collecting → submitted → production → scheduled → delivered → completed
```

### Order Status Flow
```
draft → submitted → invoiced → paid → in_production → ready → delivered
     ↘ cancelled / archived
```

### Delivery Status Flow
```
scheduled → in_transit → delivered → confirmed
                      ↘ issue_reported
```
