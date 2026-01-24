# Pepperoni Rollers API Reference

Base URL: `https://your-app.replit.app` (or `http://localhost:5000` for development)

---

## Webhooks

The application sends outbound webhook notifications for key events. Configure webhooks in the Settings page or directly in `server/config/app-config.yaml`.

### Configuration

Webhooks are configured in the `webhooks` section of `app-config.yaml`:

```yaml
webhooks:
  enabled: true
  endpoints:
    newCustomer: "https://your-endpoint.com/new-customer"
    newCampaign: "https://your-endpoint.com/new-campaign"
    deliveryDateChange: "https://your-endpoint.com/delivery-changed"
```

### Event: newCustomer

**Triggered when:** A new lead/organization is created via `POST /api/leads`

**HTTP Method:** POST

**Payload:**
```json
{
  "event": "newCustomer",
  "timestamp": "2026-01-16T14:30:00.000Z",
  "data": {
    "organizationId": "org-abc123",
    "organizationName": "Lincoln Elementary PTA",
    "contactId": "contact-def456",
    "contactName": "Sarah Johnson",
    "contactEmail": "sarah@lincoln-elem.edu",
    "leadSource": "Web Form",
    "createdAt": "2026-01-16T14:30:00.000Z"
  }
}
```

### Event: newCampaign

**Triggered when:** A new campaign is created via `POST /api/campaigns`

**HTTP Method:** POST

**Payload:**
```json
{
  "event": "newCampaign",
  "timestamp": "2026-01-16T14:30:00.000Z",
  "data": {
    "campaignId": "camp-789xyz",
    "campaignName": "Spring Fundraiser 2026",
    "organizationId": "org-abc123",
    "startDate": "2026-02-01T00:00:00.000Z",
    "endDate": "2026-02-28T00:00:00.000Z",
    "expectedDeliveryDate": "2026-03-05T00:00:00.000Z",
    "createdAt": "2026-01-16T14:30:00.000Z"
  }
}
```

### Event: deliveryDateChange

**Triggered when:** A delivery is rescheduled via `PUT /api/schedule/delivery/:id/reschedule`

**HTTP Method:** POST

**Payload:**
```json
{
  "event": "deliveryDateChange",
  "timestamp": "2026-01-16T14:30:00.000Z",
  "data": {
    "deliveryId": "del-111222",
    "orderId": "ord-333444",
    "previousDate": "2026-03-05T00:00:00.000Z",
    "newDate": "2026-03-07T00:00:00.000Z",
    "scheduledTimeWindow": "Morning (8am-12pm)",
    "updatedAt": "2026-01-16T14:30:00.000Z"
  }
}
```

### Webhook Behavior

- **Asynchronous:** Webhooks fire asynchronously (fire-and-forget) and do not block the API response
- **Timeout:** 10-second timeout per webhook request
- **Retries:** No automatic retries on failure (errors are logged server-side)
- **Headers:** Requests include `Content-Type: application/json`

### Error Handling

If a webhook fails, the error is logged to the server console but does not affect the API operation. Example log:

```
[webhook] Error sending webhook to https://...: ECONNREFUSED
```

---

## Authentication

All endpoints except public ones require session-based authentication. Login first to obtain a session cookie.

### POST /api/auth/login
Authenticate a user and create a session.

**Request:**
```json
{
  "username": "admin",
  "password": "admin123"
}
```

**Response (200):**
```json
{
  "id": "usr-abc123",
  "username": "admin",
  "email": "admin@pepperonirollers.com",
  "role": "admin",
  "firstName": "Admin",
  "lastName": "User",
  "isActive": true,
  "lastLoginAt": "2026-01-15T14:30:00.000Z"
}
```

### POST /api/auth/logout
End the current session.

**Response (200):**
```json
{
  "success": true
}
```

### GET /api/auth/me
Get the currently authenticated user.

**Response (200):**
```json
{
  "id": "usr-abc123",
  "username": "admin",
  "role": "admin",
  "firstName": "Admin",
  "lastName": "User"
}
```

---

## Pipeline Dashboard

