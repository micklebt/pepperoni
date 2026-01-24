import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, pgEnum, date, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums for status tracking
export const leadStatusEnum = pgEnum('lead_status', ['new', 'contacted', 'qualified', 'converted', 'lost']);
export const campaignStatusEnum = pgEnum('campaign_status', ['pending', 'active', 'collecting', 'submitted', 'production', 'scheduled', 'delivered', 'completed']);
export const orderStatusEnum = pgEnum('order_status', ['draft', 'submitted', 'invoiced', 'paid', 'in_production', 'ready', 'delivered', 'cancelled', 'archived']);
export const deliveryStatusEnum = pgEnum('delivery_status', ['scheduled', 'in_transit', 'delivered', 'confirmed', 'issue_reported']);
export const deliveryTypeEnum = pgEnum('delivery_type', ['delivery', 'pickup']);
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'invoiced', 'partial', 'paid', 'refunded']);

// Role-based access control enums
export const userRoleEnum = pgEnum('user_role', ['admin', 'ops', 'driver', 'customer']);
export const templateTypeEnum = pgEnum('template_type', ['email', 'sms']);

// Lead time milestone types
export const milestoneTypeEnum = pgEnum('milestone_type', [
  'campaign_start',
  'order_deadline', 
  'payment_due',
  'final_order_due',
  'production_start',
  'production_complete',
  'delivery_scheduled',
  'delivery_date',
  'followup_due',
  'custom'
]);

// Users table (for internal staff and customers)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email"),
  password: text("password").notNull(),
  role: userRoleEnum("role").default('ops'),
  firstName: text("first_name"),
  lastName: text("last_name"),
  phone: text("phone"),
  isActive: boolean("is_active").default(true),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Salespeople table (for tracking who sells to organizations/campaigns)
