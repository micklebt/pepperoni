import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { eq, and, ne } from "drizzle-orm";
import { 
  organizations, contacts, products, campaigns, 
  orders, orderLineItems, deliveries, payments, feedback, communicationLog,
  communicationTemplates, users
} from "../shared/schema";
import { z } from "zod";
import crypto from "crypto";
import { seedDemoData } from "./seed-demo-data";
import { configService } from "./config-service";
import { appConfigSchema } from "@shared/config";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

function verifyPassword(password: string, hashedPassword: string): boolean {
  return hashPassword(password) === hashedPassword;
}

// Helper function to format milestone type as readable label
function formatMilestoneType(type: string): string {
  const labels: Record<string, string> = {
    campaign_start: "Campaign Start",
    order_deadline: "Order Deadline",
    payment_due: "Payment Due",
    final_order_due: "Final Order Due",
    production_start: "Production Start",
    production_complete: "Production Complete",
    delivery_scheduled: "Delivery Scheduled",
    delivery_date: "Delivery Date",
    followup_due: "Follow-up Due",
    custom: "Custom",
  };
  return labels[type] || type;
}

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

// Validation schemas for incoming requests
const leadInquirySchema = z.object({
  organizationName: z.string().min(2, "Organization name is required"),
  organizationType: z.string().min(1, "Organization type is required"),
  address: z.string().optional().nullable(),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  zipCode: z.string().min(5, "Zip code is required"),
  firstName: z.string().min(2, "First name is required"),
  lastName: z.string().min(2, "Last name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
  fundraiserGoal: z.string().optional().nullable(),
  participantCount: z.string().optional().nullable(),
  preferredStartDate: z.string().optional().nullable(),
  additionalNotes: z.string().optional().nullable(),
  leadSource: z.string().optional().nullable(),
});

const orderLineItemSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.number().min(0),
  unitPrice: z.number().min(0),
  participantName: z.string().optional().nullable(),
});

const orderSchema = z.object({
  campaignId: z.string().optional().nullable(),
  organizationName: z.string().min(2, "Organization name is required"),
  contactName: z.string().min(2, "Contact name is required"),
  contactEmail: z.string().email("Valid email is required"),
  contactPhone: z.string().optional().nullable(),
  deliveryState: z.string().default("WV"),
  taxOptIn: z.boolean().default(false),
  tripFee: z.number().min(0).default(0),
  mileageFee: z.number().min(0).default(0),
  items: z.array(orderLineItemSchema),
  notes: z.string().optional().nullable(),
});

// State tax configuration (same as frontend)
const STATE_TAX_CONFIG: Record<string, { rate: number; required: boolean }> = {
  WV: { rate: 0.075, required: true },
  OH: { rate: 0.0575, required: false },
  PA: { rate: 0.06, required: false },
  OTHER: { rate: 0, required: false },
};

