import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums for status tracking
export const leadStatusEnum = pgEnum('lead_status', ['new', 'contacted', 'qualified', 'converted', 'lost']);
export const campaignStatusEnum = pgEnum('campaign_status', ['pending', 'active', 'collecting', 'submitted', 'production', 'scheduled', 'delivered', 'completed']);
export const orderStatusEnum = pgEnum('order_status', ['draft', 'submitted', 'invoiced', 'paid', 'in_production', 'ready', 'delivered', 'cancelled', 'archived']);
export const deliveryStatusEnum = pgEnum('delivery_status', ['scheduled', 'in_transit', 'delivered', 'confirmed', 'issue_reported']);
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
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Contacts table (primary contacts for organizations)
export const contacts = pgTable("contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").references(() => organizations.id),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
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
  name: text("name").notNull(),
  goalAmount: decimal("goal_amount", { precision: 10, scale: 2 }),
  status: campaignStatusEnum("status").default('pending'),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  cutoffDate: timestamp("cutoff_date"),
  expectedDeliveryDate: timestamp("expected_delivery_date"),
  participantCount: integer("participant_count"),
  notes: text("notes"),
  assignedTo: varchar("assigned_to").references(() => users.id),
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
  type: text("type"), // email, phone, sms, letter
  direction: text("direction"), // inbound, outbound
  subject: text("subject"),
  content: text("content"),
  templateUsed: text("template_used"), // which boilerplate template was used
  senderInitials: text("sender_initials"), // user initials who sent this
  sentBy: varchar("sent_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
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

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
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