export const salespeople = pgTable("salespeople", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  territory: text("territory"), // e.g., "North Ohio", "West Virginia"
  commissionRate: decimal("commission_rate", { precision: 5, scale: 4 }), // e.g., 0.10 for 10%
  isActive: boolean("is_active").default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Lead Time Templates table (for configuring milestone offsets from delivery date)
export const leadTimeTemplates = pgTable("lead_time_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  isDefault: boolean("is_default").default(false),
  isActive: boolean("is_active").default(true),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Lead Time Milestones table (individual rules within a template)
export const leadTimeMilestones = pgTable("lead_time_milestones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  templateId: varchar("template_id").references(() => leadTimeTemplates.id).notNull(),
  milestoneType: milestoneTypeEnum("milestone_type").notNull(),
  customLabel: text("custom_label"), // Used when milestoneType is 'custom'
  offsetDays: integer("offset_days").notNull().default(0), // Negative = before delivery, Positive = after
  useBusinessDays: boolean("use_business_days").default(false),
  color: text("color").default('#3b82f6'), // For waterfall chart display
  sortOrder: integer("sort_order").default(0),
  isRequired: boolean("is_required").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Communication Templates table
export const communicationTemplates = pgTable("communication_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: templateTypeEnum("type").default('email'),
  subject: text("subject"), // for email templates
  content: text("content").notNull(),
  description: text("description"),
  variables: text("variables"), // comma-separated list of merge fields like {{firstName}}, {{organizationName}}
  category: text("category"), // lead_nurture, campaign_kickoff, order_confirmation, delivery_notification, feedback_request
  isHtml: boolean("is_html").default(false), // true for HTML email templates, false for plain text
  isActive: boolean("is_active").default(true),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Organizations/Groups table
export const organizations = pgTable("organizations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type"), // school, church, sports team, etc.
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  notes: text("notes"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Contacts table (primary contacts for organizations)
export const contacts = pgTable("contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").references(() => organizations.id),
  salespersonId: varchar("salesperson_id").references(() => salespeople.id),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  role: text("role"), // coordinator, teacher, coach, etc.
  isPrimary: boolean("is_primary").default(true),
  isActive: boolean("is_active").default(true), // false = past/archived contact
  leadStatus: leadStatusEnum("lead_status").default('new'),
  leadSource: text("lead_source"), // web form, referral, phone, etc.
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Products table
export const products = pgTable("products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  sku: text("sku").unique(),
  unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
  fundraiserPrice: decimal("fundraiser_price", { precision: 10, scale: 2 }).notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Fundraising Campaigns table
export const campaigns = pgTable("campaigns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").references(() => organizations.id),
  contactId: varchar("contact_id").references(() => contacts.id),
  salespersonId: varchar("salesperson_id").references(() => salespeople.id),
  name: text("name").notNull(),
  shortCode: text("short_code").unique(), // Human-readable code for public order links (e.g., /o/ABC123)
  goalAmount: decimal("goal_amount", { precision: 10, scale: 2 }),
  status: campaignStatusEnum("status").default('pending'),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  cutoffDate: timestamp("cutoff_date"),
  expectedDeliveryDate: timestamp("expected_delivery_date"),
  participantCount: integer("participant_count"),
  notes: text("notes"),
  pocNotes: text("poc_notes"), // Comments from the organization POC (sponsor coordinator)
  opsNotes: text("ops_notes"), // Comments from operations/admin staff
  orderFormAttachments: text("order_form_attachments"), // JSON array: [{name, path, size, contentType}]
  flagged: boolean("flagged").default(false),
  flagReason: text("flag_reason"),
  isActive: boolean("is_active").default(true),
  assignedTo: varchar("assigned_to").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Campaign-specific milestone dates (allows per-campaign adjustments)
export const campaignMilestones = pgTable("campaign_milestones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").references(() => campaigns.id).notNull(),
  milestoneType: milestoneTypeEnum("milestone_type").notNull(),
  customLabel: text("custom_label"),
  scheduledDate: date("scheduled_date"),
  completedDate: date("completed_date"),
  isCompleted: boolean("is_completed").default(false),
  notes: text("notes"),
  color: text("color").default('#3b82f6'),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Orders table (aggregate orders from campaigns)
export const orders = pgTable("orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").references(() => campaigns.id),
  orderNumber: text("order_number").unique(),
  status: orderStatusEnum("status").default('draft'),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }),
  tripFee: decimal("trip_fee", { precision: 10, scale: 2 }), // Optional trip fee
  mileageFee: decimal("mileage_fee", { precision: 10, scale: 2 }), // Optional mileage fee
  taxRate: decimal("tax_rate", { precision: 5, scale: 4 }), // Tax rate applied (e.g., 0.075 for 7.5%)
  tax: decimal("tax", { precision: 10, scale: 2 }),
  total: decimal("total", { precision: 10, scale: 2 }),
  deliveryState: text("delivery_state"), // State for tax calculation (WV, OH, PA, etc.)
  taxOptIn: boolean("tax_opt_in").default(false), // For optional tax states like OH, PA
  submittedAt: timestamp("submitted_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Order Line Items
export const orderLineItems = pgTable("order_line_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").references(() => orders.id),
  productId: varchar("product_id").references(() => products.id),
  productName: text("product_name"), // store product name at time of order
  quantity: integer("quantity").notNull(),
  unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
  lineTotal: decimal("line_total", { precision: 10, scale: 2 }).notNull(),
  participantName: text("participant_name"), // who sold this item
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Order Groups (for group-based order collection forms)
// Each row represents a group like "Grade 1, Room 1A" or "Grade 2B"
export const orderGroups = pgTable("order_groups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").references(() => campaigns.id).notNull(),
  groupName: text("group_name").notNull(), // e.g., "Grade 1, Room 1A"
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Order Group Line Items (quantities per product per group)
export const orderGroupLineItems = pgTable("order_group_line_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderGroupId: varchar("order_group_id").references(() => orderGroups.id).notNull(),
  productId: varchar("product_id").references(() => products.id).notNull(),
  quantity: integer("quantity").notNull().default(0),
  unitPrice: decimal("unit_price", { precision: 10, scale: 2 }), // price at time of entry
  lineTotal: decimal("line_total", { precision: 10, scale: 2 }), // quantity * unitPrice
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Order Collection Save History (tracks incremental saves with metadata)
export const orderCollectionSaves = pgTable("order_collection_saves", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").references(() => campaigns.id).notNull(),
  savedByInitials: varchar("saved_by_initials", { length: 10 }).notNull(),
  totalRollers: integer("total_rollers").default(0),
  totalRevenue: decimal("total_revenue", { precision: 10, scale: 2 }),
  totalEarnings: decimal("total_earnings", { precision: 10, scale: 2 }),
  deliveryFee: decimal("delivery_fee", { precision: 10, scale: 2 }),
  transportationFee: decimal("transportation_fee", { precision: 10, scale: 2 }),
  otherDeductions: decimal("other_deductions", { precision: 10, scale: 2 }),
  isFinalSubmission: boolean("is_final_submission").default(false),
  isUnlock: boolean("is_unlock").default(false), // True if this save record is an unlock action
  actionComment: text("action_comment"), // Required comment for final submission or unlock
  snapshotData: jsonb("snapshot_data"), // JSON snapshot of groups at save time
  savedAt: timestamp("saved_at").defaultNow(),
});

// Payments table
export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").references(() => orders.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: paymentStatusEnum("status").default('pending'),
  method: text("method"), // check, card, cash
  referenceNumber: text("reference_number"),
  paidAt: timestamp("paid_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Deliveries table
export const deliveries = pgTable("deliveries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").references(() => orders.id),
  status: deliveryStatusEnum("status").default('scheduled'),
  deliveryType: deliveryTypeEnum("delivery_type").default('delivery'),
  scheduledDate: timestamp("scheduled_date"),
  scheduledTimeWindow: text("scheduled_time_window"), // e.g., "2:00 PM - 4:00 PM"
  deliveryAddress: text("delivery_address"),
  deliveryCity: text("delivery_city"),
  deliveryState: text("delivery_state"),
  deliveryZip: text("delivery_zip"),
  driverName: text("driver_name"),
  driverPhone: text("driver_phone"),
  actualDeliveryTime: timestamp("actual_delivery_time"),
  signedBy: text("signed_by"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Feedback table
export const feedback = pgTable("feedback", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").references(() => campaigns.id),
  contactId: varchar("contact_id").references(() => contacts.id),
  rating: integer("rating"), // 1-5 scale
  productQuality: integer("product_quality"), // 1-5
  deliveryExperience: integer("delivery_experience"), // 1-5
  overallSatisfaction: integer("overall_satisfaction"), // 1-5
  wouldRecommend: boolean("would_recommend"),
  comments: text("comments"),
  issues: text("issues"),
  followUpRequired: boolean("follow_up_required").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Communication Log
export const communicationLog = pgTable("communication_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contactId: varchar("contact_id").references(() => contacts.id),
  campaignId: varchar("campaign_id").references(() => campaigns.id),
  organizationId: varchar("organization_id").references(() => organizations.id),
  type: text("type"), // email, phone, sms, letter, note, artifact
  direction: text("direction"), // inbound, outbound, internal
  subject: text("subject"),
  content: text("content"), // Plain text body
  contentHtml: text("content_html"), // HTML body for emails
  templateUsed: text("template_used"), // which boilerplate template was used
  senderInitials: text("sender_initials"), // user initials who sent this
  sentBy: varchar("sent_by").references(() => users.id),
  // Provider fields (SMS/Email)
  provider: text("provider"), // twilio, sendgrid
  providerMessageId: text("provider_message_id"), // SendGrid message ID or Twilio SID
  // SMS-specific fields
  messageSid: text("message_sid"), // Twilio message SID for tracking (legacy, use providerMessageId)
  deliveryStatus: text("delivery_status"), // queued, sent, delivered, failed, bounced, blocked, spam, received
  fromPhoneNumber: text("from_phone_number"), // Sender phone number
  toPhoneNumber: text("to_phone_number"), // Recipient phone number
  isResolved: boolean("is_resolved").default(false), // Mark as resolved (no reply needed)
  // Email-specific fields
  fromEmail: text("from_email"), // Sender email address
  toEmails: text("to_emails"), // JSON array of recipient emails
  ccEmails: text("cc_emails"), // JSON array of CC emails
  bccEmails: text("bcc_emails"), // JSON array of BCC emails
  threadId: text("thread_id"), // For email threading (derived from headers or subject)
  snippet: text("snippet"), // Preview text (first ~160 chars)
  // Attachments - JSON array: [{name, path, size, contentType}]
  attachments: text("attachments"), // JSON string of attachment metadata array
  // Metadata for raw provider data
  metadata: text("metadata"), // JSON for raw provider payload, correlation tokens, etc.
  createdAt: timestamp("created_at").defaultNow(),
});

// Form Submission Status enum for approval workflow
export const submissionStatusEnum = pgEnum('submission_status', ['pending', 'approved', 'rejected', 'needs_review']);

// Form Submissions table (customer intake with approval workflow)
export const formSubmissions = pgTable("form_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  token: varchar("token").notNull().unique(), // Unique public token for submission link
  
  // Organization Info
  organizationName: text("organization_name").notNull(),
  reasonForFundraiser: text("reason_for_fundraiser"),
  hasDoneSaleBefore: boolean("has_done_sale_before"),
  previousGroupName: text("previous_group_name"), // If contact did sale with another group
  leadSource: text("lead_source"), // Google, Facebook, Another fundraiser, Other
  
  // Primary Contact
  primaryContactFirstName: text("primary_contact_first_name").notNull(),
  primaryContactLastName: text("primary_contact_last_name").notNull(),
  primaryContactPhone: text("primary_contact_phone").notNull(),
  primaryContactEmail: text("primary_contact_email").notNull(),
  preferredContactMethod: text("preferred_contact_method"), // Email, Text, Phone
  
  // Secondary Contact
  secondaryContactFirstName: text("secondary_contact_first_name"),
  secondaryContactLastName: text("secondary_contact_last_name"),
  secondaryContactPhone: text("secondary_contact_phone"),
  secondaryContactEmail: text("secondary_contact_email"),
  
  // Campaign Details
  participantCount: integer("participant_count"),
  fundraisingGoal: text("fundraising_goal"), // $ amount or # of Rollers
  paymentPayableTo: text("payment_payable_to"), // Who checks made out to
  preferredStartDate: timestamp("preferred_start_date"),
  saleLengthPreference: text("sale_length_preference"), // One week, Two weeks, Three weeks, Other
  
  // Location & Delivery
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),
  deliveryAddress: text("delivery_address"),
  preferredDeliveryDays: text("preferred_delivery_days"), // Any day, M-F, specific days
  preferredDeliveryTime: text("preferred_delivery_time"), // 9am-11am, 11am-1pm, etc.
  specificDeliveryRequirement: text("specific_delivery_requirement"), // e.g., "Scouts meet Tuesday at 6pm"
  unavailableDates: text("unavailable_dates"), // Dates that won't work for delivery
  acceptsWeekendDelivery: text("accepts_weekend_delivery"), // Saturday, Sunday, Not available weekends
  
  // Acknowledgments
  understandsDeliveryFee: boolean("understands_delivery_fee").default(false),
  acceptsEmailCommunication: boolean("accepts_email_communication").default(true),
  wvTaxExempt: text("wv_tax_exempt"), // Not in WV, Yes, No
  
  // Additional Notes
  additionalNotes: text("additional_notes"),
  
  // Source tracking (public vs staff submissions)
  source: text("source").default('public'), // 'public' | 'staff'
  submittedByUserId: varchar("submitted_by_user_id").references(() => users.id), // Staff user who submitted
  
  // Approval Workflow
  status: submissionStatusEnum("status").default('pending'),
  reviewedBy: varchar("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
  
  // Links to created entities (after approval)
  createdOrganizationId: varchar("created_organization_id").references(() => organizations.id),
  createdContactId: varchar("created_contact_id").references(() => contacts.id),
  createdCampaignId: varchar("created_campaign_id").references(() => campaigns.id),
  
  // Timestamps
  submittedAt: timestamp("submitted_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Staff notes/feedback for intake submissions
export const intakeSubmissionNotes = pgTable("intake_submission_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  submissionId: varchar("submission_id").notNull().references(() => formSubmissions.id, { onDelete: 'cascade' }),
  authorId: varchar("author_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  noteType: text("note_type").default('comment'), // 'comment' | 'concern' | 'edit_note' | 'status_change'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const organizationsRelations = relations(organizations, ({ many }) => ({
  contacts: many(contacts),
  campaigns: many(campaigns),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [contacts.organizationId],
    references: [organizations.id],
  }),
  campaigns: many(campaigns),
  feedback: many(feedback),
  communications: many(communicationLog),
}));

export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [campaigns.organizationId],
    references: [organizations.id],
  }),
  contact: one(contacts, {
    fields: [campaigns.contactId],
    references: [contacts.id],
  }),
  assignedUser: one(users, {
    fields: [campaigns.assignedTo],
    references: [users.id],
  }),
  orders: many(orders),
  feedback: many(feedback),
  communications: many(communicationLog),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  campaign: one(campaigns, {
    fields: [orders.campaignId],
    references: [campaigns.id],
  }),
  lineItems: many(orderLineItems),
  payments: many(payments),
  delivery: one(deliveries),
}));

export const orderLineItemsRelations = relations(orderLineItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderLineItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderLineItems.productId],
    references: [products.id],
  }),
}));