### GET /api/pipeline/metrics
Get counts of leads and campaigns by status.

**Response (200):**
```json
{
  "leads": {
    "new": 2,
    "contacted": 1,
    "qualified": 1,
    "converted": 3,
    "lost": 0
  },
  "campaigns": {
    "pending": 1,
    "active": 1,
    "collecting": 1,
    "submitted": 1,
    "production": 1,
    "scheduled": 1,
    "delivered": 1,
    "completed": 1
  }
}
```

### GET /api/pipeline/leads
Get all leads formatted for pipeline display.

**Response (200):**
```json
[
  {
    "id": "contact-123",
    "firstName": "Sarah",
    "lastName": "Johnson",
    "email": "sarah@lincoln-elem.edu",
    "phone": "(304) 555-2101",
    "role": "Parent/Volunteer",
    "organizationId": "org-456",
    "organizationName": "Lincoln Elementary PTA",
    "organizationCity": "Morgantown",
    "organizationState": "WV",
    "leadStatus": "qualified",
    "leadSource": "Referral",
    "isActive": true,
    "createdAt": "2026-01-10T09:00:00.000Z"
  }
]
```

### GET /api/pipeline/campaigns
Get all campaigns formatted for pipeline display.

**Response (200):**
```json
[
  {
    "id": "camp-789",
    "name": "Spring Fundraiser 2026",
    "organizationName": "Lincoln Elementary PTA",
    "organizationCity": "Morgantown",
    "organizationState": "WV",
    "contactName": "Sarah Johnson",
    "contactEmail": "sarah@lincoln-elem.edu",
    "contactPhone": "(304) 555-2101",
    "status": "active",
    "goalAmount": "3000.00",
    "orderTotal": "1325.00",
    "participantCount": 45,
    "startDate": "2026-01-15",
    "endDate": "2026-01-31",
    "expectedDeliveryDate": "2026-02-10"
  }
]
```

---

## Organizations

### GET /api/organizations
List all organizations.

**Response (200):**
```json
[
  {
    "id": "org-001",
    "name": "Lincoln Elementary PTA",
    "type": "School",
    "address": "100 Lincoln Ave",
    "city": "Morgantown",
    "state": "WV",
    "zipCode": "26505",
    "phone": "(304) 555-0101",
    "email": "pta@lincoln-elem.edu"
  }
]
```

### PUT /api/organizations/:id
Update an organization.

**Request:**
```json
{
  "name": "Lincoln Elementary PTA",
  "phone": "(304) 555-9999",
  "notes": "Primary contact prefers email"
}
```

---

## Contacts

### GET /api/contacts/active
Get all active (non-archived) contacts.

**Response (200):**
```json
[
  {
    "id": "contact-001",
    "organizationId": "org-001",
    "firstName": "Sarah",
    "lastName": "Johnson",
    "email": "sarah.johnson@lincoln-elem.edu",
    "phone": "(304) 555-2101",
    "role": "Parent/Volunteer",
    "isPrimary": true,
    "isActive": true,
    "leadStatus": "converted",
    "leadSource": "Referral",
    "notes": "Annual spring fundraiser coordinator"
  }
]
```

### PUT /api/contacts/:id/archive
Archive a contact (set isActive to false).

**Response (200):**
```json
{
  "id": "contact-001",
  "isActive": false
}
```

---

## Campaigns

### POST /api/campaigns
Create a new campaign.

**Request:**
```json
{
  "organizationId": "org-001",
  "contactId": "contact-001",
  "name": "Fall Fundraiser 2026",
  "goalAmount": "3500.00",
  "status": "pending",
  "startDate": "2026-09-01",
  "endDate": "2026-09-15",
  "cutoffDate": "2026-09-12",
  "expectedDeliveryDate": "2026-09-22",
  "participantCount": 50,
  "notes": "Annual fall fundraising event"
}
```

