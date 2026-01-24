import { z } from "zod";

export const brandingConfigSchema = z.object({
  companyName: z.string().default("Pepperoni Rollers"),
  tagline: z.string().default("Delicious Fundraising Made Easy"),
  supportEmail: z.string().email().default("support@pepperonirollers.com"),
  supportPhone: z.string().default("(304) 555-0100"),
  websiteUrl: z.string().url().optional(),
});

export const taxRuleSchema = z.object({
  stateCode: z.string().length(2),
  stateName: z.string(),
  rate: z.number().min(0).max(1),
  isRequired: z.boolean().default(false),
  description: z.string().optional(),
});

export const taxConfigSchema = z.object({
  rules: z.array(taxRuleSchema).default([]),
  defaultTaxExempt: z.boolean().default(true),
});

export const productConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  pricePerUnit: z.number().positive(),
  costPerUnit: z.number().positive(),
  unitsPerCase: z.number().int().positive(),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
});

export const businessRulesSchema = z.object({
  profitMarginPercent: z.number().min(0).max(100).default(40),
  minimumOrderAmount: z.number().min(0).default(0),
  maximumOrderAmount: z.number().positive().optional(),
  defaultDeliveryLeadDays: z.number().int().positive().default(14),
  orderDeadlineLeadDays: z.number().int().positive().default(7),
  paymentTermsDays: z.number().int().positive().default(30),
  allowPartialPayments: z.boolean().default(true),
  requireSignatureOnDelivery: z.boolean().default(false),
});

export const deliveryFeeConfigSchema = z.object({
  defaultTripFee: z.number().min(0).default(0),
  mileageRatePerMile: z.number().min(0).default(0),
  freeDeliveryThreshold: z.number().min(0).optional(),
});

export const communicationConfigSchema = z.object({
  senderName: z.string().default("Pepperoni Rollers"),
  senderEmail: z.string().email().default("noreply@pepperonirollers.com"),
  enableEmailNotifications: z.boolean().default(true),
  enableSmsNotifications: z.boolean().default(false),
  reminderDaysBeforeDeadline: z.number().int().min(0).default(3),
  followUpDaysAfterDelivery: z.number().int().min(0).default(7),
});

export const leadStatusConfigSchema = z.object({
  id: z.string(),
  label: z.string(),
  color: z.string(),
  order: z.number().int(),
  isTerminal: z.boolean().default(false),
});

export const campaignStatusConfigSchema = z.object({
  id: z.string(),
  label: z.string(),
  color: z.string(),
  order: z.number().int(),
  isTerminal: z.boolean().default(false),
});

export const workflowConfigSchema = z.object({
  leadStatuses: z.array(leadStatusConfigSchema).default([]),
  campaignStatuses: z.array(campaignStatusConfigSchema).default([]),
  orderStatuses: z.array(z.object({
    id: z.string(),
    label: z.string(),
    color: z.string(),
  })).default([]),
  deliveryStatuses: z.array(z.object({
    id: z.string(),
    label: z.string(),
    color: z.string(),
  })).default([]),
});

export const webhookEndpointSchema = z.object({
  url: z.string().default(""),
  enabled: z.boolean().default(false),
  description: z.string().optional(),
});

export const webhooksConfigSchema = z.object({
  enabled: z.boolean().default(true),
  endpoints: z.object({
    newCustomer: webhookEndpointSchema.default({}),
    newCampaign: webhookEndpointSchema.default({}),
    deliveryDateChange: webhookEndpointSchema.default({}),
  }).default({}),
});

// SMS Automation schemas
export const businessHoursConfigSchema = z.object({
  enabled: z.boolean().default(false),
  timezone: z.string().default("America/New_York"),
  startTime: z.string().default("09:00"),
  endTime: z.string().default("17:00"),
  activeDays: z.array(z.string()).default(["monday", "tuesday", "wednesday", "thursday", "friday"]),
  afterHoursMessage: z.string().default("Thanks for reaching out! We're currently outside business hours. We'll respond when we're back."),
});

export const keywordTriggerConfigSchema = z.object({
  pattern: z.string(),
  action: z.enum(["auto_reply", "resolve", "route", "tag"]),
  response: z.string(),
  priority: z.number().int().default(10),
  caseSensitive: z.boolean().default(false),
});

export const keywordTriggersConfigSchema = z.object({
  enabled: z.boolean().default(false),
  triggers: z.array(keywordTriggerConfigSchema).default([]),
});

export const inactivityRuleConfigSchema = z.object({
  name: z.string(),
  inactivityHours: z.number().positive(),
  message: z.string(),
  maxFollowUps: z.number().int().positive().default(1),
});

export const inactivityFollowUpConfigSchema = z.object({
  enabled: z.boolean().default(false),
  rules: z.array(inactivityRuleConfigSchema).default([]),
});

export const smsAutomationConfigSchema = z.object({
  businessHours: businessHoursConfigSchema.default({}),
  keywordTriggers: keywordTriggersConfigSchema.default({}),
  inactivityFollowUp: inactivityFollowUpConfigSchema.default({}),
});

export const appConfigSchema = z.object({
  version: z.string().default("1.0.0"),
  lastUpdated: z.string().optional(),
  updatedBy: z.string().optional(),
  branding: brandingConfigSchema.default({}),
  taxes: taxConfigSchema.default({}),
  products: z.array(productConfigSchema).default([]),
  businessRules: businessRulesSchema.default({}),
  deliveryFees: deliveryFeeConfigSchema.default({}),
  communication: communicationConfigSchema.default({}),
  smsAutomation: smsAutomationConfigSchema.default({}),
  workflow: workflowConfigSchema.default({}),
  webhooks: webhooksConfigSchema.default({}),
});

export type BrandingConfig = z.infer<typeof brandingConfigSchema>;
export type TaxRule = z.infer<typeof taxRuleSchema>;
export type TaxConfig = z.infer<typeof taxConfigSchema>;
export type ProductConfig = z.infer<typeof productConfigSchema>;
export type BusinessRulesConfig = z.infer<typeof businessRulesSchema>;
export type DeliveryFeeConfig = z.infer<typeof deliveryFeeConfigSchema>;
export type CommunicationConfig = z.infer<typeof communicationConfigSchema>;
export type LeadStatusConfig = z.infer<typeof leadStatusConfigSchema>;
export type CampaignStatusConfig = z.infer<typeof campaignStatusConfigSchema>;
export type WorkflowConfig = z.infer<typeof workflowConfigSchema>;
export type WebhookEndpoint = z.infer<typeof webhookEndpointSchema>;
export type WebhooksConfig = z.infer<typeof webhooksConfigSchema>;
export type BusinessHoursConfig = z.infer<typeof businessHoursConfigSchema>;
export type KeywordTriggerConfig = z.infer<typeof keywordTriggerConfigSchema>;
export type KeywordTriggersConfig = z.infer<typeof keywordTriggersConfigSchema>;
export type InactivityRuleConfig = z.infer<typeof inactivityRuleConfigSchema>;
export type InactivityFollowUpConfig = z.infer<typeof inactivityFollowUpConfigSchema>;
export type SmsAutomationConfig = z.infer<typeof smsAutomationConfigSchema>;
export type AppConfig = z.infer<typeof appConfigSchema>;