export const deliveriesRelations = relations(deliveries, ({ one }) => ({
  order: one(orders, {
    fields: [deliveries.orderId],
    references: [orders.id],
  }),
}));

export const feedbackRelations = relations(feedback, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [feedback.campaignId],
    references: [campaigns.id],
  }),
  contact: one(contacts, {
    fields: [feedback.contactId],
    references: [contacts.id],
  }),
}));

// Insert Schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  lastLoginAt: true,
}).extend({
  email: z.string().email().optional().nullable(),
  role: z.enum(['admin', 'ops', 'driver', 'customer']).optional(),
});

export const insertSalespersonSchema = createInsertSchema(salespeople).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  email: z.string().email().optional().nullable(),
});

export const insertCommunicationTemplateSchema = createInsertSchema(communicationTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertOrganizationSchema = createInsertSchema(organizations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertContactSchema = createInsertSchema(contacts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().optional(),
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
});

export const insertCampaignSchema = createInsertSchema(campaigns).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertOrderLineItemSchema = createInsertSchema(orderLineItems).omit({
  id: true,
  createdAt: true,
});

export const insertOrderGroupSchema = createInsertSchema(orderGroups).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertOrderGroupLineItemSchema = createInsertSchema(orderGroupLineItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
});

export const insertDeliverySchema = createInsertSchema(deliveries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFeedbackSchema = createInsertSchema(feedback).omit({
  id: true,
  createdAt: true,
});

export const insertCommunicationLogSchema = createInsertSchema(communicationLog).omit({
  id: true,
  createdAt: true,
}).extend({
  organizationId: z.string().nullable().optional(),
  templateUsed: z.string().nullable().optional(),
  senderInitials: z.string().nullable().optional(),
  messageSid: z.string().nullable().optional(),
  deliveryStatus: z.string().nullable().optional(),
  fromPhoneNumber: z.string().nullable().optional(),
  toPhoneNumber: z.string().nullable().optional(),
  attachments: z.string().nullable().optional(),
  // New fields for SendGrid email support
  contentHtml: z.string().nullable().optional(),
  provider: z.string().nullable().optional(),
  providerMessageId: z.string().nullable().optional(),
  fromEmail: z.string().nullable().optional(),
  toEmails: z.string().nullable().optional(),
  ccEmails: z.string().nullable().optional(),
  bccEmails: z.string().nullable().optional(),
  threadId: z.string().nullable().optional(),
  snippet: z.string().nullable().optional(),
  metadata: z.string().nullable().optional(),
});

export const insertLeadTimeTemplateSchema = createInsertSchema(leadTimeTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertLeadTimeMilestoneSchema = createInsertSchema(leadTimeMilestones).omit({
  id: true,
  createdAt: true,
});

export const insertCampaignMilestoneSchema = createInsertSchema(campaignMilestones).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFormSubmissionSchema = createInsertSchema(formSubmissions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  submittedAt: true,
  reviewedAt: true,
}).extend({
  primaryContactEmail: z.string().email("Please enter a valid email address"),
  secondaryContactEmail: z.string().email("Please enter a valid email address").optional().nullable(),
  hasDoneSaleBefore: z.boolean().optional().nullable(),
  preferredStartDate: z.union([z.string(), z.date(), z.null()]).optional().nullable(),
});

export const insertIntakeSubmissionNoteSchema = createInsertSchema(intakeSubmissionNotes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Short URLs table (for URL shortener)
export const shortUrls = pgTable("short_urls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shortCode: text("short_code").notNull().unique(),
  originalUrl: text("original_url").notNull(),
  label: text("label"), // optional friendly name
  clickCount: integer("click_count").default(0),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertShortUrlSchema = createInsertSchema(shortUrls).omit({
  id: true,
  clickCount: true,
  createdAt: true,
}).extend({
  shortCode: z.string().optional(),
});

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertSalesperson = z.infer<typeof insertSalespersonSchema>;
export type Salesperson = typeof salespeople.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type Organization = typeof organizations.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;
export type Contact = typeof contacts.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaigns.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof orders.$inferSelect;
export type InsertOrderLineItem = z.infer<typeof insertOrderLineItemSchema>;
export type OrderLineItem = typeof orderLineItems.$inferSelect;
export type InsertOrderGroup = z.infer<typeof insertOrderGroupSchema>;
export type OrderGroup = typeof orderGroups.$inferSelect;
export type InsertOrderGroupLineItem = z.infer<typeof insertOrderGroupLineItemSchema>;
export type OrderGroupLineItem = typeof orderGroupLineItems.$inferSelect;
export type OrderCollectionSave = typeof orderCollectionSaves.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof payments.$inferSelect;
export type InsertDelivery = z.infer<typeof insertDeliverySchema>;
export type Delivery = typeof deliveries.$inferSelect;
export type InsertFeedback = z.infer<typeof insertFeedbackSchema>;
export type Feedback = typeof feedback.$inferSelect;
export type InsertCommunicationLog = z.infer<typeof insertCommunicationLogSchema>;
export type CommunicationLog = typeof communicationLog.$inferSelect;
export type InsertCommunicationTemplate = z.infer<typeof insertCommunicationTemplateSchema>;
export type CommunicationTemplate = typeof communicationTemplates.$inferSelect;
export type InsertLeadTimeTemplate = z.infer<typeof insertLeadTimeTemplateSchema>;
export type LeadTimeTemplate = typeof leadTimeTemplates.$inferSelect;
export type InsertLeadTimeMilestone = z.infer<typeof insertLeadTimeMilestoneSchema>;
export type LeadTimeMilestone = typeof leadTimeMilestones.$inferSelect;
export type InsertCampaignMilestone = z.infer<typeof insertCampaignMilestoneSchema>;
export type CampaignMilestone = typeof campaignMilestones.$inferSelect;
export type InsertFormSubmission = z.infer<typeof insertFormSubmissionSchema>;
export type FormSubmission = typeof formSubmissions.$inferSelect;
export type InsertIntakeSubmissionNote = z.infer<typeof insertIntakeSubmissionNoteSchema>;
export type IntakeSubmissionNote = typeof intakeSubmissionNotes.$inferSelect;
export type InsertShortUrl = z.infer<typeof insertShortUrlSchema>;
export type ShortUrl = typeof shortUrls.$inferSelect;

// SMS Automation - Keyword Triggers
export const keywordTriggerActionEnum = pgEnum('keyword_trigger_action', ['auto_reply', 'resolve', 'route', 'tag']);

export const keywordTriggers = pgTable("keyword_triggers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  pattern: text("pattern").notNull(),
  action: keywordTriggerActionEnum("action").notNull().default('auto_reply'),
  response: text("response"),
  priority: integer("priority").default(10),
  caseSensitive: boolean("case_sensitive").default(false),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertKeywordTriggerSchema = createInsertSchema(keywordTriggers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertKeywordTrigger = z.infer<typeof insertKeywordTriggerSchema>;
export type KeywordTrigger = typeof keywordTriggers.$inferSelect;

// SMS Automation - Scheduled Follow-ups
export const scheduledFollowUps = pgTable("scheduled_follow_ups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contactId: varchar("contact_id").references(() => contacts.id),
  communicationLogId: varchar("communication_log_id").references(() => communicationLog.id),
  ruleName: text("rule_name").notNull(),
  scheduledFor: timestamp("scheduled_for").notNull(),
  message: text("message").notNull(),
  status: text("status").default('pending'), // pending, sent, cancelled
  followUpCount: integer("follow_up_count").default(1),
  maxFollowUps: integer("max_follow_ups").default(1),
  createdAt: timestamp("created_at").defaultNow(),
  sentAt: timestamp("sent_at"),
});

export const insertScheduledFollowUpSchema = createInsertSchema(scheduledFollowUps).omit({
  id: true,
  createdAt: true,
  sentAt: true,
});
export type InsertScheduledFollowUp = z.infer<typeof insertScheduledFollowUpSchema>;
export type ScheduledFollowUp = typeof scheduledFollowUps.$inferSelect;

// Milestone type enum for TypeScript usage
export type MilestoneType = 'campaign_start' | 'order_deadline' | 'payment_due' | 'final_order_due' | 'production_start' | 'production_complete' | 'delivery_scheduled' | 'delivery_date' | 'followup_due' | 'custom';

// Role and permission types
export type UserRole = 'admin' | 'ops' | 'driver' | 'customer';

// Workflow Step Types (keeping existing types)
export type FlowchartSymbol = 'terminal' | 'process' | 'decision' | 'data' | 'document' | 'connector';

export interface WorkflowStep {
  id: string;
  label: string;
  description?: string;
  symbol: FlowchartSymbol;
  nextSteps?: string[];
  yesPath?: string;
  noPath?: string;
}

export interface SwimLaneEntity {
  id: string;
  name: string;
  color: string;
  steps: WorkflowStep[];
}

export interface WorkflowData {
  title: string;
  description: string;
  flowchartSteps: WorkflowStep[];
  swimLanes: SwimLaneEntity[];
}