**Response (201):**
```json
{
  "id": "camp-new-001",
  "organizationId": "org-001",
  "contactId": "contact-001",
  "name": "Fall Fundraiser 2026",
  "goalAmount": "3500.00",
  "status": "pending",
  "startDate": "2026-09-01T00:00:00.000Z",
  "endDate": "2026-09-15T00:00:00.000Z",
  "cutoffDate": "2026-09-12T00:00:00.000Z",
  "expectedDeliveryDate": "2026-09-22T00:00:00.000Z",
  "participantCount": 50,
  "createdAt": "2026-01-15T10:30:00.000Z"
}
```

### GET /api/campaigns/:id/details
Get campaign with organization and contact details.

**Response (200):**
```json
{
  "id": "camp-789",
  "name": "Spring Fundraiser 2026",
  "organizationId": "org-001",
  "organizationName": "Lincoln Elementary PTA",
  "organizationCity": "Morgantown",
  "organizationState": "WV",
  "contactId": "contact-001",
  "contactName": "Sarah Johnson",
  "contactFirstName": "Sarah",
  "contactLastName": "Johnson",
  "contactEmail": "sarah.johnson@lincoln-elem.edu",
  "contactPhone": "(304) 555-2101",
  "status": "active",
  "goalAmount": "3000.00",
  "startDate": "2026-01-15",
  "endDate": "2026-01-31"
}
```

---

## Orders

### POST /api/orders
Create a new order (public endpoint for order collection form).

**Request:**
```json
{
  "campaignId": "camp-789",
  "organizationName": "Lincoln Elementary PTA",
  "contactName": "Sarah Johnson",
  "contactEmail": "sarah.johnson@lincoln-elem.edu",
  "contactPhone": "(304) 555-2101",
  "deliveryState": "WV",
  "taxOptIn": false,
  "tripFee": 25.00,
  "mileageFee": 15.00,
  "notes": "Deliver to gym entrance",
  "items": [
    {
      "productId": "prod-1",
      "productName": "Classic Pepperoni Roll",
      "quantity": 100,
      "unitPrice": 3.50
    },
    {
      "productId": "prod-4",
      "productName": "Supreme Roll",
      "quantity": 50,
      "unitPrice": 4.50
    }
  ]
}
```

**Response (201):**
```json
{
  "success": true,
  "orderId": "ord-new-001",
  "orderNumber": "ORD-ABCD1234",
  "subtotal": "575.00",
  "taxRate": "0.0750",
  "tax": "43.13",
  "tripFee": "25.00",
  "mileageFee": "15.00",
  "total": "658.13",
  "amountRaised": "230.00"
}
```

### GET /api/orders/:id/details
Get order with all line items for editing.

**Response (200):**
```json
{
  "id": "ord-001",
  "orderNumber": "ORD-2026-002",
  "campaignId": "camp-789",
  "status": "submitted",
  "subtotal": "1250.00",
  "taxRate": "0.0750",
  "tax": "93.75",
  "tripFee": "25.00",
  "mileageFee": "0.00",
  "total": "1368.75",
  "deliveryState": "WV",
  "taxOptIn": false,
  "submittedAt": "2026-01-20T14:00:00.000Z",
  "notes": "Contact: Sarah Johnson, Org: Lincoln Elementary PTA",
  "lineItems": [
    {
      "id": "li-001",
      "orderId": "ord-001",
      "productId": "prod-1",
      "productName": "Classic Pepperoni Roll",
      "quantity": 200,
      "unitPrice": "3.50",
      "lineTotal": "700.00"
    },
    {
      "id": "li-002",
      "orderId": "ord-001",
      "productId": "prod-2",
      "productName": "Cheese Lovers Roll",
      "quantity": 100,
      "unitPrice": "3.50",
      "lineTotal": "350.00"
    }
  ]
}
```

---

## Schedule (Calendar/Kanban)

### GET /api/schedule
Get all orders and deliveries for schedule views.