const deliverySchema = z.object({
  orderId: z.string().min(1, "Order ID is required"),
  status: z.enum(["scheduled", "in_transit", "delivered", "confirmed", "issue_reported"]).default("scheduled"),
  scheduledDate: z.string().min(1, "Delivery date is required"),
  timeWindow: z.string().min(1, "Time window is required"),
  deliveryAddress: z.string().min(5, "Delivery address is required"),
  deliveryCity: z.string().min(2, "City is required"),
  deliveryState: z.string().min(2, "State is required"),
  deliveryZip: z.string().min(5, "Zip code is required"),
  driverName: z.string().optional().nullable(),
  driverPhone: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const feedbackSchema = z.object({
  campaignId: z.string().optional().nullable(),
  contactId: z.string().optional().nullable(),
  overallRating: z.number().min(1).max(5),
  productQuality: z.number().min(0).max(5).optional(),
  deliveryExperience: z.number().min(0).max(5).optional(),
  wouldRecommend: z.boolean().default(false),
  comments: z.string().optional().nullable(),
  issues: z.string().optional().nullable(),
});

// Update validation schemas (all fields optional)
const updateOrganizationSchema = z.object({
  name: z.string().min(2).optional(),
  type: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
  website: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
}).partial();

const updateContactSchema = z.object({
  organizationId: z.string().optional().nullable(),
  firstName: z.string().min(2).optional(),
  lastName: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
  isPrimary: z.boolean().optional(),
  isActive: z.boolean().optional(),
  leadStatus: z.enum(['new', 'contacted', 'qualified', 'converted', 'lost']).optional(),
  leadSource: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
}).partial();

const insertCampaignSchema = z.object({
  organizationId: z.string().min(1, "Organization is required"),
  contactId: z.string().optional().nullable(),
  name: z.string().min(2, "Campaign name is required"),
  goalAmount: z.string().optional().nullable(),
  status: z.enum(['pending', 'active', 'collecting', 'submitted', 'production', 'scheduled', 'delivered', 'completed']).default('pending'),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  cutoffDate: z.string().optional().nullable(),
  expectedDeliveryDate: z.string().optional().nullable(),
  participantCount: z.coerce.number().optional().nullable(),
  notes: z.string().optional().nullable(),
  assignedTo: z.string().optional().nullable(),
});

const updateCampaignSchema = z.object({
  organizationId: z.string().optional(),
  contactId: z.string().optional().nullable(),
  name: z.string().min(2).optional(),
  goalAmount: z.string().optional().nullable(),
  status: z.enum(['pending', 'active', 'collecting', 'submitted', 'production', 'scheduled', 'delivered', 'completed']).optional(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  cutoffDate: z.string().optional().nullable(),
  expectedDeliveryDate: z.string().optional().nullable(),
  participantCount: z.coerce.number().optional().nullable(),
  notes: z.string().optional().nullable(),
  assignedTo: z.string().optional().nullable(),
}).partial();

const updateOrderSchema = z.object({
  campaignId: z.string().optional().nullable(),
  status: z.enum(['draft', 'submitted', 'invoiced', 'paid', 'in_production', 'ready', 'delivered']).optional(),
  subtotal: z.string().optional().nullable(),
  tax: z.string().optional().nullable(),
  total: z.string().optional().nullable(),
  submittedAt: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
}).partial();

const updateDeliverySchema = z.object({
  orderId: z.string().optional(),
  status: z.enum(["scheduled", "in_transit", "delivered", "confirmed", "issue_reported"]).optional(),
  scheduledDate: z.string().optional().nullable(),
  scheduledTimeWindow: z.string().optional().nullable(),
  deliveryAddress: z.string().optional(),
  deliveryCity: z.string().optional(),
  deliveryState: z.string().optional(),
  deliveryZip: z.string().optional(),
  driverName: z.string().optional().nullable(),
  driverPhone: z.string().optional().nullable(),
  actualDeliveryTime: z.string().optional().nullable(),
  signedBy: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
}).partial();

const updateFeedbackSchema = z.object({
  campaignId: z.string().optional().nullable(),
  contactId: z.string().optional().nullable(),
  rating: z.number().min(1).max(5).optional(),
  productQuality: z.number().min(0).max(5).optional().nullable(),
  deliveryExperience: z.number().min(0).max(5).optional().nullable(),
  overallSatisfaction: z.number().min(1).max(5).optional(),
  wouldRecommend: z.boolean().optional(),
  comments: z.string().optional().nullable(),
  issues: z.string().optional().nullable(),
  followUpRequired: z.boolean().optional(),
}).partial();

const createCommunicationSchema = z.object({
  contactId: z.string().optional().nullable(),
  organizationId: z.string().optional().nullable(),
  campaignId: z.string().optional().nullable(),
  type: z.string().min(1, "Communication type is required"),
  direction: z.string().min(1, "Direction is required"),
  subject: z.string().optional().nullable(),
  content: z.string().optional().nullable(),
  templateUsed: z.string().optional().nullable(),
  senderInitials: z.string().optional().nullable(),
  sentBy: z.string().optional().nullable(),
});

const createTemplateSchema = z.object({
  name: z.string().min(2, "Template name is required"),
  type: z.enum(['email', 'sms']).default('email'),
  subject: z.string().optional().nullable(),
  content: z.string().min(1, "Content is required"),
  description: z.string().optional().nullable(),
  variables: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
  createdBy: z.string().optional().nullable(),
});

const updateTemplateSchema = z.object({
  name: z.string().min(2).optional(),
  type: z.enum(['email', 'sms']).optional(),
  subject: z.string().optional().nullable(),
  content: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  variables: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
}).partial();

const createUserSchema = z.object({
  username: z.string().min(2, "Username is required"),
  email: z.string().email().optional().nullable(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(['admin', 'ops', 'driver', 'customer']).optional().default('ops'),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

const updateUserSchema = z.object({
  username: z.string().min(2).optional(),
  email: z.string().email().optional().nullable(),
  password: z.string().min(6).optional(),
  role: z.enum(['admin', 'ops', 'driver', 'customer']).optional(),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
}).partial();

// Ensure base products exist (idempotent - safe to call on every startup)
async function ensureBaseProducts(): Promise<void> {
  const baseProducts = [
    { id: "prod-1", name: "Classic Pepperoni Roll", description: "Our signature recipe - a perfect blend of pepperoni and cheese", sku: "PPR-001", unitPrice: "3.50", fundraiserPrice: "3.50", isActive: true },
    { id: "prod-2", name: "Cheese Lovers Roll", description: "Extra mozzarella for cheese enthusiasts", sku: "PPR-002", unitPrice: "3.50", fundraiserPrice: "3.50", isActive: true },
    { id: "prod-3", name: "Spicy Jalapeño Roll", description: "With a jalapeño kick for those who like it hot", sku: "PPR-003", unitPrice: "4.00", fundraiserPrice: "4.00", isActive: true },
    { id: "prod-4", name: "Supreme Roll", description: "Loaded with pepperoni, sausage, and extra cheese", sku: "PPR-004", unitPrice: "4.50", fundraiserPrice: "4.50", isActive: true },
    { id: "prod-5", name: "Party Pack (12 rolls)", description: "Perfect for gatherings - 12 classic rolls", sku: "PPR-PP12", unitPrice: "36.00", fundraiserPrice: "36.00", isActive: true },
  ];

  try {
    // Check which products already exist
    const existingProducts = await db.select({ id: products.id }).from(products);
    const existingIds = new Set(existingProducts.map(p => p.id));
    
    // Filter to only missing products
    const missingProducts = baseProducts.filter(p => !existingIds.has(p.id));
    
    if (missingProducts.length > 0) {
      await db.insert(products).values(missingProducts);
      console.log(`[startup] Seeded ${missingProducts.length} missing products: ${missingProducts.map(p => p.id).join(', ')}`);
    } else {
      console.log(`[startup] All ${baseProducts.length} base products already exist`);
    }
  } catch (error) {
    console.error("[startup] Error ensuring base products:", error);
    // Don't throw - allow server to start even if this fails
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Ensure base products exist before serving any requests
  await ensureBaseProducts();
  
  // Health check and product seeding endpoint (for production debugging)
  app.get("/api/health/products", async (req: Request, res: Response) => {
    try {
      const existingProducts = await db.select({ id: products.id, name: products.name, sku: products.sku }).from(products);
      const existingIds = new Set(existingProducts.map(p => p.id));
      
      // Check if we have the correct prod-1 through prod-5 IDs
      const hasCorrectIds = ['prod-1', 'prod-2', 'prod-3', 'prod-4', 'prod-5'].every(id => existingIds.has(id));
      
      if (hasCorrectIds) {
        res.json({ status: "ok", message: "All required products (prod-1 through prod-5) exist", products: existingProducts });
        return;
      }
      
      // Products exist but with wrong IDs - add the correct ones with unique SKUs
      // Keep old products for backwards compatibility with existing orders
      const requiredProducts = [
        { id: "prod-1", name: "Classic Pepperoni Roll", description: "Our signature recipe", sku: "PPR-001-NEW", unitPrice: "3.50", fundraiserPrice: "3.50", isActive: true },
        { id: "prod-2", name: "Cheese Lovers Roll", description: "Extra mozzarella", sku: "PPR-002-NEW", unitPrice: "3.50", fundraiserPrice: "3.50", isActive: true },
        { id: "prod-3", name: "Spicy Jalapeño Roll", description: "With jalapeño kick", sku: "PPR-003-NEW", unitPrice: "4.00", fundraiserPrice: "4.00", isActive: true },
        { id: "prod-4", name: "Supreme Roll", description: "Loaded with toppings", sku: "PPR-004-NEW", unitPrice: "4.50", fundraiserPrice: "4.50", isActive: true },
        { id: "prod-5", name: "Party Pack (12 rolls)", description: "Perfect for gatherings", sku: "PPR-PP12-NEW", unitPrice: "36.00", fundraiserPrice: "36.00", isActive: true },
      ];
      
      // Only add products that don't already exist
      const missingProducts = requiredProducts.filter(p => !existingIds.has(p.id));
      
      if (missingProducts.length > 0) {
        await db.insert(products).values(missingProducts);
        console.log(`[health] Added ${missingProducts.length} products with correct IDs`);
      }
      
      const updatedProducts = await db.select({ id: products.id, name: products.name }).from(products);
      res.json({ 
        status: "fixed", 
        message: `Added ${missingProducts.length} missing products (prod-1 through prod-5). Old products kept for existing orders.`,
        addedProducts: missingProducts.map(p => p.id),
        products: updatedProducts 
      });
    } catch (error: any) {
      console.error("Health check error:", error);
      res.status(500).json({ status: "error", message: error?.message || "Unknown error" });
    }
  });
  
  // Authentication endpoints
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const parseResult = loginSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: "Invalid credentials" });
      }

      const { username, password } = parseResult.data;
      const user = await storage.getUserByUsername(username);

      if (!user || !verifyPassword(password, user.password)) {
        return res.status(401).json({ error: "Invalid username or password" });
      }

      if (!user.isActive) {
        return res.status(401).json({ error: "Account is disabled" });
      }

      req.session.userId = user.id;
      await storage.updateUser(user.id, { lastLoginAt: new Date() });

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error during login:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.post("/api/auth/logout", async (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Error destroying session:", err);
        return res.status(500).json({ error: "Logout failed" });
      }
      res.clearCookie("connect.sid");
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await storage.getUser(req.session.userId);
      if (!user) {
        req.session.destroy(() => {});
        return res.status(401).json({ error: "User not found" });
      }

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error fetching current user:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  // Lead Inquiry endpoint - creates organization and contact together
  app.post("/api/leads", async (req: Request, res: Response) => {
    try {
      const parseResult = leadInquirySchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      const data = parseResult.data;
      
      // Create organization first
      const organization = await storage.createOrganization({
        name: data.organizationName,
        type: data.organizationType,
        address: data.address || null,
        city: data.city,
        state: data.state,
        zipCode: data.zipCode,
        notes: data.additionalNotes || null,
      });
      
      // Build notes from goal info
      const goalInfo = [];
      if (data.fundraiserGoal) goalInfo.push(`Goal: $${data.fundraiserGoal}`);
      if (data.participantCount) goalInfo.push(`Participants: ${data.participantCount}`);
      if (data.preferredStartDate) goalInfo.push(`Preferred Start: ${data.preferredStartDate}`);
      
      // Create contact linked to organization
      const contact = await storage.createContact({
        organizationId: organization.id,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone || undefined,
        role: data.role || undefined,
        isPrimary: true,
        leadStatus: "new",
        leadSource: data.leadSource || "Web Form",
        notes: goalInfo.length > 0 ? goalInfo.join(", ") : undefined,
      });
      
      res.status(201).json({ 
        success: true, 
        organizationId: organization.id,
        contactId: contact.id 
      });
    } catch (error) {
      console.error("Error creating lead:", error);
      res.status(500).json({ error: "Failed to create lead" });
    }
  });

  // Orders endpoint
  app.post("/api/orders", async (req: Request, res: Response) => {
    try {
      const parseResult = orderSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      const data = parseResult.data;
      
      // Filter items with quantity > 0
      const validItems = data.items.filter(item => item.quantity > 0);
      
      if (validItems.length === 0) {
        return res.status(400).json({ error: "At least one item must have quantity > 0" });
      }
      
      // Calculate subtotal
      const subtotalNum = validItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
      
      // Calculate tax based on state
      const stateConfig = STATE_TAX_CONFIG[data.deliveryState] || STATE_TAX_CONFIG.OTHER;
      const shouldApplyTax = stateConfig.required || (data.taxOptIn && !stateConfig.required);
      const taxRate = shouldApplyTax ? stateConfig.rate : 0;
      const taxNum = subtotalNum * taxRate;
      
      // Calculate fees
      const tripFeeNum = data.tripFee || 0;
      const mileageFeeNum = data.mileageFee || 0;
      const feesTotal = tripFeeNum + mileageFeeNum;
      
      // Calculate total
      const totalNum = subtotalNum + taxNum + feesTotal;
      
      // Generate order number
      const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}`;
      
      // Create order with string values for decimal columns
      // Always persist fee values (including zero) for audit purposes
      const order = await storage.createOrder({
        campaignId: data.campaignId || null,
        orderNumber,
        status: "submitted",
        subtotal: subtotalNum.toFixed(2),
        tripFee: tripFeeNum.toFixed(2),
        mileageFee: mileageFeeNum.toFixed(2),
        taxRate: taxRate.toFixed(4),
        tax: taxNum.toFixed(2),
        total: totalNum.toFixed(2),
        deliveryState: data.deliveryState,
        taxOptIn: data.taxOptIn,
        submittedAt: new Date(),
        notes: `Contact: ${data.contactName} (${data.contactEmail}), Org: ${data.organizationName}. ${data.notes || ''}`.trim(),
      });
      
      // Create actual line items in the database
      for (const item of validItems) {
        await storage.createOrderLineItem({
          orderId: order.id,
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toFixed(2),
          lineTotal: (item.quantity * item.unitPrice).toFixed(2),
          participantName: item.participantName || null,
        });
      }
      
      // Store contact/org info in order notes
      const lineItemNotes = validItems.map(item => 
        `${item.productName} x${item.quantity} @ $${item.unitPrice.toFixed(2)}`
      ).join("; ");
      
      await storage.updateOrder(order.id, {
        notes: `Contact: ${data.contactName} (${data.contactEmail}), Org: ${data.organizationName}. Items: ${lineItemNotes}. ${data.notes || ''}`.trim(),
      });
      
      res.status(201).json({ 
        success: true, 
        orderId: order.id,
        orderNumber 
      });
    } catch (error) {
      console.error("Error creating order:", error);
      res.status(500).json({ error: "Failed to create order" });
    }
  });

  // Deliveries endpoint
  app.post("/api/deliveries", async (req: Request, res: Response) => {
    try {
      const parseResult = deliverySchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      const data = parseResult.data;
      
      // Parse date string to Date object
      const scheduledDate = data.scheduledDate ? new Date(data.scheduledDate) : null;
      
      const delivery = await storage.createDelivery({
        orderId: data.orderId,
        status: data.status,
        scheduledDate,
        scheduledTimeWindow: data.timeWindow || null,
        deliveryAddress: data.deliveryAddress,
        deliveryCity: data.deliveryCity,
        deliveryState: data.deliveryState,
        deliveryZip: data.deliveryZip,
        driverName: data.driverName || null,
        driverPhone: data.driverPhone || null,
        notes: data.notes || null,
      });
      
      res.status(201).json({ 
        success: true, 
        deliveryId: delivery.id 
      });
    } catch (error) {
      console.error("Error creating delivery:", error);
      res.status(500).json({ error: "Failed to create delivery" });
    }
  });

  // Feedback endpoint
  app.post("/api/feedback", async (req: Request, res: Response) => {
    try {
      const parseResult = feedbackSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      const data = parseResult.data;
      
      const feedback = await storage.createFeedback({
        campaignId: data.campaignId || null,
        contactId: data.contactId || null,
        rating: data.overallRating,
        productQuality: data.productQuality || null,
        deliveryExperience: data.deliveryExperience || null,
        overallSatisfaction: data.overallRating,
        wouldRecommend: data.wouldRecommend,
        comments: data.comments || null,
        issues: data.issues || null,
        followUpRequired: (data.issues && data.issues.length > 0) || false,
      });
      
      res.status(201).json({ 
        success: true, 
        feedbackId: feedback.id 
      });
    } catch (error) {
      console.error("Error creating feedback:", error);
      res.status(500).json({ error: "Failed to create feedback" });
    }
  });

  // Get all organizations
  app.get("/api/organizations", async (req: Request, res: Response) => {
    try {
      const organizations = await storage.getOrganizations();
      res.json(organizations);
    } catch (error) {
      console.error("Error fetching organizations:", error);
      res.status(500).json({ error: "Failed to fetch organizations" });
    }
  });

  // Get all contacts
  app.get("/api/contacts", async (req: Request, res: Response) => {
    try {
      const contacts = await storage.getContacts();
      res.json(contacts);
    } catch (error) {
      console.error("Error fetching contacts:", error);
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  // Get all orders
  app.get("/api/orders", async (req: Request, res: Response) => {
    try {
      const orders = await storage.getOrders();
      res.json(orders);
    } catch (error) {
      console.error("Error fetching orders:", error);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  // Get orders by campaign
  app.get("/api/orders/campaign/:campaignId", async (req: Request, res: Response) => {
    try {
      const { campaignId } = req.params;
      const orders = await storage.getOrdersByCampaign(campaignId);
      res.json(orders);
    } catch (error) {
      console.error("Error fetching orders by campaign:", error);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  // Get all deliveries
  app.get("/api/deliveries", async (req: Request, res: Response) => {
    try {
      const deliveries = await storage.getDeliveries();
      res.json(deliveries);
    } catch (error) {
      console.error("Error fetching deliveries:", error);
      res.status(500).json({ error: "Failed to fetch deliveries" });
    }
  });

  // Get products
  app.get("/api/products", async (req: Request, res: Response) => {
    try {
      const products = await storage.getProducts();
      res.json(products);
    } catch (error) {
      console.error("Error fetching products:", error);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  // Pipeline metrics
  app.get("/api/pipeline/metrics", async (req: Request, res: Response) => {
    try {
      const organizations = await storage.getOrganizations();
      const contacts = await storage.getContacts();
      const campaigns = await storage.getCampaigns();
      const orders = await storage.getOrders();
      const deliveries = await storage.getDeliveries();

      // Count active campaigns (not completed or pending)
      const activeCampaigns = campaigns.filter(c => 
        c.status && !['completed', 'pending'].includes(c.status)
      ).length;

      // Sum total revenue from orders
      const totalRevenue = orders.reduce((sum, order) => {
        return sum + parseFloat(order.total || "0");
      }, 0);

      // Count pending orders
      const pendingOrders = orders.filter(o => 
        o.status && ['submitted', 'draft'].includes(o.status)
      ).length;

      // Count scheduled deliveries
      const scheduledDeliveries = deliveries.filter(d => 
        d.status === 'scheduled'
      ).length;

      res.json({
        totalOrganizations: organizations.length,
        totalContacts: contacts.length,
        activeCampaigns,
        totalRevenue,
        pendingOrders,
        scheduledDeliveries,
      });
    } catch (error) {
      console.error("Error fetching pipeline metrics:", error);
      res.status(500).json({ error: "Failed to fetch metrics" });
    }
  });

  // Pipeline leads view
  app.get("/api/pipeline/leads", async (req: Request, res: Response) => {
    try {
      const contacts = await storage.getContacts();
      const organizations = await storage.getOrganizations();

      // Create org lookup map
      const orgMap = new Map(organizations.map(o => [o.id, o]));

      const leads = contacts.map(contact => {
        const org = contact.organizationId ? orgMap.get(contact.organizationId) : null;
        return {
          id: contact.id,
          firstName: contact.firstName,
          lastName: contact.lastName,
          email: contact.email,
          phone: contact.phone,
          organizationName: org?.name || "Unknown",
          organizationType: org?.type || null,
          organizationCity: org?.city || null,
          organizationState: org?.state || null,
          leadStatus: contact.leadStatus || "new",
          leadSource: contact.leadSource,
          isActive: contact.isActive !== false, // default to true if not set
          createdAt: contact.createdAt,
        };
      });

      res.json(leads);
    } catch (error) {
      console.error("Error fetching pipeline leads:", error);
      res.status(500).json({ error: "Failed to fetch leads" });
    }
  });

  // Pipeline campaigns view
  app.get("/api/pipeline/campaigns", async (req: Request, res: Response) => {
    try {
      const campaigns = await storage.getCampaigns();
      const organizations = await storage.getOrganizations();
      const contacts = await storage.getContacts();
      const orders = await storage.getOrders();

      // Create lookup maps
      const orgMap = new Map(organizations.map(o => [o.id, o]));
      const contactMap = new Map(contacts.map(c => [c.id, c]));
      
      // Get order totals by campaign
      const orderTotalsByCampaign = orders.reduce((acc, order) => {
        if (order.campaignId) {
          const current = acc.get(order.campaignId) || 0;
          acc.set(order.campaignId, current + parseFloat(order.total || "0"));
        }
        return acc;
      }, new Map<string, number>());

      const pipelineCampaigns = campaigns.map(campaign => {
        const org = campaign.organizationId ? orgMap.get(campaign.organizationId) : null;
        const contact = campaign.contactId ? contactMap.get(campaign.contactId) : null;
        const orderTotal = orderTotalsByCampaign.get(campaign.id) || 0;

        return {
          id: campaign.id,
          name: campaign.name,
          organizationName: org?.name || "Unknown",
          organizationCity: org?.city || null,
          organizationState: org?.state || null,
          contactName: contact ? `${contact.firstName} ${contact.lastName}` : "Unknown",
          contactEmail: contact?.email || null,
          contactPhone: contact?.phone || null,
          status: campaign.status || "pending",
          goalAmount: campaign.goalAmount,
          orderTotal: orderTotal.toFixed(2),
          participantCount: campaign.participantCount,
          startDate: campaign.startDate,
          endDate: campaign.endDate,
          expectedDeliveryDate: campaign.expectedDeliveryDate,
        };
      });

      res.json(pipelineCampaigns);
    } catch (error) {
      console.error("Error fetching pipeline campaigns:", error);
      res.status(500).json({ error: "Failed to fetch campaigns" });
    }
  });

  // Organizations CRUD routes
  app.get("/api/organizations/:id", async (req: Request, res: Response) => {
    try {
      const org = await storage.getOrganization(req.params.id);
      if (!org) {
        return res.status(404).json({ error: "Organization not found" });
      }
      res.json(org);
    } catch (error) {
      console.error("Error fetching organization:", error);
      res.status(500).json({ error: "Failed to fetch organization" });
    }
  });

  app.put("/api/organizations/:id", async (req: Request, res: Response) => {
    try {
      const parseResult = updateOrganizationSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      const updated = await storage.updateOrganization(req.params.id, parseResult.data);
      if (!updated) {
        return res.status(404).json({ error: "Organization not found" });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating organization:", error);
      res.status(500).json({ error: "Failed to update organization" });
    }
  });

  app.delete("/api/organizations/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteOrganization(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Organization not found" });
      }
      
      res.json({ success: true, message: "Organization deleted" });
    } catch (error) {
      console.error("Error deleting organization:", error);
      res.status(500).json({ error: "Failed to delete organization" });
    }
  });

  // Contacts CRUD routes
  // Specific routes must come before parameterized routes
  app.get("/api/contacts/organization/:orgId", async (req: Request, res: Response) => {
    try {
      const contacts = await storage.getContactsByOrganization(req.params.orgId);
      res.json(contacts);
    } catch (error) {
      console.error("Error fetching contacts by organization:", error);
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  // Active/Inactive contacts routes (must be before :id route)
  app.get("/api/contacts/active", async (req: Request, res: Response) => {
    try {
      const contacts = await storage.getActiveContacts();
      res.json(contacts);
    } catch (error) {
      console.error("Error fetching active contacts:", error);
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  app.get("/api/contacts/inactive", async (req: Request, res: Response) => {
    try {
      const contacts = await storage.getInactiveContacts();
      res.json(contacts);
    } catch (error) {
      console.error("Error fetching inactive contacts:", error);
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  app.get("/api/contacts/:id", async (req: Request, res: Response) => {
    try {
      const contact = await storage.getContact(req.params.id);
      if (!contact) {
        return res.status(404).json({ error: "Contact not found" });
      }
      res.json(contact);
    } catch (error) {
      console.error("Error fetching contact:", error);
      res.status(500).json({ error: "Failed to fetch contact" });
    }
  });

  app.put("/api/contacts/:id", async (req: Request, res: Response) => {
    try {
      const parseResult = updateContactSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      // Transform nullable fields to undefined for storage compatibility
      const contactData = {
        ...parseResult.data,
        phone: parseResult.data.phone ?? undefined,
        organizationId: parseResult.data.organizationId ?? undefined,
        role: parseResult.data.role ?? undefined,
        leadSource: parseResult.data.leadSource ?? undefined,
        notes: parseResult.data.notes ?? undefined,
      };
      const updated = await storage.updateContact(req.params.id, contactData);
      if (!updated) {
        return res.status(404).json({ error: "Contact not found" });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating contact:", error);
      res.status(500).json({ error: "Failed to update contact" });
    }
  });

  app.delete("/api/contacts/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteContact(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Contact not found" });
      }
      
      res.json({ success: true, message: "Contact deleted" });
    } catch (error) {
      console.error("Error deleting contact:", error);
      res.status(500).json({ error: "Failed to delete contact" });
    }
  });

  // Archive a contact (set isActive to false)
  app.put("/api/contacts/:id/archive", async (req: Request, res: Response) => {
    try {
      const updated = await storage.updateContact(req.params.id, { isActive: false });
      if (!updated) {
        return res.status(404).json({ error: "Contact not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error archiving contact:", error);
      res.status(500).json({ error: "Failed to archive contact" });
    }
  });

  // Restore a contact (set isActive to true)
  app.put("/api/contacts/:id/restore", async (req: Request, res: Response) => {
    try {
      const updated = await storage.updateContact(req.params.id, { isActive: true });
      if (!updated) {
        return res.status(404).json({ error: "Contact not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error restoring contact:", error);
      res.status(500).json({ error: "Failed to restore contact" });
    }
  });

  // Campaigns CRUD routes
  // Specific routes must come before parameterized routes
  app.get("/api/campaigns/organization/:orgId", async (req: Request, res: Response) => {
    try {
      const campaigns = await storage.getCampaignsByOrganization(req.params.orgId);
      res.json(campaigns);
    } catch (error) {
      console.error("Error fetching campaigns by organization:", error);
      res.status(500).json({ error: "Failed to fetch campaigns" });
    }
  });

  app.get("/api/campaigns/contact/:contactId", async (req: Request, res: Response) => {
    try {
      const campaigns = await storage.getCampaignsByContact(req.params.contactId);
      res.json(campaigns);
    } catch (error) {
      console.error("Error fetching campaigns by contact:", error);
      res.status(500).json({ error: "Failed to fetch campaigns" });
    }
  });

  app.get("/api/campaigns", async (req: Request, res: Response) => {
    try {
      const campaigns = await storage.getCampaigns();
      res.json(campaigns);
    } catch (error) {
      console.error("Error fetching campaigns:", error);
      res.status(500).json({ error: "Failed to fetch campaigns" });
    }
  });

  app.get("/api/campaigns/:id", async (req: Request, res: Response) => {
    try {
      const campaign = await storage.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error) {
      console.error("Error fetching campaign:", error);
      res.status(500).json({ error: "Failed to fetch campaign" });
    }
  });

  // Get campaign details with organization and contact info
  app.get("/api/campaigns/:id/details", async (req: Request, res: Response) => {
    try {
      const campaign = await storage.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }

      const org = campaign.organizationId 
        ? await storage.getOrganization(campaign.organizationId) 
        : null;
      const contact = campaign.contactId 
        ? await storage.getContact(campaign.contactId) 
        : null;

      res.json({
        id: campaign.id,
        name: campaign.name,
        organizationId: campaign.organizationId,
        organizationName: org?.name || "Unknown",
        organizationCity: org?.city || null,
        organizationState: org?.state || null,
        contactId: campaign.contactId,
        contactName: contact ? `${contact.firstName} ${contact.lastName}` : "Unknown",
        contactFirstName: contact?.firstName || null,
        contactLastName: contact?.lastName || null,
        contactEmail: contact?.email || null,
        contactPhone: contact?.phone || null,
        status: campaign.status || "pending",
        goalAmount: campaign.goalAmount,
        startDate: campaign.startDate,
        endDate: campaign.endDate,
      });
    } catch (error) {
      console.error("Error fetching campaign details:", error);
      res.status(500).json({ error: "Failed to fetch campaign details" });
    }
  });

  // Create a new campaign
  app.post("/api/campaigns", async (req: Request, res: Response) => {
    try {
      const parseResult = insertCampaignSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      // Convert date strings to Date objects if provided
      const campaignData: any = { ...parseResult.data };
      if (campaignData.startDate && typeof campaignData.startDate === 'string') {
        campaignData.startDate = new Date(campaignData.startDate);
      }
      if (campaignData.endDate && typeof campaignData.endDate === 'string') {
        campaignData.endDate = new Date(campaignData.endDate);
      }
      if (campaignData.cutoffDate && typeof campaignData.cutoffDate === 'string') {
        campaignData.cutoffDate = new Date(campaignData.cutoffDate);
      }
      if (campaignData.expectedDeliveryDate && typeof campaignData.expectedDeliveryDate === 'string') {
        campaignData.expectedDeliveryDate = new Date(campaignData.expectedDeliveryDate);
      }
      
      const campaign = await storage.createCampaign(campaignData);
      res.status(201).json(campaign);
    } catch (error) {
      console.error("Error creating campaign:", error);
      res.status(500).json({ error: "Failed to create campaign" });
    }
  });

  app.put("/api/campaigns/:id", async (req: Request, res: Response) => {
    try {
      const parseResult = updateCampaignSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      // Convert date strings to Date objects if provided
      const updateData: any = { ...parseResult.data };
      if (updateData.startDate && typeof updateData.startDate === 'string') {
        updateData.startDate = new Date(updateData.startDate);
      }
      if (updateData.endDate && typeof updateData.endDate === 'string') {
        updateData.endDate = new Date(updateData.endDate);
      }
      if (updateData.cutoffDate && typeof updateData.cutoffDate === 'string') {
        updateData.cutoffDate = new Date(updateData.cutoffDate);
      }
      if (updateData.expectedDeliveryDate && typeof updateData.expectedDeliveryDate === 'string') {
        updateData.expectedDeliveryDate = new Date(updateData.expectedDeliveryDate);
      }
      
      const updated = await storage.updateCampaign(req.params.id, updateData);
      if (!updated) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating campaign:", error);
      res.status(500).json({ error: "Failed to update campaign" });
    }
  });

  app.delete("/api/campaigns/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteCampaign(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      
      res.json({ success: true, message: "Campaign deleted" });
    } catch (error) {
      console.error("Error deleting campaign:", error);
      res.status(500).json({ error: "Failed to delete campaign" });
    }
  });

  // Orders CRUD routes
  app.get("/api/orders/:id", async (req: Request, res: Response) => {
    try {
      const order = await storage.getOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      res.json(order);
    } catch (error) {
      console.error("Error fetching order:", error);
      res.status(500).json({ error: "Failed to fetch order" });
    }
  });

  // Product name lookup for legacy orders with null productName
  const PRODUCT_NAMES: Record<string, string> = {
    'prod-1': 'Classic Pepperoni Roll',
    'prod-2': 'Cheese Lovers Roll',
    'prod-3': 'Jalapeno Pepperoni Roll',
    'prod-4': 'Supreme Pizza Roll',
    'prod-5': 'Family Pack (12 Rolls)',
  };

  // Get order with line items for editing
  app.get("/api/orders/:id/details", async (req: Request, res: Response) => {
    try {
      const order = await storage.getOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      const lineItems = await storage.getOrderLineItems(req.params.id);
      
      // Ensure productName is always populated (handle legacy null values)
      const lineItemsWithNames = lineItems.map(item => ({
        ...item,
        productName: item.productName || PRODUCT_NAMES[item.productId || ''] || 'Unknown Product',
      }));
      
      res.json({
        ...order,
        lineItems: lineItemsWithNames,
      });
    } catch (error) {
      console.error("Error fetching order details:", error);
      res.status(500).json({ error: "Failed to fetch order details" });
    }
  });

  app.put("/api/orders/:id", async (req: Request, res: Response) => {
    try {
      const orderId = req.params.id;
      
      // Check if this is a full order update with items (from order form)
      if (req.body.items && Array.isArray(req.body.items)) {
        // Validate using order schema for full updates
        const parseResult = orderSchema.safeParse(req.body);
        
        if (!parseResult.success) {
          return res.status(400).json({ 
            error: "Validation failed", 
            details: parseResult.error.flatten() 
          });
        }
        
        const data = parseResult.data;
        
        // Filter items with quantity > 0
        const validItems = data.items.filter(item => item.quantity > 0);
        
        if (validItems.length === 0) {
          return res.status(400).json({ error: "At least one item must have quantity > 0" });
        }
        
        // Calculate subtotal
        const subtotalNum = validItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
        
        // Calculate tax based on state
        const stateConfig = STATE_TAX_CONFIG[data.deliveryState] || STATE_TAX_CONFIG.OTHER;
        const shouldApplyTax = stateConfig.required || (data.taxOptIn && !stateConfig.required);
        const taxRate = shouldApplyTax ? stateConfig.rate : 0;
        const taxNum = subtotalNum * taxRate;
        
        // Calculate fees
        const tripFeeNum = data.tripFee || 0;
        const mileageFeeNum = data.mileageFee || 0;
        const feesTotal = tripFeeNum + mileageFeeNum;
        
        // Calculate total
        const totalNum = subtotalNum + taxNum + feesTotal;
        
        // Update order
        const updated = await storage.updateOrder(orderId, {
          subtotal: subtotalNum.toFixed(2),
          tripFee: tripFeeNum.toFixed(2),
          mileageFee: mileageFeeNum.toFixed(2),
          taxRate: taxRate.toFixed(4),
          tax: taxNum.toFixed(2),
          total: totalNum.toFixed(2),
          deliveryState: data.deliveryState,
          taxOptIn: data.taxOptIn,
          notes: `Contact: ${data.contactName} (${data.contactEmail}), Org: ${data.organizationName}. ${data.notes || ''}`.trim(),
        });
        
        if (!updated) {
          return res.status(404).json({ error: "Order not found" });
        }
        
        // Delete existing line items and recreate
        await storage.deleteOrderLineItemsByOrder(orderId);
        
        for (const item of validItems) {
          await storage.createOrderLineItem({
            orderId,
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice.toFixed(2),
            lineTotal: (item.quantity * item.unitPrice).toFixed(2),
            participantName: item.participantName || null,
          });
        }
        
        res.json({ success: true, orderId: updated.id });
      } else {
        // Partial update without items (status change, etc.)
        const parseResult = updateOrderSchema.safeParse(req.body);
        
        if (!parseResult.success) {
          return res.status(400).json({ 
            error: "Validation failed", 
            details: parseResult.error.flatten() 
          });
        }
        
        // Convert date string to Date object if provided
        const updateData: any = { ...parseResult.data };
        if (updateData.submittedAt && typeof updateData.submittedAt === 'string') {
          updateData.submittedAt = new Date(updateData.submittedAt);
        }
        
        const updated = await storage.updateOrder(orderId, updateData);
        if (!updated) {
          return res.status(404).json({ error: "Order not found" });
        }
        
        res.json(updated);
      }
    } catch (error: any) {
      console.error("Error updating order:", error);
      console.error("Error stack:", error?.stack);
      console.error("Request body:", JSON.stringify(req.body, null, 2));
      res.status(500).json({ 
        error: "Failed to update order", 
        message: error?.message || "Unknown error",
        details: process.env.NODE_ENV === 'development' ? error?.stack : undefined
      });
    }
  });

  app.delete("/api/orders/:id", async (req: Request, res: Response) => {
    try {
      // Only allow deletion of draft or cancelled orders
      const order = await storage.getOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      if (!order.status || !['draft', 'cancelled'].includes(order.status)) {
        return res.status(400).json({ 
          error: "Only draft or cancelled orders can be deleted. Use archive for other orders." 
        });
      }
      
      const deleted = await storage.deleteOrder(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      res.json({ success: true, message: "Order deleted" });
    } catch (error) {
      console.error("Error deleting order:", error);
      res.status(500).json({ error: "Failed to delete order" });
    }
  });

  // Cancel an order
  app.put("/api/orders/:id/cancel", async (req: Request, res: Response) => {
    try {
      const order = await storage.getOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      // Cannot cancel archived or already cancelled orders
      if (order.status === 'archived' || order.status === 'cancelled') {
        return res.status(400).json({ error: `Cannot cancel an ${order.status} order` });
      }
      
      const updated = await storage.updateOrder(req.params.id, { status: 'cancelled' });
      res.json(updated);
    } catch (error) {
      console.error("Error cancelling order:", error);
      res.status(500).json({ error: "Failed to cancel order" });
    }
  });

  // Archive an order (soft delete)
  app.put("/api/orders/:id/archive", async (req: Request, res: Response) => {
    try {
      const order = await storage.getOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      // Cannot archive already archived orders
      if (order.status === 'archived') {
        return res.status(400).json({ error: "Order is already archived" });
      }
      
      const updated = await storage.updateOrder(req.params.id, { status: 'archived' });
      res.json(updated);
    } catch (error) {
      console.error("Error archiving order:", error);
      res.status(500).json({ error: "Failed to archive order" });
    }
  });

  // Restore an archived order
  app.put("/api/orders/:id/restore", async (req: Request, res: Response) => {
    try {
      const order = await storage.getOrder(req.params.id);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      if (order.status !== 'archived') {
        return res.status(400).json({ error: "Only archived orders can be restored" });
      }
      
      // Restore to draft status
      const updated = await storage.updateOrder(req.params.id, { status: 'draft' });
      res.json(updated);
    } catch (error) {
      console.error("Error restoring order:", error);
      res.status(500).json({ error: "Failed to restore order" });
    }
  });

  // Deliveries update and delete routes
  app.put("/api/deliveries/:id", async (req: Request, res: Response) => {
    try {
      const parseResult = updateDeliverySchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      // Convert date strings to Date objects if provided
      const updateData: any = { ...parseResult.data };
      if (updateData.scheduledDate && typeof updateData.scheduledDate === 'string') {
        updateData.scheduledDate = new Date(updateData.scheduledDate);
      }
      if (updateData.actualDeliveryTime && typeof updateData.actualDeliveryTime === 'string') {
        updateData.actualDeliveryTime = new Date(updateData.actualDeliveryTime);
      }
      
      const updated = await storage.updateDelivery(req.params.id, updateData);
      if (!updated) {
        return res.status(404).json({ error: "Delivery not found" });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating delivery:", error);
      res.status(500).json({ error: "Failed to update delivery" });
    }
  });

  app.delete("/api/deliveries/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteDelivery(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Delivery not found" });
      }
      
      res.json({ success: true, message: "Delivery deleted" });
    } catch (error) {
      console.error("Error deleting delivery:", error);
      res.status(500).json({ error: "Failed to delete delivery" });
    }
  });

  // Feedback CRUD routes
  app.get("/api/feedback", async (req: Request, res: Response) => {
    try {
      const feedbackList = await storage.getAllFeedback();
      res.json(feedbackList);
    } catch (error) {
      console.error("Error fetching feedback:", error);
      res.status(500).json({ error: "Failed to fetch feedback" });
    }
  });

  app.get("/api/feedback/:id", async (req: Request, res: Response) => {
    try {
      const feedback = await storage.getFeedback(req.params.id);
      if (!feedback) {
        return res.status(404).json({ error: "Feedback not found" });
      }
      res.json(feedback);
    } catch (error) {
      console.error("Error fetching feedback:", error);
      res.status(500).json({ error: "Failed to fetch feedback" });
    }
  });

  app.put("/api/feedback/:id", async (req: Request, res: Response) => {
    try {
      const parseResult = updateFeedbackSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      const updated = await storage.updateFeedback(req.params.id, parseResult.data);
      if (!updated) {
        return res.status(404).json({ error: "Feedback not found" });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating feedback:", error);
      res.status(500).json({ error: "Failed to update feedback" });
    }
  });

  app.delete("/api/feedback/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteFeedback(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Feedback not found" });
      }
      
      res.json({ success: true, message: "Feedback deleted" });
    } catch (error) {
      console.error("Error deleting feedback:", error);
      res.status(500).json({ error: "Failed to delete feedback" });
    }
  });

  // Communications CRUD routes
  // Specific routes must come before parameterized routes
  app.post("/api/communications", async (req: Request, res: Response) => {
    try {
      const parseResult = createCommunicationSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.flatten() 
        });
      }
      
      const data = parseResult.data;
      
      const communication = await storage.createCommunicationLog({
        contactId: data.contactId || null,
        organizationId: data.organizationId || null,
        campaignId: data.campaignId || null,
        type: data.type,
        direction: data.direction,
        subject: data.subject || null,
        content: data.content || null,
        templateUsed: data.templateUsed || null,
        senderInitials: data.senderInitials || null,
        sentBy: data.sentBy || null,
      });
      
      res.status(201).json({ 
        success: true, 
        communicationId: communication.id 
      });
    } catch (error) {
      console.error("Error creating communication:", error);
      res.status(500).json({ error: "Failed to create communication" });
    }
  });

  app.get("/api/communications/contact/:contactId", async (req: Request, res: Response) => {
    try {
      const communications = await storage.getCommunicationsByContact(req.params.contactId);
      res.json(communications);
    } catch (error) {
      console.error("Error fetching communications by contact:", error);
      res.status(500).json({ error: "Failed to fetch communications" });
    }
  });

  app.get("/api/communications/campaign/:campaignId", async (req: Request, res: Response) => {
    try {
      const communications = await storage.getCommunicationsByCampaign(req.params.campaignId);
      res.json(communications);
    } catch (error) {
      console.error("Error fetching communications by campaign:", error);
      res.status(500).json({ error: "Failed to fetch communications" });
    }
  });

  app.get("/api/communications", async (req: Request, res: Response) => {
    try {
      const communications = await storage.getAllCommunications();
      res.json(communications);
    } catch (error) {
      console.error("Error fetching communications:", error);
      res.status(500).json({ error: "Failed to fetch communications" });
    }
  });

  app.get("/api/communications/:id", async (req: Request, res: Response) => {
    try {
      const communication = await storage.getCommunication(req.params.id);
      if (!communication) {
        return res.status(404).json({ error: "Communication not found" });
      }
      res.json(communication);
    } catch (error) {
      console.error("Error fetching communication:", error);
      res.status(500).json({ error: "Failed to fetch communication" });
    }
  });

  app.delete("/api/communications/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteCommunication(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Communication not found" });
      }
      
      res.json({ success: true, message: "Communication deleted" });
    } catch (error) {
      console.error("Error deleting communication:", error);
      res.status(500).json({ error: "Failed to delete communication" });
    }
  });

  // Communication Templates routes
  app.get("/api/templates", async (req: Request, res: Response) => {
    try {
      const templates = await storage.getCommunicationTemplates();
      res.json(templates);
    } catch (error) {
      console.error("Error fetching templates:", error);
      res.status(500).json({ error: "Failed to fetch templates" });
    }
  });

  app.get("/api/templates/:id", async (req: Request, res: Response) => {
    try {
      const template = await storage.getCommunicationTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Error fetching template:", error);
      res.status(500).json({ error: "Failed to fetch template" });
    }
  });

  app.get("/api/templates/category/:category", async (req: Request, res: Response) => {
    try {
      const templates = await storage.getCommunicationTemplatesByCategory(req.params.category);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching templates by category:", error);
      res.status(500).json({ error: "Failed to fetch templates" });
    }
  });

  app.post("/api/templates", async (req: Request, res: Response) => {
    try {
      const parseResult = createTemplateSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: "Validation failed", details: parseResult.error.flatten() });
      }
      const template = await storage.createCommunicationTemplate(parseResult.data);
      res.status(201).json(template);
    } catch (error) {
      console.error("Error creating template:", error);
      res.status(500).json({ error: "Failed to create template" });
    }
  });

  app.put("/api/templates/:id", async (req: Request, res: Response) => {
    try {
      const parseResult = updateTemplateSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: "Validation failed", details: parseResult.error.flatten() });
      }
      const updated = await storage.updateCommunicationTemplate(req.params.id, parseResult.data);
      if (!updated) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error updating template:", error);
      res.status(500).json({ error: "Failed to update template" });
    }
  });

  app.delete("/api/templates/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteCommunicationTemplate(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json({ success: true, message: "Template deleted" });
    } catch (error) {
      console.error("Error deleting template:", error);
      res.status(500).json({ error: "Failed to delete template" });
    }
  });

  // Lead Time Templates routes
  app.get("/api/lead-time-templates", async (req: Request, res: Response) => {
    try {
      const templates = await storage.getLeadTimeTemplates();
      // Include milestones for each template
      const templatesWithMilestones = await Promise.all(
        templates.map(async (template) => {
          const milestones = await storage.getMilestonesByTemplate(template.id);
          return { ...template, milestones };
        })
      );
      res.json(templatesWithMilestones);
    } catch (error) {
      console.error("Error fetching lead time templates:", error);
      res.status(500).json({ error: "Failed to fetch lead time templates" });
    }
  });

  app.get("/api/lead-time-templates/default", async (req: Request, res: Response) => {
    try {
      const template = await storage.getDefaultLeadTimeTemplate();
      if (!template) {
        return res.status(404).json({ error: "No default template found" });
      }
      const milestones = await storage.getMilestonesByTemplate(template.id);
      res.json({ ...template, milestones });
    } catch (error) {
      console.error("Error fetching default template:", error);
      res.status(500).json({ error: "Failed to fetch default template" });
    }
  });

  app.get("/api/lead-time-templates/:id", async (req: Request, res: Response) => {
    try {
      const template = await storage.getLeadTimeTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      const milestones = await storage.getMilestonesByTemplate(template.id);
      res.json({ ...template, milestones });
    } catch (error) {
      console.error("Error fetching lead time template:", error);
      res.status(500).json({ error: "Failed to fetch lead time template" });
    }
  });

  app.post("/api/lead-time-templates", async (req: Request, res: Response) => {
    try {
      const { milestones, ...templateData } = req.body;
      
      // If this template is set as default, unset other defaults
      if (templateData.isDefault) {
        const existingDefault = await storage.getDefaultLeadTimeTemplate();
        if (existingDefault) {
          await storage.updateLeadTimeTemplate(existingDefault.id, { isDefault: false });
        }
      }
      
      const template = await storage.createLeadTimeTemplate(templateData);
      
      // Create milestones if provided
      if (milestones && Array.isArray(milestones)) {
        for (const milestone of milestones) {
          // Ensure color has a valid default value
          const milestoneData = {
            ...milestone,
            templateId: template.id,
            color: milestone.color || '#3b82f6'
          };
          await storage.createLeadTimeMilestone(milestoneData);
        }
      }
      
      const createdMilestones = await storage.getMilestonesByTemplate(template.id);
      res.status(201).json({ ...template, milestones: createdMilestones });
    } catch (error) {
      console.error("Error creating lead time template:", error);
      res.status(500).json({ error: "Failed to create lead time template" });
    }
  });

  app.put("/api/lead-time-templates/:id", async (req: Request, res: Response) => {
    try {
      const { milestones, ...templateData } = req.body;
      
      // If this template is set as default, unset other defaults
      if (templateData.isDefault) {
        const existingDefault = await storage.getDefaultLeadTimeTemplate();
        if (existingDefault && existingDefault.id !== req.params.id) {
          await storage.updateLeadTimeTemplate(existingDefault.id, { isDefault: false });
        }
      }
      
      const updated = await storage.updateLeadTimeTemplate(req.params.id, templateData);
      if (!updated) {
        return res.status(404).json({ error: "Template not found" });
      }
      
      // Update milestones if provided (replace all)
      if (milestones && Array.isArray(milestones)) {
        await storage.deleteMilestonesByTemplate(req.params.id);
        for (const milestone of milestones) {
          // Ensure color has a valid default value
          const milestoneData = {
            ...milestone,
            templateId: req.params.id,
            color: milestone.color || '#3b82f6'
          };
          await storage.createLeadTimeMilestone(milestoneData);
        }
      }
      
      const updatedMilestones = await storage.getMilestonesByTemplate(req.params.id);
      res.json({ ...updated, milestones: updatedMilestones });
    } catch (error) {
      console.error("Error updating lead time template:", error);
      res.status(500).json({ error: "Failed to update lead time template" });
    }
  });

  app.delete("/api/lead-time-templates/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteLeadTimeTemplate(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json({ success: true, message: "Lead time template deleted" });
    } catch (error) {
      console.error("Error deleting lead time template:", error);
      res.status(500).json({ error: "Failed to delete lead time template" });
    }
  });

  // Lead Time Milestones routes
  app.get("/api/lead-time-templates/:templateId/milestones", async (req: Request, res: Response) => {
    try {
      const milestones = await storage.getMilestonesByTemplate(req.params.templateId);
      res.json(milestones);
    } catch (error) {
      console.error("Error fetching milestones:", error);
      res.status(500).json({ error: "Failed to fetch milestones" });
    }
  });

  app.post("/api/lead-time-templates/:templateId/milestones", async (req: Request, res: Response) => {
    try {
      const milestone = await storage.createLeadTimeMilestone({
        ...req.body,
        templateId: req.params.templateId
      });
      res.status(201).json(milestone);
    } catch (error) {
      console.error("Error creating milestone:", error);
      res.status(500).json({ error: "Failed to create milestone" });
    }
  });

  app.put("/api/milestones/:id", async (req: Request, res: Response) => {
    try {
      const updated = await storage.updateLeadTimeMilestone(req.params.id, req.body);
      if (!updated) {
        return res.status(404).json({ error: "Milestone not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error updating milestone:", error);
      res.status(500).json({ error: "Failed to update milestone" });
    }
  });

  app.delete("/api/milestones/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteLeadTimeMilestone(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Milestone not found" });
      }
      res.json({ success: true, message: "Milestone deleted" });
    } catch (error) {
      console.error("Error deleting milestone:", error);
      res.status(500).json({ error: "Failed to delete milestone" });
    }
  });

  // Users routes
  app.get("/api/users", async (req: Request, res: Response) => {
    try {
      // For now, we don't have a getAllUsers method, so we'll use role filter
      const role = req.query.role as string;
      if (role) {
        const users = await storage.getUsersByRole(role);
        res.json(users);
      } else {
        // Get all users by fetching each role
        const admins = await storage.getUsersByRole('admin');
        const ops = await storage.getUsersByRole('ops');
        const drivers = await storage.getUsersByRole('driver');
        const customers = await storage.getUsersByRole('customer');
        res.json([...admins, ...ops, ...drivers, ...customers]);
      }
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.get("/api/users/:id", async (req: Request, res: Response) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      // Don't return password
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  app.post("/api/users", async (req: Request, res: Response) => {
    try {
      const parseResult = createUserSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: "Validation failed", details: parseResult.error.flatten() });
      }
      // Check if username exists
      const existing = await storage.getUserByUsername(parseResult.data.username);
      if (existing) {
        return res.status(409).json({ error: "Username already exists" });
      }
      const user = await storage.createUser(parseResult.data);
      const { password, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(500).json({ error: "Failed to create user" });
    }
  });

  app.put("/api/users/:id", async (req: Request, res: Response) => {
    try {
      const parseResult = updateUserSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: "Validation failed", details: parseResult.error.flatten() });
      }
      const updated = await storage.updateUser(req.params.id, parseResult.data);
      if (!updated) {
        return res.status(404).json({ error: "User not found" });
      }
      const { password, ...userWithoutPassword } = updated;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  // Admin: Seed database with demo data
  app.post("/api/admin/seed", async (req: Request, res: Response) => {
    try {
      console.log("Seeding database with demo data...");

      // Clear existing data (in reverse order of dependencies)
      await db.delete(communicationLog);
      await db.delete(communicationTemplates);
      await db.delete(feedback);
      await db.delete(payments);
      await db.delete(deliveries);
      await db.delete(orderLineItems);
      await db.delete(orders);
      await db.delete(campaigns);
      await db.delete(contacts);
      await db.delete(organizations);
      await db.delete(products);
      await db.delete(users);

      // Seed default users
      await db.insert(users).values([
        { username: "admin", email: "admin@pepperonirollers.com", password: hashPassword("admin123"), role: "admin", firstName: "Admin", lastName: "User", isActive: true },
        { username: "ops", email: "ops@pepperonirollers.com", password: hashPassword("ops123"), role: "ops", firstName: "Operations", lastName: "Manager", isActive: true },
        { username: "driver", email: "driver@pepperonirollers.com", password: hashPassword("driver123"), role: "driver", firstName: "Delivery", lastName: "Driver", isActive: true },
        { username: "customer", email: "customer@example.com", password: hashPassword("customer123"), role: "customer", firstName: "Sample", lastName: "Customer", isActive: true },
      ]);

      // Seed Communication Templates
      await db.insert(communicationTemplates).values([
        {
          name: "Lead Welcome Email",
          type: "email",
          subject: "Welcome to Pepperoni Rollers Fundraising!",
          content: "Dear {{firstName}},\n\nThank you for your interest in Pepperoni Rollers for your fundraising needs! We're excited to help {{organizationName}} reach your goals.\n\nOur delicious pepperoni rolls have helped hundreds of organizations raise funds for their causes. Here's what you can expect:\n\n- Fresh, handmade pepperoni rolls\n- Easy order collection process\n- Reliable delivery to your location\n- Excellent profit margins for your organization\n\nI'll be reaching out soon to discuss your fundraising goals. In the meantime, feel free to reply to this email with any questions.\n\nBest regards,\nPepperoni Rollers Team",
          description: "Initial welcome email sent to new leads",
          variables: "{{firstName}}, {{lastName}}, {{organizationName}}",
          category: "lead_nurture",
          isActive: true
        },
        {
          name: "Campaign Kickoff Email",
          type: "email",
          subject: "Your {{campaignName}} Fundraiser is Ready to Launch!",
          content: "Dear {{firstName}},\n\nGreat news! Your {{campaignName}} fundraiser is all set and ready to go!\n\nHere are the important dates to remember:\n- Start Date: {{startDate}}\n- End Date: {{endDate}}\n- Order Cutoff: {{cutoffDate}}\n- Expected Delivery: {{deliveryDate}}\n\nNumber of participants: {{participantCount}}\nFundraising goal: ${{goalAmount}}\n\nAttached are the order forms for your participants. Each seller should collect orders and payments, then submit totals to you by the cutoff date.\n\nTips for success:\n1. Distribute order forms at your next meeting\n2. Set individual seller goals\n3. Encourage sellers to share on social media\n4. Follow up mid-campaign to check progress\n\nGood luck with your fundraiser!\n\nPepperoni Rollers Team",
          description: "Sent when a campaign is activated",
          variables: "{{firstName}}, {{campaignName}}, {{startDate}}, {{endDate}}, {{cutoffDate}}, {{deliveryDate}}, {{participantCount}}, {{goalAmount}}",
          category: "campaign_kickoff",
          isActive: true
        },
        {
          name: "Order Confirmation Email",
          type: "email",
          subject: "Order Confirmed - {{orderNumber}}",
          content: "Dear {{firstName}},\n\nThank you for your order! Here are your order details:\n\nOrder Number: {{orderNumber}}\nOrganization: {{organizationName}}\nOrder Total: ${{orderTotal}}\n\nYour order has been received and will be processed shortly. You will receive another email when your order enters production.\n\nIf you have any questions about your order, please don't hesitate to contact us.\n\nThank you for choosing Pepperoni Rollers!\n\nBest regards,\nPepperoni Rollers Team",
          description: "Confirmation email sent after order submission",
          variables: "{{firstName}}, {{orderNumber}}, {{organizationName}}, {{orderTotal}}",
          category: "order_confirmation",
          isActive: true
        },
        {
          name: "Delivery Notification Email",
          type: "email",
          subject: "Your Pepperoni Rolls Are On The Way!",
          content: "Dear {{firstName}},\n\nExciting news! Your pepperoni roll order is scheduled for delivery.\n\nDelivery Details:\n- Date: {{deliveryDate}}\n- Time Window: {{timeWindow}}\n- Address: {{deliveryAddress}}\n- Driver: {{driverName}}\n\nPlease ensure someone is available to receive the delivery during this time. The driver will call 30 minutes before arrival.\n\nIf you need to reschedule, please contact us at least 24 hours in advance.\n\nWe hope you enjoy your pepperoni rolls!\n\nPepperoni Rollers Team",
          description: "Sent when delivery is scheduled",
          variables: "{{firstName}}, {{deliveryDate}}, {{timeWindow}}, {{deliveryAddress}}, {{driverName}}",
          category: "delivery_notification",
          isActive: true
        },
        {
          name: "Feedback Request Email",
          type: "email",
          subject: "How Was Your Fundraiser Experience?",
          content: "Dear {{firstName}},\n\nNow that your {{campaignName}} fundraiser is complete, we'd love to hear about your experience!\n\nYour feedback helps us improve and continue providing excellent service to organizations like {{organizationName}}.\n\nPlease take a moment to share your thoughts:\n- Product quality\n- Delivery experience\n- Overall satisfaction\n\nClick here to leave your feedback: [Feedback Link]\n\nThank you for choosing Pepperoni Rollers for your fundraising needs. We hope to work with you again!\n\nBest regards,\nPepperoni Rollers Team",
          description: "Sent after campaign completion to request feedback",
          variables: "{{firstName}}, {{campaignName}}, {{organizationName}}",
          category: "feedback_request",
          isActive: true
        },
        {
          name: "Order Reminder SMS",
          type: "sms",
          subject: null,
          content: "Hi {{firstName}}! Reminder: Your {{campaignName}} order deadline is {{cutoffDate}}. Submit your totals soon! - Pepperoni Rollers",
          description: "SMS reminder before order cutoff",
          variables: "{{firstName}}, {{campaignName}}, {{cutoffDate}}",
          category: "campaign_reminder",
          isActive: true
        },
        {
          name: "Delivery Day SMS",
          type: "sms",
          subject: null,
          content: "Hi {{firstName}}! Your pepperoni roll delivery is today between {{timeWindow}}. Driver will call 30 min before. - Pepperoni Rollers",
          description: "SMS notification on delivery day",
          variables: "{{firstName}}, {{timeWindow}}",
          category: "delivery_notification",
          isActive: true
        }
      ]);

      // Seed Products with specific IDs that match frontend sampleProducts
      const [prod1, prod2, prod3, prod4, prod5] = await db.insert(products).values([
        { id: "prod-1", name: "Classic Pepperoni Roll", description: "Our signature recipe - a perfect blend of pepperoni and cheese", sku: "PPR-001", unitPrice: "3.50", fundraiserPrice: "3.50", isActive: true },
        { id: "prod-2", name: "Cheese Lovers Roll", description: "Extra mozzarella for cheese enthusiasts", sku: "PPR-002", unitPrice: "3.50", fundraiserPrice: "3.50", isActive: true },
        { id: "prod-3", name: "Spicy Jalapeño Roll", description: "With a jalapeño kick for those who like it hot", sku: "PPR-003", unitPrice: "4.00", fundraiserPrice: "4.00", isActive: true },
        { id: "prod-4", name: "Supreme Roll", description: "Loaded with pepperoni, sausage, and extra cheese", sku: "PPR-004", unitPrice: "4.50", fundraiserPrice: "4.50", isActive: true },
        { id: "prod-5", name: "Party Pack (12 rolls)", description: "Perfect for gatherings - 12 classic rolls", sku: "PPR-PP12", unitPrice: "36.00", fundraiserPrice: "36.00", isActive: true },
      ]).returning();

      // Seed Organizations
      const orgs = await db.insert(organizations).values([
        { name: "Lincoln Elementary PTA", type: "School", address: "100 Lincoln Ave", city: "Morgantown", state: "WV", zipCode: "26505", phone: "(304) 555-0101", email: "pta@lincoln-elem.edu" },
        { name: "First Baptist Youth Group", type: "Church", address: "200 Faith Street", city: "Fairmont", state: "WV", zipCode: "26554", phone: "(304) 555-0102", email: "youth@firstbaptist.org" },
        { name: "Mountaineer Little League", type: "Sports Team", address: "300 Stadium Drive", city: "Clarksburg", state: "WV", zipCode: "26301", phone: "(304) 555-0103", email: "coach@mtrlittleleague.com" },
        { name: "Westview High Band Boosters", type: "School", address: "400 Education Blvd", city: "Bridgeport", state: "WV", zipCode: "26330", phone: "(304) 555-0104", email: "boosters@westviewband.org" },
        { name: "Community Volunteer Corps", type: "Nonprofit", address: "500 Main Street", city: "Grafton", state: "WV", zipCode: "26354", phone: "(304) 555-0105", email: "info@communitycorps.org" },
        { name: "Riverside Soccer Club", type: "Sports Team", address: "600 River Road", city: "Weston", state: "WV", zipCode: "26452", phone: "(304) 555-0106", email: "admin@riversidesoccer.net" },
        { name: "St. Mary's School", type: "School", address: "700 Church Lane", city: "Star City", state: "WV", zipCode: "26505", phone: "(304) 555-0107", email: "office@stmarysschool.edu" },
      ]).returning();

      // Seed Contacts (active)
      const contactData = await db.insert(contacts).values([
        { organizationId: orgs[5].id, firstName: "Tom", lastName: "Roberts", email: "tom.roberts@riversidesoccer.net", phone: "(304) 555-2106", role: "Coach", isPrimary: true, isActive: true, leadStatus: "new", leadSource: "Web Form", notes: "Interested in spring fundraiser" },
        { organizationId: orgs[6].id, firstName: "Linda", lastName: "Garcia", email: "linda.garcia@stmarysschool.edu", phone: "(304) 555-2107", role: "Administrator", isPrimary: true, isActive: true, leadStatus: "new", leadSource: "Referral", notes: "Referred by Lincoln Elementary" },
        { organizationId: orgs[4].id, firstName: "Robert", lastName: "Brown", email: "robert.brown@communitycorps.org", phone: "(304) 555-2105", role: "Director", isPrimary: true, isActive: true, leadStatus: "contacted", leadSource: "Phone", notes: "Called back, interested in fall campaign" },
        { organizationId: orgs[3].id, firstName: "Emily", lastName: "Davis", email: "emily.davis@westviewband.org", phone: "(304) 555-2104", role: "Parent/Volunteer", isPrimary: true, isActive: true, leadStatus: "qualified", leadSource: "Facebook", notes: "Band trip fundraiser, 60 participants" },
        { organizationId: orgs[0].id, firstName: "Sarah", lastName: "Johnson", email: "sarah.johnson@lincoln-elem.edu", phone: "(304) 555-2101", role: "Parent/Volunteer", isPrimary: true, isActive: true, leadStatus: "converted", leadSource: "Referral", notes: "Annual spring fundraiser coordinator" },
        { organizationId: orgs[1].id, firstName: "Michael", lastName: "Williams", email: "michael.williams@firstbaptist.org", phone: "(304) 555-2102", role: "Director", isPrimary: true, isActive: true, leadStatus: "converted", leadSource: "Google Search", notes: "Summer mission trip fundraiser" },
        { organizationId: orgs[2].id, firstName: "Jennifer", lastName: "Miller", email: "jennifer.miller@mtrlittleleague.com", phone: "(304) 555-2103", role: "Coach", isPrimary: true, isActive: true, leadStatus: "converted", leadSource: "Past Customer", notes: "Repeat customer - 3rd year" },
        // Inactive/past contacts
        { organizationId: orgs[0].id, firstName: "Martha", lastName: "Thompson", email: "martha.t@gmail.com", phone: "(304) 555-3001", role: "Former PTA President", isPrimary: false, isActive: false, leadStatus: "converted", leadSource: "Past Customer", notes: "Previous coordinator 2023-2024, moved to different school district" },
        { organizationId: orgs[2].id, firstName: "David", lastName: "Wilson", email: "dwilson@email.com", phone: "(304) 555-3002", role: "Assistant Coach", isPrimary: false, isActive: false, leadStatus: "lost", leadSource: "Referral", notes: "No longer with the team, contact declined further fundraisers" },
        { organizationId: orgs[1].id, firstName: "Patricia", lastName: "Anderson", email: "p.anderson@firstbaptist.org", phone: "(304) 555-3003", role: "Former Youth Director", isPrimary: false, isActive: false, leadStatus: "converted", leadSource: "Phone", notes: "Retired in 2024, excellent past relationship" },
      ]).returning();

      // Seed Campaigns
      const campaignData = await db.insert(campaigns).values([
        { organizationId: orgs[3].id, contactId: contactData[3].id, name: "Band Trip 2026", goalAmount: "5000.00", status: "pending", startDate: new Date("2026-02-01"), endDate: new Date("2026-02-28"), participantCount: 60, notes: "Fundraiser for Washington DC trip" },
        { organizationId: orgs[0].id, contactId: contactData[4].id, name: "Spring Fundraiser 2026", goalAmount: "3000.00", status: "active", startDate: new Date("2026-01-15"), endDate: new Date("2026-01-31"), cutoffDate: new Date("2026-01-28"), participantCount: 45, notes: "Annual PTA fundraiser" },
        { organizationId: orgs[1].id, contactId: contactData[5].id, name: "Mission Trip 2026", goalAmount: "4000.00", status: "collecting", startDate: new Date("2026-01-10"), endDate: new Date("2026-01-25"), cutoffDate: new Date("2026-01-22"), participantCount: 30, notes: "Summer mission trip funding" },
        { organizationId: orgs[2].id, contactId: contactData[6].id, name: "Equipment Fund 2026", goalAmount: "2500.00", status: "submitted", startDate: new Date("2026-01-01"), endDate: new Date("2026-01-15"), cutoffDate: new Date("2026-01-12"), expectedDeliveryDate: new Date("2026-01-25"), participantCount: 35, notes: "New equipment for spring season" },
        { organizationId: orgs[0].id, contactId: contactData[4].id, name: "Fall Fundraiser 2025", goalAmount: "2800.00", status: "production", startDate: new Date("2025-11-01"), endDate: new Date("2025-11-15"), cutoffDate: new Date("2025-11-12"), expectedDeliveryDate: new Date("2025-11-22"), participantCount: 42, notes: "Previous campaign - in production" },
        { organizationId: orgs[1].id, contactId: contactData[5].id, name: "Holiday Fundraiser 2025", goalAmount: "3500.00", status: "scheduled", startDate: new Date("2025-10-15"), endDate: new Date("2025-10-31"), expectedDeliveryDate: new Date("2025-11-10"), participantCount: 28, notes: "Holiday fundraiser - delivery scheduled" },
        { organizationId: orgs[2].id, contactId: contactData[6].id, name: "Summer Camp Fund 2025", goalAmount: "2000.00", status: "delivered", startDate: new Date("2025-09-01"), endDate: new Date("2025-09-15"), expectedDeliveryDate: new Date("2025-09-25"), participantCount: 32, notes: "Successful delivery completed" },
        { organizationId: orgs[0].id, contactId: contactData[4].id, name: "Spring Fundraiser 2025", goalAmount: "2500.00", status: "completed", startDate: new Date("2025-03-01"), endDate: new Date("2025-03-15"), expectedDeliveryDate: new Date("2025-03-25"), participantCount: 40, notes: "Successfully raised $2,847!" },
      ]).returning();

      // Seed Orders
      const orderData = await db.insert(orders).values([
        { campaignId: campaignData[0].id, orderNumber: "ORD-2026-001", status: "draft", subtotal: "0.00", tax: "0.00", total: "0.00", notes: "Pending order collection" },
        { campaignId: campaignData[1].id, orderNumber: "ORD-2026-002", status: "submitted", subtotal: "1250.00", tax: "75.00", total: "1325.00", submittedAt: new Date("2026-01-20"), notes: "Order submitted, awaiting payment" },
        { campaignId: campaignData[2].id, orderNumber: "ORD-2026-003", status: "submitted", subtotal: "980.00", tax: "58.80", total: "1038.80", submittedAt: new Date("2026-01-18"), notes: "Invoice sent" },
        { campaignId: campaignData[3].id, orderNumber: "ORD-2026-004", status: "paid", subtotal: "875.50", tax: "52.53", total: "928.03", submittedAt: new Date("2026-01-10"), notes: "Payment received" },
        { campaignId: campaignData[4].id, orderNumber: "ORD-2025-005", status: "in_production", subtotal: "1100.00", tax: "66.00", total: "1166.00", submittedAt: new Date("2025-11-08"), notes: "Production started 11/15" },
        { campaignId: campaignData[5].id, orderNumber: "ORD-2025-006", status: "ready", subtotal: "1450.00", tax: "87.00", total: "1537.00", submittedAt: new Date("2025-10-28"), notes: "Ready for delivery" },
        { campaignId: campaignData[6].id, orderNumber: "ORD-2025-007", status: "delivered", subtotal: "720.00", tax: "43.20", total: "763.20", submittedAt: new Date("2025-09-12"), notes: "Successfully delivered" },
        { campaignId: campaignData[7].id, orderNumber: "ORD-2025-008", status: "delivered", subtotal: "950.00", tax: "57.00", total: "1007.00", submittedAt: new Date("2025-03-12"), notes: "All done - great fundraiser!" },
      ]).returning();

      // Seed Order Line Items
      await db.insert(orderLineItems).values([
        { orderId: orderData[1].id, productId: prod1.id, quantity: 200, unitPrice: "3.50", lineTotal: "700.00", participantName: "Various" },
        { orderId: orderData[1].id, productId: prod2.id, quantity: 100, unitPrice: "3.50", lineTotal: "350.00", participantName: "Various" },
        { orderId: orderData[1].id, productId: prod3.id, quantity: 50, unitPrice: "4.00", lineTotal: "200.00", participantName: "Various" },
        { orderId: orderData[2].id, productId: prod1.id, quantity: 180, unitPrice: "3.50", lineTotal: "630.00", participantName: "Youth Group" },
        { orderId: orderData[2].id, productId: prod4.id, quantity: 50, unitPrice: "4.50", lineTotal: "225.00", participantName: "Youth Group" },
        { orderId: orderData[2].id, productId: prod5.id, quantity: 3, unitPrice: "36.00", lineTotal: "108.00", participantName: "Youth Group" },
        { orderId: orderData[3].id, productId: prod1.id, quantity: 150, unitPrice: "3.50", lineTotal: "525.00", participantName: "Team Players" },
        { orderId: orderData[3].id, productId: prod2.id, quantity: 75, unitPrice: "3.50", lineTotal: "262.50", participantName: "Team Players" },
        { orderId: orderData[3].id, productId: prod3.id, quantity: 22, unitPrice: "4.00", lineTotal: "88.00", participantName: "Team Players" },
        { orderId: orderData[4].id, productId: prod1.id, quantity: 220, unitPrice: "3.50", lineTotal: "770.00" },
        { orderId: orderData[4].id, productId: prod4.id, quantity: 60, unitPrice: "4.50", lineTotal: "270.00" },
        { orderId: orderData[4].id, productId: prod5.id, quantity: 2, unitPrice: "36.00", lineTotal: "72.00" },
        { orderId: orderData[5].id, productId: prod1.id, quantity: 280, unitPrice: "3.50", lineTotal: "980.00" },
        { orderId: orderData[5].id, productId: prod2.id, quantity: 100, unitPrice: "3.50", lineTotal: "350.00" },
        { orderId: orderData[5].id, productId: prod3.id, quantity: 30, unitPrice: "4.00", lineTotal: "120.00" },
        { orderId: orderData[6].id, productId: prod1.id, quantity: 120, unitPrice: "3.50", lineTotal: "420.00" },
        { orderId: orderData[6].id, productId: prod2.id, quantity: 60, unitPrice: "3.50", lineTotal: "210.00" },
        { orderId: orderData[6].id, productId: prod3.id, quantity: 25, unitPrice: "4.00", lineTotal: "100.00" },
      ]);

      // Seed Payments
      await db.insert(payments).values([
        { orderId: orderData[1].id, amount: "500.00", status: "partial", method: "check", referenceNumber: "CHK-4521", paidAt: new Date("2026-01-22"), notes: "Partial payment received" },
        { orderId: orderData[3].id, amount: "928.03", status: "paid", method: "check", referenceNumber: "CHK-4498", paidAt: new Date("2026-01-12"), notes: "Paid in full" },
        { orderId: orderData[4].id, amount: "1166.00", status: "paid", method: "card", referenceNumber: "TXN-78234", paidAt: new Date("2025-11-10"), notes: "Credit card payment" },
        { orderId: orderData[5].id, amount: "1537.00", status: "paid", method: "check", referenceNumber: "CHK-4412", paidAt: new Date("2025-11-02"), notes: "Full payment" },
        { orderId: orderData[6].id, amount: "763.20", status: "paid", method: "check", referenceNumber: "CHK-4356", paidAt: new Date("2025-09-18"), notes: "Paid" },
        { orderId: orderData[7].id, amount: "1007.00", status: "paid", method: "cash", paidAt: new Date("2025-03-18"), notes: "Cash payment at delivery" },
      ]);

      // Seed Deliveries
      const deliveryData = await db.insert(deliveries).values([
        { orderId: orderData[3].id, status: "scheduled", scheduledDate: new Date("2026-01-25"), scheduledTimeWindow: "10:00 AM - 12:00 PM", deliveryAddress: "300 Stadium Drive", deliveryCity: "Clarksburg", deliveryState: "WV", deliveryZip: "26301", notes: "Call 30 min before arrival" },
        { orderId: orderData[5].id, status: "scheduled", scheduledDate: new Date("2025-11-10"), scheduledTimeWindow: "2:00 PM - 4:00 PM", deliveryAddress: "200 Faith Street", deliveryCity: "Fairmont", deliveryState: "WV", deliveryZip: "26554", driverName: "Mike Johnson", driverPhone: "(304) 555-8001", notes: "Side entrance" },
        { orderId: orderData[4].id, status: "in_transit", scheduledDate: new Date("2025-11-22"), scheduledTimeWindow: "10:00 AM - 12:00 PM", deliveryAddress: "100 Lincoln Ave", deliveryCity: "Morgantown", deliveryState: "WV", deliveryZip: "26505", driverName: "Tom Smith", driverPhone: "(304) 555-8002", notes: "Driver en route" },
        { orderId: orderData[6].id, status: "delivered", scheduledDate: new Date("2025-09-25"), scheduledTimeWindow: "2:00 PM - 4:00 PM", deliveryAddress: "300 Stadium Drive", deliveryCity: "Clarksburg", deliveryState: "WV", deliveryZip: "26301", driverName: "Mike Johnson", actualDeliveryTime: new Date("2025-09-25T14:30:00"), signedBy: "Jennifer Miller", notes: "Delivered on time" },
        { orderId: orderData[7].id, status: "confirmed", scheduledDate: new Date("2025-03-25"), scheduledTimeWindow: "10:00 AM - 12:00 PM", deliveryAddress: "100 Lincoln Ave", deliveryCity: "Morgantown", deliveryState: "WV", deliveryZip: "26505", driverName: "Tom Smith", actualDeliveryTime: new Date("2025-03-25T10:45:00"), signedBy: "Sarah Johnson", notes: "Confirmed receipt - excellent feedback" },
      ]).returning();

      // Seed Feedback
      await db.insert(feedback).values([
        { campaignId: campaignData[6].id, contactId: contactData[6].id, rating: 5, productQuality: 5, deliveryExperience: 5, overallSatisfaction: 5, wouldRecommend: true, comments: "Amazing product! Kids loved selling them and customers raved about the taste.", followUpRequired: false },
        { campaignId: campaignData[7].id, contactId: contactData[4].id, rating: 5, productQuality: 5, deliveryExperience: 4, overallSatisfaction: 5, wouldRecommend: true, comments: "Great fundraiser! We exceeded our goal. Will definitely do this again.", followUpRequired: false },
        { campaignId: campaignData[6].id, contactId: contactData[6].id, rating: 4, productQuality: 5, deliveryExperience: 4, overallSatisfaction: 4, wouldRecommend: true, comments: "Good experience overall. Product was excellent.", issues: "Delivery was 15 minutes late", followUpRequired: false },
        { campaignId: campaignData[7].id, contactId: contactData[4].id, rating: 3, productQuality: 4, deliveryExperience: 2, overallSatisfaction: 3, wouldRecommend: true, comments: "Product was good but we had some delivery confusion.", issues: "Wrong address initially, had to redirect", followUpRequired: true },
      ]);

      // Seed Communication Log
      await db.insert(communicationLog).values([
        { contactId: contactData[0].id, campaignId: null, type: "email", direction: "inbound", subject: "Fundraiser Inquiry", content: "Hi, I'm interested in learning more about your pepperoni roll fundraiser for our soccer club." },
        { contactId: contactData[1].id, campaignId: null, type: "phone", direction: "inbound", subject: "Initial Call", content: "Called to inquire about fundraising options for school." },
        { contactId: contactData[2].id, campaignId: null, type: "phone", direction: "outbound", subject: "Follow-up Call", content: "Called back to discuss fall campaign options. Interested in 50+ participants." },
        { contactId: contactData[3].id, campaignId: campaignData[0].id, type: "email", direction: "outbound", subject: "Campaign Details", content: "Sent detailed proposal for Band Trip 2026 fundraiser." },
        { contactId: contactData[4].id, campaignId: campaignData[1].id, type: "email", direction: "outbound", subject: "Order Forms Sent", content: "Distributed order forms to all 45 participating families." },
        { contactId: contactData[5].id, campaignId: campaignData[2].id, type: "phone", direction: "inbound", subject: "Order Update", content: "Called to add 10 more orders before cutoff." },
        { contactId: contactData[6].id, campaignId: campaignData[3].id, type: "email", direction: "outbound", subject: "Delivery Confirmation", content: "Confirmed delivery date and time window for January 25th." },
      ]);

      console.log("Base data seeded. Now seeding comprehensive demo data...");
      
      // Seed comprehensive demo data with 100+ organizations, campaigns, orders, etc.
      await seedDemoData();

      console.log("Database seeded successfully with comprehensive demo data!");
      res.json({ 
        success: true, 
        message: "Comprehensive demo data loaded! 100+ organizations, 200+ contacts, 120 campaigns, and related orders, deliveries, payments, and feedback - spanning January 2025 through July 2026." 
      });
    } catch (error) {
      console.error("Error seeding database:", error);
      res.status(500).json({ error: "Failed to seed database" });
    }
  });

  // Schedule API endpoint - returns orders and deliveries for calendar/kanban views
  app.get("/api/schedule", async (req: Request, res: Response) => {
    try {
      // Get all orders with their campaign and organization data
      const allOrders = await db.select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        subtotal: orders.subtotal,
        total: orders.total,
        submittedAt: orders.submittedAt,
        createdAt: orders.createdAt,
        campaignId: orders.campaignId,
        campaignName: campaigns.name,
        organizationId: campaigns.organizationId,
        organizationName: organizations.name,
        expectedDeliveryDate: campaigns.expectedDeliveryDate,
      })
      .from(orders)
      .leftJoin(campaigns, eq(orders.campaignId, campaigns.id))
      .leftJoin(organizations, eq(campaigns.organizationId, organizations.id))
      .where(
        and(
          ne(orders.status, 'archived'),
          ne(orders.status, 'cancelled')
        )
      );
      
      // Get all deliveries with their order data
      const allDeliveries = await db.select({
        id: deliveries.id,
        orderId: deliveries.orderId,
        status: deliveries.status,
        scheduledDate: deliveries.scheduledDate,
        scheduledTimeWindow: deliveries.scheduledTimeWindow,
        deliveryAddress: deliveries.deliveryAddress,
        deliveryCity: deliveries.deliveryCity,
        deliveryState: deliveries.deliveryState,
        driverName: deliveries.driverName,
        driverPhone: deliveries.driverPhone,
        actualDeliveryTime: deliveries.actualDeliveryTime,
        signedBy: deliveries.signedBy,
        notes: deliveries.notes,
        orderNumber: orders.orderNumber,
        orderTotal: orders.total,
        campaignName: campaigns.name,
        organizationName: organizations.name,
      })
      .from(deliveries)
      .leftJoin(orders, eq(deliveries.orderId, orders.id))
      .leftJoin(campaigns, eq(orders.campaignId, campaigns.id))
      .leftJoin(organizations, eq(campaigns.organizationId, organizations.id));
      
      res.json({
        orders: allOrders,
        deliveries: allDeliveries,
      });
    } catch (error) {
      console.error("Error fetching schedule:", error);
      res.status(500).json({ error: "Failed to fetch schedule data" });
    }
  });
  
  // Update delivery date and time (for calendar drag-drop)
  app.put("/api/schedule/delivery/:id/reschedule", async (req: Request, res: Response) => {
    try {
      const { scheduledDate, scheduledTimeWindow } = req.body;
      if (!scheduledDate) {
        return res.status(400).json({ error: "scheduledDate is required" });
      }
      
      const updateData: { scheduledDate: Date; updatedAt: Date; scheduledTimeWindow?: string } = { 
        scheduledDate: new Date(scheduledDate), 
        updatedAt: new Date() 
      };
      
      // Also update the time window if provided
      if (scheduledTimeWindow !== undefined) {
        updateData.scheduledTimeWindow = scheduledTimeWindow;
      }
      
      const updated = await db.update(deliveries)
        .set(updateData)
        .where(eq(deliveries.id, req.params.id))
        .returning();
        
      if (updated.length === 0) {
        return res.status(404).json({ error: "Delivery not found" });
      }
      
      res.json(updated[0]);
    } catch (error) {
      console.error("Error rescheduling delivery:", error);
      res.status(500).json({ error: "Failed to reschedule delivery" });
    }
  });
  
  // Update order status (for kanban drag-drop)
  app.put("/api/schedule/order/:id/status", async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ error: "status is required" });
      }
      
      const updated = await db.update(orders)
        .set({ status, updatedAt: new Date() })
        .where(eq(orders.id, req.params.id))
        .returning();
        
      if (updated.length === 0) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      res.json(updated[0]);
    } catch (error) {
      console.error("Error updating order status:", error);
      res.status(500).json({ error: "Failed to update order status" });
    }
  });
  
  // Update delivery status (for kanban drag-drop)
  app.put("/api/schedule/delivery/:id/status", async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ error: "status is required" });
      }
      
      const updated = await db.update(deliveries)
        .set({ status, updatedAt: new Date() })
        .where(eq(deliveries.id, req.params.id))
        .returning();
        
      if (updated.length === 0) {
        return res.status(404).json({ error: "Delivery not found" });
      }
      
      res.json(updated[0]);
    } catch (error) {
      console.error("Error updating delivery status:", error);
      res.status(500).json({ error: "Failed to update delivery status" });
    }
  });

  // Unified Timeline API - returns all campaigns with computed milestone dates
  app.get("/api/timeline/campaigns", async (req: Request, res: Response) => {
    try {
      // Get all active campaigns with delivery dates
      const allCampaigns = await db.select({
        id: campaigns.id,
        name: campaigns.name,
        status: campaigns.status,
        startDate: campaigns.startDate,
        endDate: campaigns.endDate,
        expectedDeliveryDate: campaigns.expectedDeliveryDate,
        organizationId: campaigns.organizationId,
        organizationName: organizations.name,
        contactId: campaigns.contactId,
      })
      .from(campaigns)
      .leftJoin(organizations, eq(campaigns.organizationId, organizations.id))
      .where(ne(campaigns.status, 'completed'));
      
      // Get the default lead time template with milestones
      const defaultTemplate = await storage.getDefaultLeadTimeTemplate();
      let templateMilestones: any[] = [];
      
      if (defaultTemplate) {
        templateMilestones = await storage.getMilestonesByTemplate(defaultTemplate.id);
      }
      
      // Compute absolute milestone dates for each campaign
      const campaignsWithMilestones = allCampaigns
        .filter(campaign => campaign.expectedDeliveryDate) // Only campaigns with delivery dates
        .map(campaign => {
          const deliveryDate = new Date(campaign.expectedDeliveryDate!);
          
          // Compute absolute dates for each milestone
          const milestones = templateMilestones.map(milestone => {
            const milestoneDate = new Date(deliveryDate);
            milestoneDate.setDate(milestoneDate.getDate() + milestone.offsetDays);
            
            return {
              id: milestone.id,
              type: milestone.milestoneType,
              label: milestone.customLabel || formatMilestoneType(milestone.milestoneType),
              date: milestoneDate.toISOString(),
              offsetDays: milestone.offsetDays,
              color: milestone.color,
              isRequired: milestone.isRequired,
            };
          });
          
          // Add delivery date as a milestone
          milestones.push({
            id: `delivery-${campaign.id}`,
            type: 'delivery_date',
            label: 'Delivery Date',
            date: deliveryDate.toISOString(),
            offsetDays: 0,
            color: '#dc2626', // Red for delivery
            isRequired: true,
          });
          
          // Sort milestones by date
          milestones.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          
          return {
            id: campaign.id,
            name: campaign.name,
            status: campaign.status,
            organizationName: campaign.organizationName,
            deliveryDate: campaign.expectedDeliveryDate,
            milestones,
          };
        });
      
      res.json({
        campaigns: campaignsWithMilestones,
        today: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error fetching timeline campaigns:", error);
      res.status(500).json({ error: "Failed to fetch timeline data" });
    }
  });

  // Configuration endpoints
  app.get("/api/config", async (req: Request, res: Response) => {
    try {
      const config = await configService.get();
      res.json(config);
    } catch (error) {
      console.error("Error loading config:", error);
      res.status(500).json({ error: "Failed to load configuration" });
    }
  });

  app.get("/api/config/:section", async (req: Request, res: Response) => {
    try {
      const section = req.params.section as keyof typeof appConfigSchema.shape;
      const config = await configService.get();
      
      if (!(section in config)) {
        return res.status(404).json({ error: `Config section '${section}' not found` });
      }
      
      res.json(config[section as keyof typeof config]);
    } catch (error) {
      console.error("Error loading config section:", error);
      res.status(500).json({ error: "Failed to load configuration section" });
    }
  });

  app.put("/api/config", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }
      if (user.role !== "admin") {
        return res.status(403).json({ error: "Admin access required" });
      }

      const validation = configService.validate(req.body);
      if (!validation.valid) {
        return res.status(400).json({ error: "Invalid configuration", details: validation.errors });
      }

      const updatedConfig = await configService.save(req.body, user.username);
      res.json(updatedConfig);
    } catch (error) {
      console.error("Error saving config:", error);
      res.status(500).json({ error: "Failed to save configuration" });
    }
  });

  app.put("/api/config/:section", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }
      if (user.role !== "admin") {
        return res.status(403).json({ error: "Admin access required" });
      }

      const section = req.params.section;
      const config = await configService.get();
      
      if (!(section in config)) {
        return res.status(404).json({ error: `Config section '${section}' not found` });
      }

      const updatedConfig = await configService.updateSection(
        section as keyof typeof config,
        req.body,
        user.username
      );
      
      res.json(updatedConfig[section as keyof typeof config]);
    } catch (error) {
      console.error("Error saving config section:", error);
      res.status(500).json({ error: "Failed to save configuration section" });
    }
  });

  app.post("/api/config/validate", async (req: Request, res: Response) => {
    try {
      const validation = configService.validate(req.body);
      res.json(validation);
    } catch (error) {
      res.status(500).json({ error: "Validation failed" });
    }
  });

  app.post("/api/config/reload", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }
      if (user.role !== "admin") {
        return res.status(403).json({ error: "Admin access required" });
      }

      configService.clearCache();
      const config = await configService.load(true);
      res.json({ message: "Configuration reloaded", version: config.version });
    } catch (error) {
      console.error("Error reloading config:", error);
      res.status(500).json({ error: "Failed to reload configuration" });
    }
  });

  // GitHub integration endpoints
  app.get("/api/github/user", async (req: Request, res: Response) => {
    try {
      const { getGitHubUser } = await import("./github-client");
      const user = await getGitHubUser();
      res.json(user);
    } catch (error: any) {
      console.error("Error fetching GitHub user:", error);
      if (error.message === 'GitHub not connected') {
        res.status(401).json({ error: "GitHub not connected", connected: false });
      } else {
        res.status(500).json({ error: "Failed to fetch GitHub user" });
      }
    }
  });

  app.get("/api/github/repos", async (req: Request, res: Response) => {
    try {
      const { listRepositories } = await import("./github-client");
      const repos = await listRepositories();
      res.json(repos);
    } catch (error: any) {
      console.error("Error fetching GitHub repos:", error);
      res.status(500).json({ error: "Failed to fetch repositories" });
    }
  });

  app.post("/api/github/repos", async (req: Request, res: Response) => {
    try {
      const { name, description, isPrivate } = req.body;
      if (!name) {
        return res.status(400).json({ error: "Repository name is required" });
      }
      const { createRepository } = await import("./github-client");
      const repo = await createRepository(name, description, isPrivate !== false);
      res.json(repo);
    } catch (error: any) {
      console.error("Error creating GitHub repo:", error);
      res.status(500).json({ error: error.message || "Failed to create repository" });
    }
  });

  app.post("/api/github/push", async (req: Request, res: Response) => {
    try {
      const { repoName, createNew, isPrivate, description } = req.body;
      const { getGitHubUser, createRepository, repositoryExists } = await import("./github-client");
      const { exec } = await import("child_process");
      const { promisify } = await import("util");
      const execAsync = promisify(exec);
      
      const user = await getGitHubUser();
      const username = user.login;
      
      let targetRepo = repoName || "pepperoni-rollers-fundraising";
      
      // Create repo if requested
      if (createNew) {
        const exists = await repositoryExists(username, targetRepo);
        if (!exists) {
          await createRepository(targetRepo, description || "Pepperoni Rollers Fundraising Management System", isPrivate !== false);
        }
      }
      
      // Get access token for git operations
      const { getGitHubClient } = await import("./github-client");
      const octokit = await getGitHubClient();
      const { data: tokenData } = await octokit.request('GET /user');
      
      // Configure git and push
      const repoUrl = `https://github.com/${username}/${targetRepo}.git`;
      
      try {
        // Check if git is initialized
        await execAsync("git rev-parse --git-dir");
      } catch {
        // Initialize git if not already
        await execAsync("git init");
      }
      
      // Add all files and commit
      await execAsync("git add -A");
      try {
        await execAsync('git commit -m "Save from Replit"');
      } catch {
        // No changes to commit is fine
      }
      
      // Set remote and push
      try {
        await execAsync(`git remote remove origin`);
      } catch {
        // Remote may not exist
      }
      await execAsync(`git remote add origin ${repoUrl}`);
      
      // Push using GitHub CLI or token
      await execAsync(`git push -u origin main --force`);
      
      res.json({ 
        success: true, 
        message: `Code pushed to ${repoUrl}`,
        repoUrl: `https://github.com/${username}/${targetRepo}`
      });
    } catch (error: any) {
      console.error("Error pushing to GitHub:", error);
      res.status(500).json({ error: error.message || "Failed to push to GitHub" });
    }
  });

  app.get("/api/github/status", async (req: Request, res: Response) => {
    try {
      const { getGitHubUser } = await import("./github-client");
      const user = await getGitHubUser();
      res.json({ connected: true, username: user.login });
    } catch (error) {
      res.json({ connected: false });
    }
  });

  // Gmail integration endpoints
  app.get("/api/gmail/inbox", async (req: Request, res: Response) => {
    try {
      const { getInboxMessages } = await import("./gmail");
      const maxResults = parseInt(req.query.maxResults as string) || 20;
      const messages = await getInboxMessages(maxResults);
      res.json(messages);
    } catch (error: any) {
      console.error("Error fetching Gmail inbox:", error);
      if (error.message === 'Gmail not connected') {
        res.status(401).json({ error: "Gmail not connected", connected: false });
      } else {
        res.status(500).json({ error: "Failed to fetch emails" });
      }
    }
  });

  app.get("/api/gmail/status", async (req: Request, res: Response) => {
    try {
      const { checkGmailConnection } = await import("./gmail");
      const connected = await checkGmailConnection();
      res.json({ connected });
    } catch (error) {
      res.json({ connected: false });
    }
  });

  return httpServer;
}
