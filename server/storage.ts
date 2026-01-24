import { 
  users, organizations, contacts, products, campaigns, salespeople,
  orders, orderLineItems, payments, deliveries, feedback, communicationLog,
  communicationTemplates, leadTimeTemplates, leadTimeMilestones, campaignMilestones,
  type User, type InsertUser,
  type Organization, type InsertOrganization,
  type Contact, type InsertContact,
  type Product, type InsertProduct,
  type Campaign, type InsertCampaign,
  type Order, type InsertOrder,
  type OrderLineItem, type InsertOrderLineItem,
  type Payment, type InsertPayment,
  type Delivery, type InsertDelivery,
  type Feedback, type InsertFeedback,
  type CommunicationLog, type InsertCommunicationLog,
  type CommunicationTemplate, type InsertCommunicationTemplate,
  type LeadTimeTemplate, type InsertLeadTimeTemplate,
  type LeadTimeMilestone, type InsertLeadTimeMilestone,
  type CampaignMilestone, type InsertCampaignMilestone,
  type Salesperson, type InsertSalesperson
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Organizations
  getOrganizations(): Promise<Organization[]>;
  getOrganization(id: string): Promise<Organization | undefined>;
  createOrganization(org: InsertOrganization): Promise<Organization>;
  updateOrganization(id: string, org: Partial<InsertOrganization>): Promise<Organization | undefined>;
  deleteOrganization(id: string): Promise<boolean>;
  
  // Contacts
  getContacts(): Promise<Contact[]>;
  getContact(id: string): Promise<Contact | undefined>;
  getContactsByOrganization(orgId: string): Promise<Contact[]>;
  createContact(contact: InsertContact): Promise<Contact>;
  updateContact(id: string, contact: Partial<InsertContact>): Promise<Contact | undefined>;
  deleteContact(id: string): Promise<boolean>;
  
  // Products
  getProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  createProduct(product: InsertProduct): Promise<Product>;
  updateProduct(id: string, product: Partial<InsertProduct>): Promise<Product | undefined>;
  deleteProduct(id: string): Promise<boolean>;
  
  // Campaigns
  getCampaigns(): Promise<Campaign[]>;
  getCampaign(id: string): Promise<Campaign | undefined>;
  getCampaignsByOrganization(orgId: string): Promise<Campaign[]>;
  getCampaignsByContact(contactId: string): Promise<Campaign[]>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaign(id: string, campaign: Partial<InsertCampaign>): Promise<Campaign | undefined>;
  deleteCampaign(id: string): Promise<boolean>;
  
  // Orders
  getOrders(): Promise<Order[]>;
  getOrder(id: string): Promise<Order | undefined>;
  getOrdersByCampaign(campaignId: string): Promise<Order[]>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: string, order: Partial<InsertOrder>): Promise<Order | undefined>;
  deleteOrder(id: string): Promise<boolean>;
  
  // Order Line Items
  getOrderLineItems(orderId: string): Promise<OrderLineItem[]>;
  createOrderLineItem(item: InsertOrderLineItem): Promise<OrderLineItem>;
  deleteOrderLineItem(id: string): Promise<boolean>;
  deleteOrderLineItemsByOrder(orderId: string): Promise<boolean>;
  
  // Payments
  getPaymentsByOrder(orderId: string): Promise<Payment[]>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  deletePayment(id: string): Promise<boolean>;
  
  // Deliveries
  getDeliveries(): Promise<Delivery[]>;
  getDelivery(id: string): Promise<Delivery | undefined>;
  getDeliveryByOrder(orderId: string): Promise<Delivery | undefined>;
  createDelivery(delivery: InsertDelivery): Promise<Delivery>;
  updateDelivery(id: string, delivery: Partial<InsertDelivery>): Promise<Delivery | undefined>;
  deleteDelivery(id: string): Promise<boolean>;
  
  // Feedback
  getAllFeedback(): Promise<Feedback[]>;
  getFeedback(id: string): Promise<Feedback | undefined>;
  getFeedbackByCampaign(campaignId: string): Promise<Feedback[]>;
  createFeedback(fb: InsertFeedback): Promise<Feedback>;
  updateFeedback(id: string, fb: Partial<InsertFeedback>): Promise<Feedback | undefined>;
  deleteFeedback(id: string): Promise<boolean>;
  
  // Communication Log
  getAllCommunications(): Promise<CommunicationLog[]>;
  getCommunication(id: string): Promise<CommunicationLog | undefined>;
  getCommunicationsByContact(contactId: string): Promise<CommunicationLog[]>;
  getCommunicationsByCampaign(campaignId: string): Promise<CommunicationLog[]>;
  createCommunicationLog(log: InsertCommunicationLog): Promise<CommunicationLog>;
  deleteCommunication(id: string): Promise<boolean>;
  
  // Communication Templates
  getCommunicationTemplates(): Promise<CommunicationTemplate[]>;
  getCommunicationTemplate(id: string): Promise<CommunicationTemplate | undefined>;
  getCommunicationTemplatesByCategory(category: string): Promise<CommunicationTemplate[]>;
  createCommunicationTemplate(template: InsertCommunicationTemplate): Promise<CommunicationTemplate>;
  updateCommunicationTemplate(id: string, template: Partial<InsertCommunicationTemplate>): Promise<CommunicationTemplate | undefined>;
  deleteCommunicationTemplate(id: string): Promise<boolean>;
  
  // Contacts with active filter
  getActiveContacts(): Promise<Contact[]>;
  getInactiveContacts(): Promise<Contact[]>;
  
  // Users with role filter
  getUsersByRole(role: string): Promise<User[]>;
  updateUser(id: string, user: Partial<InsertUser> & { lastLoginAt?: Date }): Promise<User | undefined>;
  
  // Lead Time Templates
  getLeadTimeTemplates(): Promise<LeadTimeTemplate[]>;
  getLeadTimeTemplate(id: string): Promise<LeadTimeTemplate | undefined>;
  getDefaultLeadTimeTemplate(): Promise<LeadTimeTemplate | undefined>;
  createLeadTimeTemplate(template: InsertLeadTimeTemplate): Promise<LeadTimeTemplate>;
  updateLeadTimeTemplate(id: string, template: Partial<InsertLeadTimeTemplate>): Promise<LeadTimeTemplate | undefined>;
  deleteLeadTimeTemplate(id: string): Promise<boolean>;
  
  // Lead Time Milestones
  getMilestonesByTemplate(templateId: string): Promise<LeadTimeMilestone[]>;
  createLeadTimeMilestone(milestone: InsertLeadTimeMilestone): Promise<LeadTimeMilestone>;
  updateLeadTimeMilestone(id: string, milestone: Partial<InsertLeadTimeMilestone>): Promise<LeadTimeMilestone | undefined>;
  deleteLeadTimeMilestone(id: string): Promise<boolean>;
  deleteMilestonesByTemplate(templateId: string): Promise<boolean>;
  
  // Campaign Milestones (per-campaign date overrides)
  getCampaignMilestones(campaignId: string): Promise<CampaignMilestone[]>;
  getCampaignMilestone(id: string): Promise<CampaignMilestone | undefined>;
  createCampaignMilestone(milestone: InsertCampaignMilestone): Promise<CampaignMilestone>;
  updateCampaignMilestone(id: string, milestone: Partial<InsertCampaignMilestone>): Promise<CampaignMilestone | undefined>;
  deleteCampaignMilestone(id: string): Promise<boolean>;
  deleteCampaignMilestonesByCampaign(campaignId: string): Promise<boolean>;
  upsertCampaignMilestones(campaignId: string, milestones: InsertCampaignMilestone[]): Promise<CampaignMilestone[]>;
  
  // Salespeople
  getSalespeople(): Promise<Salesperson[]>;
  getSalesperson(id: string): Promise<Salesperson | undefined>;
  getActiveSalespeople(): Promise<Salesperson[]>;
  createSalesperson(salesperson: InsertSalesperson): Promise<Salesperson>;
  updateSalesperson(id: string, salesperson: Partial<InsertSalesperson>): Promise<Salesperson | undefined>;
  deleteSalesperson(id: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  // Organizations
  async getOrganizations(): Promise<Organization[]> {
    return db.select().from(organizations).orderBy(desc(organizations.createdAt));
  }

  async getOrganization(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org || undefined;
  }

  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const [created] = await db.insert(organizations).values(org).returning();
    return created;
  }

  async updateOrganization(id: string, org: Partial<InsertOrganization>): Promise<Organization | undefined> {
    const [updated] = await db.update(organizations).set({ ...org, updatedAt: new Date() }).where(eq(organizations.id, id)).returning();
    return updated || undefined;
  }

  async deleteOrganization(id: string): Promise<boolean> {
    const result = await db.delete(organizations).where(eq(organizations.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Contacts
  async getContacts(): Promise<Contact[]> {
    return db.select().from(contacts).orderBy(desc(contacts.createdAt));
  }

  async getContact(id: string): Promise<Contact | undefined> {
    const [contact] = await db.select().from(contacts).where(eq(contacts.id, id));
    return contact || undefined;
  }

  async getContactsByOrganization(orgId: string): Promise<Contact[]> {
    return db.select().from(contacts).where(eq(contacts.organizationId, orgId));
  }

  async createContact(contact: InsertContact): Promise<Contact> {
    const [created] = await db.insert(contacts).values(contact).returning();
    return created;
  }

  async updateContact(id: string, contact: Partial<InsertContact>): Promise<Contact | undefined> {
    const [updated] = await db.update(contacts).set({ ...contact, updatedAt: new Date() }).where(eq(contacts.id, id)).returning();
    return updated || undefined;
  }

  async deleteContact(id: string): Promise<boolean> {
    const result = await db.delete(contacts).where(eq(contacts.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Products
  async getProducts(): Promise<Product[]> {
    return db.select().from(products).orderBy(products.name);
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product || undefined;
  }

  async createProduct(product: InsertProduct): Promise<Product> {
    const [created] = await db.insert(products).values(product).returning();
    return created;
  }

  async updateProduct(id: string, product: Partial<InsertProduct>): Promise<Product | undefined> {
    const [updated] = await db.update(products).set(product).where(eq(products.id, id)).returning();
    return updated || undefined;
  }

  async deleteProduct(id: string): Promise<boolean> {
    const result = await db.delete(products).where(eq(products.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Campaigns
  async getCampaigns(): Promise<Campaign[]> {
    return db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
  }

  async getCampaign(id: string): Promise<Campaign | undefined> {
    const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, id));
    return campaign || undefined;
  }

  async getCampaignsByOrganization(orgId: string): Promise<Campaign[]> {
    return db.select().from(campaigns).where(eq(campaigns.organizationId, orgId));
  }

  async getCampaignsByContact(contactId: string): Promise<Campaign[]> {
    return db.select().from(campaigns).where(eq(campaigns.contactId, contactId));
  }

  async createCampaign(campaign: InsertCampaign): Promise<Campaign> {
    const [created] = await db.insert(campaigns).values(campaign).returning();
    return created;
  }

  async updateCampaign(id: string, campaign: Partial<InsertCampaign>): Promise<Campaign | undefined> {
    const [updated] = await db.update(campaigns).set({ ...campaign, updatedAt: new Date() }).where(eq(campaigns.id, id)).returning();
    return updated || undefined;
  }

  async deleteCampaign(id: string): Promise<boolean> {
    const result = await db.delete(campaigns).where(eq(campaigns.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Orders
  async getOrders(): Promise<Order[]> {
    return db.select().from(orders).orderBy(desc(orders.createdAt));
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order || undefined;
  }

  async getOrdersByCampaign(campaignId: string): Promise<Order[]> {
    return db.select().from(orders).where(eq(orders.campaignId, campaignId));
  }

  async createOrder(order: InsertOrder): Promise<Order> {
    const [created] = await db.insert(orders).values(order).returning();
    return created;
  }

  async updateOrder(id: string, order: Partial<InsertOrder>): Promise<Order | undefined> {
    const [updated] = await db.update(orders).set({ ...order, updatedAt: new Date() }).where(eq(orders.id, id)).returning();
    return updated || undefined;
  }

  async deleteOrder(id: string): Promise<boolean> {
    const result = await db.delete(orders).where(eq(orders.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Order Line Items
  async getOrderLineItems(orderId: string): Promise<OrderLineItem[]> {
    return db.select().from(orderLineItems).where(eq(orderLineItems.orderId, orderId));
  }

  async createOrderLineItem(item: InsertOrderLineItem): Promise<OrderLineItem> {
    const [created] = await db.insert(orderLineItems).values(item).returning();
    return created;
  }

  async deleteOrderLineItem(id: string): Promise<boolean> {
    const result = await db.delete(orderLineItems).where(eq(orderLineItems.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async deleteOrderLineItemsByOrder(orderId: string): Promise<boolean> {
    const result = await db.delete(orderLineItems).where(eq(orderLineItems.orderId, orderId));
    return true; // Return true even if no items deleted (empty order)
  }

  // Payments
  async getPaymentsByOrder(orderId: string): Promise<Payment[]> {
    return db.select().from(payments).where(eq(payments.orderId, orderId));
  }

  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [created] = await db.insert(payments).values(payment).returning();
    return created;
  }

  async deletePayment(id: string): Promise<boolean> {
    const result = await db.delete(payments).where(eq(payments.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Deliveries
  async getDeliveries(): Promise<Delivery[]> {
    return db.select().from(deliveries).orderBy(desc(deliveries.scheduledDate));
  }

  async getDelivery(id: string): Promise<Delivery | undefined> {
    const [delivery] = await db.select().from(deliveries).where(eq(deliveries.id, id));
    return delivery || undefined;
  }

  async getDeliveryByOrder(orderId: string): Promise<Delivery | undefined> {
    const [delivery] = await db.select().from(deliveries).where(eq(deliveries.orderId, orderId));
    return delivery || undefined;
  }

  async createDelivery(delivery: InsertDelivery): Promise<Delivery> {
    const [created] = await db.insert(deliveries).values(delivery).returning();
    return created;
  }

  async updateDelivery(id: string, delivery: Partial<InsertDelivery>): Promise<Delivery | undefined> {
    const [updated] = await db.update(deliveries).set({ ...delivery, updatedAt: new Date() }).where(eq(deliveries.id, id)).returning();
    return updated || undefined;
  }

  async deleteDelivery(id: string): Promise<boolean> {
    const result = await db.delete(deliveries).where(eq(deliveries.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Feedback
  async getAllFeedback(): Promise<Feedback[]> {
    return db.select().from(feedback).orderBy(desc(feedback.createdAt));
  }

  async getFeedback(id: string): Promise<Feedback | undefined> {
    const [fb] = await db.select().from(feedback).where(eq(feedback.id, id));
    return fb || undefined;
  }

  async getFeedbackByCampaign(campaignId: string): Promise<Feedback[]> {
    return db.select().from(feedback).where(eq(feedback.campaignId, campaignId));
  }

  async createFeedback(fb: InsertFeedback): Promise<Feedback> {
    const [created] = await db.insert(feedback).values(fb).returning();
    return created;
  }

  async updateFeedback(id: string, fb: Partial<InsertFeedback>): Promise<Feedback | undefined> {
    const [updated] = await db.update(feedback).set(fb).where(eq(feedback.id, id)).returning();
    return updated || undefined;
  }

  async deleteFeedback(id: string): Promise<boolean> {
    const result = await db.delete(feedback).where(eq(feedback.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Communication Log
  async getAllCommunications(): Promise<CommunicationLog[]> {
    return db.select().from(communicationLog).orderBy(desc(communicationLog.createdAt));
  }

  async getCommunication(id: string): Promise<CommunicationLog | undefined> {
    const [log] = await db.select().from(communicationLog).where(eq(communicationLog.id, id));
    return log || undefined;
  }

  async getCommunicationsByContact(contactId: string): Promise<CommunicationLog[]> {
    return db.select().from(communicationLog).where(eq(communicationLog.contactId, contactId)).orderBy(desc(communicationLog.createdAt));
  }

  async getCommunicationsByCampaign(campaignId: string): Promise<CommunicationLog[]> {
    return db.select().from(communicationLog).where(eq(communicationLog.campaignId, campaignId)).orderBy(desc(communicationLog.createdAt));
  }

  async createCommunicationLog(log: InsertCommunicationLog): Promise<CommunicationLog> {
    const [created] = await db.insert(communicationLog).values(log).returning();
    return created;
  }

  async deleteCommunication(id: string): Promise<boolean> {
    const result = await db.delete(communicationLog).where(eq(communicationLog.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Communication Templates
  async getCommunicationTemplates(): Promise<CommunicationTemplate[]> {
    return db.select().from(communicationTemplates).orderBy(communicationTemplates.name);
  }

  async getCommunicationTemplate(id: string): Promise<CommunicationTemplate | undefined> {
    const [template] = await db.select().from(communicationTemplates).where(eq(communicationTemplates.id, id));
    return template || undefined;
  }

  async getCommunicationTemplatesByCategory(category: string): Promise<CommunicationTemplate[]> {
    return db.select().from(communicationTemplates).where(eq(communicationTemplates.category, category));
  }

  async createCommunicationTemplate(template: InsertCommunicationTemplate): Promise<CommunicationTemplate> {
    const [created] = await db.insert(communicationTemplates).values(template).returning();
    return created;
  }

  async updateCommunicationTemplate(id: string, template: Partial<InsertCommunicationTemplate>): Promise<CommunicationTemplate | undefined> {
    const [updated] = await db.update(communicationTemplates).set({ ...template, updatedAt: new Date() }).where(eq(communicationTemplates.id, id)).returning();
    return updated || undefined;
  }

  async deleteCommunicationTemplate(id: string): Promise<boolean> {
    const result = await db.delete(communicationTemplates).where(eq(communicationTemplates.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Contacts with active filter
  async getActiveContacts(): Promise<Contact[]> {
    return db.select().from(contacts).where(eq(contacts.isActive, true)).orderBy(desc(contacts.createdAt));
  }

  async getInactiveContacts(): Promise<Contact[]> {
    return db.select().from(contacts).where(eq(contacts.isActive, false)).orderBy(desc(contacts.createdAt));
  }

  // Users with role filter
  async getUsersByRole(role: string): Promise<User[]> {
    return db.select().from(users).where(eq(users.role, role as any)).orderBy(users.username);
  }

  async updateUser(id: string, user: Partial<InsertUser> & { lastLoginAt?: Date }): Promise<User | undefined> {
    const [updated] = await db.update(users).set(user).where(eq(users.id, id)).returning();
    return updated || undefined;
  }

  async getUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  // Lead Time Templates
  async getLeadTimeTemplates(): Promise<LeadTimeTemplate[]> {
    return db.select().from(leadTimeTemplates).where(eq(leadTimeTemplates.isActive, true)).orderBy(leadTimeTemplates.name);
  }

  async getLeadTimeTemplate(id: string): Promise<LeadTimeTemplate | undefined> {
    const [template] = await db.select().from(leadTimeTemplates).where(eq(leadTimeTemplates.id, id));
    return template || undefined;
  }

  async getDefaultLeadTimeTemplate(): Promise<LeadTimeTemplate | undefined> {
    const [template] = await db.select().from(leadTimeTemplates).where(and(eq(leadTimeTemplates.isDefault, true), eq(leadTimeTemplates.isActive, true)));
    return template || undefined;
  }

  async createLeadTimeTemplate(template: InsertLeadTimeTemplate): Promise<LeadTimeTemplate> {
    const [newTemplate] = await db.insert(leadTimeTemplates).values(template).returning();
    return newTemplate;
  }

  async updateLeadTimeTemplate(id: string, template: Partial<InsertLeadTimeTemplate>): Promise<LeadTimeTemplate | undefined> {
    const [updated] = await db.update(leadTimeTemplates).set({ ...template, updatedAt: new Date() }).where(eq(leadTimeTemplates.id, id)).returning();
    return updated || undefined;
  }

  async deleteLeadTimeTemplate(id: string): Promise<boolean> {
    // First delete all milestones for this template
    await db.delete(leadTimeMilestones).where(eq(leadTimeMilestones.templateId, id));
    const result = await db.delete(leadTimeTemplates).where(eq(leadTimeTemplates.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Lead Time Milestones
  async getMilestonesByTemplate(templateId: string): Promise<LeadTimeMilestone[]> {
    return db.select().from(leadTimeMilestones).where(eq(leadTimeMilestones.templateId, templateId)).orderBy(leadTimeMilestones.sortOrder);
  }

  async createLeadTimeMilestone(milestone: InsertLeadTimeMilestone): Promise<LeadTimeMilestone> {
    const [newMilestone] = await db.insert(leadTimeMilestones).values(milestone).returning();
    return newMilestone;
  }

  async updateLeadTimeMilestone(id: string, milestone: Partial<InsertLeadTimeMilestone>): Promise<LeadTimeMilestone | undefined> {
    const [updated] = await db.update(leadTimeMilestones).set(milestone).where(eq(leadTimeMilestones.id, id)).returning();
    return updated || undefined;
  }

  async deleteLeadTimeMilestone(id: string): Promise<boolean> {
    const result = await db.delete(leadTimeMilestones).where(eq(leadTimeMilestones.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async deleteMilestonesByTemplate(templateId: string): Promise<boolean> {
    const result = await db.delete(leadTimeMilestones).where(eq(leadTimeMilestones.templateId, templateId));
    return (result.rowCount ?? 0) > 0;
  }

  // Campaign Milestones (per-campaign date overrides)
  async getCampaignMilestones(campaignId: string): Promise<CampaignMilestone[]> {
    return db.select().from(campaignMilestones).where(eq(campaignMilestones.campaignId, campaignId)).orderBy(campaignMilestones.sortOrder);
  }

  async getCampaignMilestone(id: string): Promise<CampaignMilestone | undefined> {
    const [milestone] = await db.select().from(campaignMilestones).where(eq(campaignMilestones.id, id));
    return milestone || undefined;
  }

  async createCampaignMilestone(milestone: InsertCampaignMilestone): Promise<CampaignMilestone> {
    const [created] = await db.insert(campaignMilestones).values(milestone).returning();
    return created;
  }

  async updateCampaignMilestone(id: string, milestone: Partial<InsertCampaignMilestone>): Promise<CampaignMilestone | undefined> {
    const [updated] = await db.update(campaignMilestones).set({ ...milestone, updatedAt: new Date() }).where(eq(campaignMilestones.id, id)).returning();
    return updated || undefined;
  }

  async deleteCampaignMilestone(id: string): Promise<boolean> {
    const result = await db.delete(campaignMilestones).where(eq(campaignMilestones.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async deleteCampaignMilestonesByCampaign(campaignId: string): Promise<boolean> {
    const result = await db.delete(campaignMilestones).where(eq(campaignMilestones.campaignId, campaignId));
    return (result.rowCount ?? 0) > 0;
  }

  async upsertCampaignMilestones(campaignId: string, milestones: InsertCampaignMilestone[]): Promise<CampaignMilestone[]> {
    // Delete existing milestones for this campaign
    await this.deleteCampaignMilestonesByCampaign(campaignId);
    // Insert new ones
    if (milestones.length === 0) return [];
    const created = await db.insert(campaignMilestones).values(milestones.map(m => ({ ...m, campaignId }))).returning();
    return created;
  }

  // Salespeople
  async getSalespeople(): Promise<Salesperson[]> {
    return db.select().from(salespeople).orderBy(desc(salespeople.createdAt));
  }

  async getSalesperson(id: string): Promise<Salesperson | undefined> {
    const [salesperson] = await db.select().from(salespeople).where(eq(salespeople.id, id));
    return salesperson || undefined;
  }

  async getActiveSalespeople(): Promise<Salesperson[]> {
    return db.select().from(salespeople).where(eq(salespeople.isActive, true)).orderBy(salespeople.lastName);
  }

  async createSalesperson(salesperson: InsertSalesperson): Promise<Salesperson> {
    const [created] = await db.insert(salespeople).values(salesperson).returning();
    return created;
  }

  async updateSalesperson(id: string, salesperson: Partial<InsertSalesperson>): Promise<Salesperson | undefined> {
    const [updated] = await db.update(salespeople).set({ ...salesperson, updatedAt: new Date() }).where(eq(salespeople.id, id)).returning();
    return updated || undefined;
  }

  async deleteSalesperson(id: string): Promise<boolean> {
    const result = await db.delete(salespeople).where(eq(salespeople.id, id));
    return (result.rowCount ?? 0) > 0;
  }
}

export const storage = new DatabaseStorage();

import crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

export async function autoSeedIfEmpty(): Promise<void> {
  const existingUsers = await storage.getUsers();
  
  if (existingUsers.length === 0) {
    console.log("No users found. Auto-seeding admin user...");
    
    await db.insert(users).values({
      id: crypto.randomUUID(),
      username: "admin",
      password: hashPassword("admin123"),
      email: "admin@pepperonirollers.com",
      role: "admin",
      firstName: "Admin",
      lastName: "User",
      isActive: true,
    });
    
    console.log("Admin user created successfully (username: admin, password: admin123)");
  }

  // Seed salespeople if empty
  const existingSalespeople = await storage.getSalespeople();
  if (existingSalespeople.length === 0) {
    console.log("No salespeople found. Auto-seeding salespeople...");
    
    const salespeopleData = [
      { firstName: "Jake", lastName: "Penrod", isActive: true },
      { firstName: "Shannon", lastName: "Cole", isActive: true },
      { firstName: "Parker", lastName: "West", isActive: true },
      { firstName: "Heather", lastName: "Miller", isActive: true },
    ];
    
    for (const sp of salespeopleData) {
      await db.insert(salespeople).values({
        id: crypto.randomUUID(),
        ...sp,
      });
    }
    
    console.log("Salespeople seeded successfully");
  }

  // Note: Products are now seeded by ensureBaseProducts() in routes.ts
  // using app-config.yaml as the single source of truth for product definitions
}