**Response (200):**
```json
{
  "orders": [
    {
      "id": "ord-001",
      "orderNumber": "ORD-2026-002",
      "status": "submitted",
      "total": "1368.75",
      "campaignId": "camp-789",
      "campaignName": "Spring Fundraiser 2026",
      "organizationName": "Lincoln Elementary PTA",
      "expectedDeliveryDate": "2026-02-10"
    }
  ],
  "deliveries": [
    {
      "id": "del-001",
      "orderId": "ord-003",
      "status": "scheduled",
      "scheduledDate": "2026-01-25",
      "scheduledTimeWindow": "9:00 AM - 12:00 PM",
      "deliveryAddress": "100 Lincoln Ave",
      "deliveryCity": "Morgantown",
      "deliveryState": "WV",
      "driverName": "John Driver",
      "orderNumber": "ORD-2026-003",
      "organizationName": "Mountaineer Little League"
    }
  ]
}
```

### PUT /api/schedule/deliveries/:id/reschedule
Reschedule a delivery (drag-and-drop from calendar).

**Request:**
```json
{
  "scheduledDate": "2026-01-27",
  "scheduledTimeWindow": "9:00 AM - 12:00 PM"
}
```

**Response (200):**
```json
{
  "id": "del-001",
  "scheduledDate": "2026-01-27",
  "scheduledTimeWindow": "9:00 AM - 12:00 PM",
  "status": "scheduled"
}
```

---

## Products

### GET /api/products
List all active products (public endpoint).

**Response (200):**
```json
[
  {
    "id": "prod-1",
    "name": "Classic Pepperoni Roll",
    "description": "Our signature recipe - a perfect blend of pepperoni and cheese",
    "sku": "PPR-001",
    "unitPrice": "3.50",
    "fundraiserPrice": "3.50",
    "isActive": true
  },
  {
    "id": "prod-4",
    "name": "Supreme Roll",
    "description": "Loaded with pepperoni, sausage, and extra cheese",
    "sku": "PPR-004",
    "unitPrice": "4.50",
    "fundraiserPrice": "4.50",
    "isActive": true
  },
  {
    "id": "prod-5",
    "name": "Party Pack (12 rolls)",
    "description": "Perfect for gatherings - 12 classic rolls",
    "sku": "PPR-PP12",
    "unitPrice": "36.00",
    "fundraiserPrice": "36.00",
    "isActive": true
  }
]
```

---

## Lead Inquiry Form

### POST /api/leads
Submit a new lead inquiry (public endpoint).

**Request:**
```json
{
  "organizationName": "Westside Youth Sports",
  "organizationType": "Sports Team",
  "city": "Charleston",
  "state": "WV",
  "zipCode": "25301",
  "firstName": "Mike",
  "lastName": "Thompson",
  "email": "mike.thompson@westsideyouth.org",
  "phone": "(304) 555-8888",
  "role": "Coach",
  "fundraiserGoal": "2000",
  "participantCount": "25",
  "preferredStartDate": "2026-03-01",
  "additionalNotes": "Looking to fund new uniforms for spring season",
  "leadSource": "Google Search"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Thank you for your inquiry! We will contact you within 1-2 business days.",
  "organizationId": "org-new-001",
  "contactId": "contact-new-001"
}
```

---

## Feedback

### POST /api/feedback
Submit customer feedback (public endpoint).

**Request:**
```json
{
  "campaignId": "camp-completed-001",
  "contactId": "contact-001",
  "overallRating": 5,
  "productQuality": 5,
  "deliveryExperience": 4,
  "wouldRecommend": true,
  "comments": "The pepperoni rolls were delicious and our fundraiser was a huge success! We raised over $3,000.",
  "issues": null
}
```

**Response (201):**
```json
{
  "id": "fb-001",
  "campaignId": "camp-completed-001",
  "contactId": "contact-001",
  "overallRating": 5,
  "productQuality": 5,
  "deliveryExperience": 4,
  "wouldRecommend": true,
  "comments": "The pepperoni rolls were delicious...",
  "createdAt": "2026-01-15T16:00:00.000Z"
}
```

---

## Communication Templates

### GET /api/templates
List all communication templates.

**Response (200):**
```json
[
  {
    "id": "tmpl-001",
    "name": "Lead Welcome Email",
    "type": "email",
    "subject": "Welcome to Pepperoni Rollers Fundraising!",
    "content": "Dear {{firstName}},\n\nThank you for your interest...",
    "description": "Initial welcome email sent to new leads",
    "variables": "{{firstName}}, {{lastName}}, {{organizationName}}",
    "category": "lead_nurture",
    "isActive": true
  },
  {
    "id": "tmpl-002",
    "name": "Order Reminder SMS",
    "type": "sms",
    "subject": null,
    "content": "Hi {{firstName}}! Reminder: Your {{campaignName}} order deadline is {{cutoffDate}}.",
    "variables": "{{firstName}}, {{campaignName}}, {{cutoffDate}}",
    "category": "campaign_reminder",
    "isActive": true
  }
]
```

### POST /api/templates
Create a new template.

**Request:**
```json
{
  "name": "Payment Reminder Email",
  "type": "email",
  "subject": "Payment Reminder - {{orderNumber}}",
  "content": "Dear {{firstName}},\n\nThis is a friendly reminder that payment of ${{orderTotal}} is due for order {{orderNumber}}.\n\nPlease submit payment by {{dueDate}}.\n\nThank you,\nPepperoni Rollers Team",
  "description": "Reminder for unpaid orders",
  "variables": "{{firstName}}, {{orderNumber}}, {{orderTotal}}, {{dueDate}}",
  "category": "order_confirmation",
  "isActive": true
}
```

---

## Lead Time Templates

### GET /api/lead-time-templates
List all lead time templates with milestones.

**Response (200):**
```json
[
  {
    "id": "ltt-001",
    "name": "Standard 4-Week Campaign",
    "description": "Default template for most fundraisers",
    "isDefault": true,
    "isActive": true,
    "milestones": [
      {
        "id": "ms-001",
        "templateId": "ltt-001",
        "milestoneType": "campaign_start",
        "label": "Campaign Start",
        "offsetDays": -28,
        "useBusinessDays": false,
        "color": "#22c55e"
      },
      {
        "id": "ms-002",
        "templateId": "ltt-001",
        "milestoneType": "order_deadline",
        "label": "Order Deadline",
        "offsetDays": -14,
        "useBusinessDays": false,
        "color": "#f59e0b"
      },
      {
        "id": "ms-003",
        "templateId": "ltt-001",
        "milestoneType": "production_start",
        "label": "Production Start",
        "offsetDays": -7,
        "useBusinessDays": true,
        "color": "#3b82f6"
      },
      {
        "id": "ms-004",
        "templateId": "ltt-001",
        "milestoneType": "delivery_date",
        "label": "Delivery",
        "offsetDays": 0,
        "useBusinessDays": false,
        "color": "#ef4444"
      }
    ]
  }
]
```

### POST /api/lead-time-templates
Create a new lead time template with milestones.

**Request:**
```json
{
  "name": "Express 2-Week Campaign",
  "description": "Shortened timeline for urgent fundraisers",
  "isDefault": false,
  "isActive": true,
  "milestones": [
    {
      "milestoneType": "campaign_start",
      "label": "Campaign Start",
      "offsetDays": -14,
      "useBusinessDays": false,
      "color": "#22c55e"
    },
    {
      "milestoneType": "order_deadline",
      "label": "Order Deadline",
      "offsetDays": -7,
      "useBusinessDays": false,
      "color": "#f59e0b"
    },
    {
      "milestoneType": "delivery_date",
      "label": "Delivery",
      "offsetDays": 0,
      "useBusinessDays": false,
      "color": "#ef4444"
    }
  ]
}
```

---

## Configuration (Admin Only)

### GET /api/config
Get the full application configuration.

**Response (200):**
```json
{
  "branding": {
    "companyName": "Pepperoni Rollers",
    "tagline": "Fundraising Made Delicious",
    "supportEmail": "support@pepperonirollers.com",
    "supportPhone": "(304) 555-ROLL"
  },
  "businessRules": {
    "profitMarginPercent": 40,
    "minimumOrderAmount": 50,
    "maximumOrderAmount": 10000,
    "defaultDeliveryLeadDays": 14,
    "orderDeadlineLeadDays": 7,
    "paymentTermsDays": 30
  },
  "taxes": {
    "rules": [
      { "stateCode": "WV", "stateName": "West Virginia", "rate": 0.075, "isRequired": true },
      { "stateCode": "OH", "stateName": "Ohio", "rate": 0.065, "isRequired": false },
      { "stateCode": "PA", "stateName": "Pennsylvania", "rate": 0.06, "isRequired": false }
    ]
  },
  "products": [
    { "id": "prod-1", "name": "Classic Pepperoni Roll", "price": 3.50, "cost": 1.50 }
  ],
  "deliveryFees": {
    "defaultTripFee": 25,
    "mileageRatePerMile": 0.58,
    "freeDeliveryThreshold": 500
  }
}
```

### PUT /api/config/:section
Update a specific configuration section.

**Request (PUT /api/config/taxes):**
```json
{
  "rules": [
    { "stateCode": "WV", "stateName": "West Virginia", "rate": 0.075, "isRequired": true },
    { "stateCode": "OH", "stateName": "Ohio", "rate": 0.0725, "isRequired": false },
    { "stateCode": "PA", "stateName": "Pennsylvania", "rate": 0.06, "isRequired": false },
    { "stateCode": "MD", "stateName": "Maryland", "rate": 0.06, "isRequired": false }
  ]
}
```

---

## Users (Admin Only)

### POST /api/users
Create a new user.

**Request:**
```json
{
  "username": "newdriver",
  "email": "newdriver@pepperonirollers.com",
  "password": "securepass123",
  "role": "driver",
  "firstName": "New",
  "lastName": "Driver",
  "phone": "(304) 555-7777",
  "isActive": true
}
```

**Response (201):**
```json
{
  "id": "usr-new-001",
  "username": "newdriver",
  "email": "newdriver@pepperonirollers.com",
  "role": "driver",
  "firstName": "New",
  "lastName": "Driver",
  "phone": "(304) 555-7777",
  "isActive": true,
  "createdAt": "2026-01-15T17:00:00.000Z"
}
```

---

## Admin Utilities

### POST /api/admin/seed
Seed the database with demo data (clears existing data first).

**Response (200):**
```json
{
  "success": true,
  "message": "Database seeded with demo data",
  "counts": {
    "users": 4,
    "organizations": 7,
    "contacts": 10,
    "campaigns": 8,
    "orders": 5,
    "products": 5,
    "templates": 7
  }
}
```

---

## Error Responses

All endpoints return consistent error formats:

**400 Bad Request (Validation Error):**
```json
{
  "error": "Validation failed",
  "details": {
    "fieldErrors": {
      "email": ["Valid email is required"],
      "organizationName": ["Organization name is required"]
    }
  }
}
```

**401 Unauthorized:**
```json
{
  "error": "Not authenticated"
}
```

**403 Forbidden:**
```json
{
  "error": "Admin access required"
}
```

**404 Not Found:**
```json
{
  "error": "Campaign not found"
}
```

**500 Internal Server Error:**
```json
{
  "error": "Failed to create order",
  "message": "Database connection failed"
}
```

---

## Test Credentials

| Username | Password | Role | Access |
|----------|----------|------|--------|
| admin | admin123 | admin | Full access |
| ops | ops123 | ops | Pipeline, Templates, Forms, Schedule |
| driver | driver123 | driver | Delivery Form, Feedback Form |
| customer | customer123 | customer | Lead Inquiry Form |

---

## Tax Calculation Rules

| State | Rate | Required | Notes |
|-------|------|----------|-------|
| WV | 7.5% | Yes | Always applied |
| OH | 6.5% | No | Optional (taxOptIn) |
| PA | 6.0% | No | Optional (taxOptIn) |
| Other | 0% | - | No tax applied |

---

## Profit Calculation

Fundraising profit is calculated as:
- **Profit Margin**: 40% (configurable in Settings)
- **Amount Raised** = Subtotal × Profit Margin

Example: $500 subtotal × 40% = $200 raised for the organization
