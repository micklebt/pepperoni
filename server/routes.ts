import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { db } from "./db";
import { eq, and, ne, sql, inArray, desc, asc, isNull, isNotNull, gt, or } from "drizzle-orm";
import { 
  organizations, contacts, products, campaigns, salespeople,
  orders, orderLineItems, deliveries, payments, feedback, communicationLog,
  communicationTemplates, users, formSubmissions, orderGroups, orderGroupLineItems,
  intakeSubmissionNotes, shortUrls, orderCollectionSaves,
  insertLeadTimeTemplateSchema, insertLeadTimeMilestoneSchema,
  insertFormSubmissionSchema, insertIntakeSubmissionNoteSchema, insertShortUrlSchema,
  type User
} from "../shared/schema";
import { z } from "zod";
import crypto from "crypto";
import { seedDemoData } from "./seed-demo-data";
import { configService } from "./config-service";
import { appConfigSchema } from "@shared/config";
import { triggerWebhook } from "./webhook-service";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { 
  isWithinBusinessHours, 
  getAfterHoursMessage, 
  checkKeywordTriggers,
  scheduleInactivityFollowUp,
  cancelPendingFollowUpsForContact
} from "./sms-automation-service";

declare module "express-serve-static-core" {
  interface Request {
    currentUser?: User;
  }
}

const PBKDF2_ITERATIONS = 120_000;
const PBKDF2_KEY_LENGTH = 32;
const PBKDF2_DIGEST = "sha256";

// Security: use a modern salted password hash and support legacy hashes for upgrade-on-login.
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto
    .pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST)
    .toString("hex");
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`;
}

function verifyPassword(
  password: string,
  storedHash: string
): { valid: boolean; needsUpgrade: boolean } {
  if (storedHash.startsWith("pbkdf2$")) {
    const [_, iterationsRaw, salt, hash] = storedHash.split("$");
    const iterations = Number(iterationsRaw);
    if (!iterations || !salt || !hash) {
      return { valid: false, needsUpgrade: false };
    }
    const computed = crypto
      .pbkdf2Sync(password, salt, iterations, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST)
      .toString("hex");
    const storedBuffer = Buffer.from(hash, "hex");
    const computedBuffer = Buffer.from(computed, "hex");
    if (storedBuffer.length !== computedBuffer.length) {
      return { valid: false, needsUpgrade: false };
    }
    const valid = crypto.timingSafeEqual(storedBuffer, computedBuffer);
    return { valid, needsUpgrade: false };
  }

  // Legacy SHA-256 hashes (and plain text fallbacks) are upgraded after login.
  const legacyHash = crypto.createHash("sha256").update(password).digest("hex");
  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    return { valid: legacyHash === storedHash, needsUpgrade: legacyHash === storedHash };
  }

  return { valid: storedHash === password, needsUpgrade: storedHash === password };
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

// Helper function to get tax config from YAML configuration
async function getTaxConfigForState(stateCode: string): Promise<{ rate: number; required: boolean }> {
  try {
    const config = await configService.get();
    const taxRules = config.taxes?.rules || [];
    const stateRule = taxRules.find(r => r.stateCode === stateCode);
    if (stateRule) {
      return { rate: stateRule.rate, required: stateRule.isRequired };
    }
    // Default for unknown states
    return { rate: 0, required: false };
  } catch (error) {
    console.error("[tax] Error loading tax config, using defaults:", error);
    // Fallback to safe defaults if config fails
    return { rate: 0, required: false };
  }
}

// Helper function to get business rules from config
async function getBusinessRules() {
  try {
    const config = await configService.get();
    return config.businessRules || {
      profitMarginPercent: 40,
      minimumOrderAmount: 50,
      maximumOrderAmount: 10000,
      defaultDeliveryLeadDays: 14,
      orderDeadlineLeadDays: 7,
      paymentTermsDays: 30,
      allowPartialPayments: true,
      requireSignatureOnDelivery: false,
    };
  } catch (error) {
    console.error("[config] Error loading business rules:", error);
    return {
      profitMarginPercent: 40,
      minimumOrderAmount: 50,
      maximumOrderAmount: 10000,
      defaultDeliveryLeadDays: 14,
      orderDeadlineLeadDays: 7,
      paymentTermsDays: 30,
      allowPartialPayments: true,
      requireSignatureOnDelivery: false,
    };
  }
}

// Helper function to get delivery fees from config
async function getDeliveryFees() {
  try {
    const config = await configService.get();
    return config.deliveryFees || {
      defaultTripFee: 25,
      mileageRatePerMile: 0.58,
      freeDeliveryThreshold: 500,
    };
  } catch (error) {
    console.error("[config] Error loading delivery fees:", error);
    return {
      defaultTripFee: 25,
      mileageRatePerMile: 0.58,
      freeDeliveryThreshold: 500,
    };
  }
}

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
  salespersonId: z.string().optional().nullable(),
}).partial();

const insertCampaignSchema = z.object({
  organizationId: z.string().min(1, "Organization is required"),
  contactId: z.string().optional().nullable(),
  salespersonId: z.string().optional().nullable(),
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
  salespersonId: z.string().optional().nullable(),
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

const insertSalespersonSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email().optional().nullable(),
  phone: z.string().optional().nullable(),
  territory: z.string().optional().nullable(),
  commissionRate: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  notes: z.string().optional().nullable(),
});

const updateSalespersonSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  email: z.string().email().optional().nullable(),
  phone: z.string().optional().nullable(),
  territory: z.string().optional().nullable(),
  commissionRate: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  notes: z.string().optional().nullable(),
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
  isHtml: z.boolean().optional().default(false),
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
  isHtml: z.boolean().optional(),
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

// Validation: constrain schedule status updates to known workflow values.
const scheduleOrderStatusSchema = z.object({
  status: z.enum(['draft', 'submitted', 'invoiced', 'paid', 'in_production', 'ready', 'delivered', 'cancelled', 'archived']),
});

// Validation: constrain delivery status updates to known workflow values.
const scheduleDeliveryStatusSchema = z.object({
  status: z.enum(["scheduled", "in_transit", "delivered", "confirmed", "issue_reported"]),
});

// Validation: ensure reschedules include a date and optional time window.
const rescheduleDeliverySchema = z.object({
  scheduledDate: z.string().min(1, "scheduledDate is required"),
  scheduledTimeWindow: z.string().optional().nullable(),
});

// Validation: keep lead time templates and milestones within expected shapes.
const leadTimeTemplateSchema = insertLeadTimeTemplateSchema.extend({
  milestones: z.array(insertLeadTimeMilestoneSchema.omit({ templateId: true })).optional(),
});

const updateLeadTimeTemplateSchema = leadTimeTemplateSchema.partial();

const leadTimeMilestoneSchema = insertLeadTimeMilestoneSchema.omit({ templateId: true });
const updateLeadTimeMilestoneSchema = leadTimeMilestoneSchema.partial();

function isPublicApiRoute(req: Request): boolean {
  const { method, path } = req;
  return (
    (method === "POST" && path === "/api/auth/login") ||
    (method === "POST" && path === "/api/auth/logout") ||
    (method === "GET" && path === "/api/auth/me") ||
    (method === "POST" && path === "/api/leads") ||
    (method === "POST" && path === "/api/orders") ||
    (method === "POST" && path === "/api/feedback") ||
    (method === "GET" && path === "/api/products") ||
    (method === "GET" && path === "/api/health/products") ||
    (method === "POST" && path === "/api/intake/submit") ||
    // Token-based public endpoints for intake form reopening/editing
    (method === "GET" && path.startsWith("/api/intake/token/")) ||
    (method === "PATCH" && path.startsWith("/api/intake/token/")) ||
    // Order collection public endpoints
    (method === "GET" && path.startsWith("/api/order-collection/")) ||
    (method === "POST" && path.startsWith("/api/order-collection/")) ||
    (method === "PATCH" && path.startsWith("/api/order-collection/"))
  );
}

async function requireAuthenticatedUser(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const user = await storage.getUser(req.session.userId);
  if (!user || user.isActive === false) {
    req.session.destroy(() => {});
    return res.status(401).json({ error: "User not found or inactive" });
  }

  req.currentUser = user;
  res.locals.currentUser = user;
  return next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = req.currentUser ?? res.locals.currentUser;
  if (!user || user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  return next();
}

// Ensure base products exist (idempotent - safe to call on every startup)
// Products are sourced from app-config.yaml as the single source of truth
async function ensureBaseProducts(): Promise<void> {
  try {
    // Load products from config file (single source of truth)
    const config = await configService.get();
    const configProducts = config.products || [];
    
    if (configProducts.length === 0) {
      console.log("[startup] No products defined in config, skipping product seeding");
      return;
    }
    
    // Transform config products to database format
    const baseProducts = configProducts.map(p => ({
      id: p.id,
      name: p.name,
      description: p.description || "",
      sku: `PPR-${p.id.replace("prod-", "").padStart(2, "0")}`,
      unitPrice: String(p.pricePerUnit),
      fundraiserPrice: String(p.pricePerUnit),
      isActive: p.isActive !== false,
    }));
    
    // Check which products already exist
    const existingProducts = await db.select({ id: products.id }).from(products);
    const existingIds = new Set(existingProducts.map(p => p.id));
    
    // Filter to only missing products
    const missingProducts = baseProducts.filter(p => !existingIds.has(p.id));
    
    if (missingProducts.length > 0) {
      await db.insert(products).values(missingProducts);
      console.log(`[startup] Seeded ${missingProducts.length} missing products from config: ${missingProducts.map(p => p.id).join(', ')}`);
    } else {
      console.log(`[startup] All ${baseProducts.length} base products already exist`);
    }
  } catch (error) {
    console.error("[startup] Error ensuring base products:", error);
    // Don't throw - allow server to start even if this fails
  }
}

// Configure multer for handling multipart/form-data (used by SendGrid Inbound Parse)
const sendGridInboundUpload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB limit for email attachments
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);
  
  // Ensure base products exist before serving any requests
  await ensureBaseProducts();
  
  // Health check and product seeding endpoint (for production debugging)
  // Uses app-config.yaml as single source of truth for product definitions
  app.get("/api/health/products", async (req: Request, res: Response) => {
    try {
      // Load expected products from config
      const config = await configService.get();
      const configProducts = config.products || [];
      const expectedIds = configProducts.map(p => p.id);
      
      const existingProducts = await db.select({ id: products.id, name: products.name, sku: products.sku }).from(products);
      const existingIds = new Set(existingProducts.map(p => p.id));
      
      // Check if all config products exist in database
      const hasAllProducts = expectedIds.every(id => existingIds.has(id));
      
      if (hasAllProducts) {
        res.json({ 
          status: "ok", 
          message: `All ${expectedIds.length} products from config exist in database`, 
          expectedIds,
          products: existingProducts 
        });
        return;
      }
      
      // Some products missing - seed them from config
      const requiredProducts = configProducts.map(p => ({
        id: p.id,
        name: p.name,
        description: p.description || "",
        sku: `PPR-${p.id.replace("prod-", "").padStart(2, "0")}-FIX`,
        unitPrice: String(p.pricePerUnit),
        fundraiserPrice: String(p.pricePerUnit),
        isActive: p.isActive !== false,
      }));
      
      // Only add products that don't already exist
      const missingProducts = requiredProducts.filter(p => !existingIds.has(p.id));
      
      if (missingProducts.length > 0) {
        await db.insert(products).values(missingProducts);
        console.log(`[health] Added ${missingProducts.length} products from config`);
      }
      
      const updatedProducts = await db.select({ id: products.id, name: products.name }).from(products);
      res.json({ 
        status: "fixed", 
        message: `Added ${missingProducts.length} missing products from config. Old products kept for existing orders.`,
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

      if (!user) {
        return res.status(401).json({ error: "Invalid username or password" });
      }

      const passwordCheck = verifyPassword(password, user.password);
      if (!passwordCheck.valid) {
        return res.status(401).json({ error: "Invalid username or password" });
      }

      if (!user.isActive) {
        return res.status(401).json({ error: "Account is disabled" });
      }

      req.session.userId = user.id;

      // Security: upgrade legacy hashes on successful login without forcing a reset.
      const loginUpdates: { lastLoginAt: Date; password?: string } = {
        lastLoginAt: new Date(),
      };
      if (passwordCheck.needsUpgrade) {
        loginUpdates.password = hashPassword(password);
      }
      await storage.updateUser(user.id, loginUpdates);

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
      
      // Trigger newCustomer webhook (fire and forget)
      triggerWebhook('newCustomer', {
        organizationId: organization.id,
        organizationName: organization.name,
        contactId: contact.id,
        contactName: `${contact.firstName} ${contact.lastName}`,
        contactEmail: contact.email,
        leadSource: data.leadSource || "Web Form",
        createdAt: new Date().toISOString(),
      }).catch(err => console.error("Webhook trigger failed:", err));
      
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
      
      // Validate order amount against configured limits
      const config = await configService.get();
      const minimumOrderAmount = config?.businessRules?.minimumOrderAmount ?? 0;
      const maximumOrderAmount = config?.businessRules?.maximumOrderAmount ?? Infinity;
      
      if (minimumOrderAmount > 0 && subtotalNum < minimumOrderAmount) {
        return res.status(400).json({ 
          error: "Order minimum not met",
          message: `Order subtotal must be at least $${minimumOrderAmount.toFixed(2)}. Current subtotal: $${subtotalNum.toFixed(2)}.`
        });
      }
      
      if (maximumOrderAmount < Infinity && subtotalNum > maximumOrderAmount) {
        return res.status(400).json({ 
          error: "Order exceeds maximum",
          message: `Order subtotal cannot exceed $${maximumOrderAmount.toFixed(2)}. Current subtotal: $${subtotalNum.toFixed(2)}. Please contact us for large orders.`
        });
      }
      
      // Calculate tax based on state (from YAML config)
      const stateConfig = await getTaxConfigForState(data.deliveryState);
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
        scheduledTimeWindow: data.timeWindow || "9:00 AM - 10:00 AM",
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
      const campaignOrders = await storage.getOrdersByCampaign(campaignId);
      
      // Include line items for each order
      const ordersWithItems = await Promise.all(
        campaignOrders.map(async (order) => {
          const lineItems = await storage.getOrderLineItems(order.id);
          return { ...order, lineItems };
        })
      );
      
      res.json(ordersWithItems);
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
      const salespeople = await storage.getSalespeople();

      // Create lookup maps
      const orgMap = new Map(organizations.map(o => [o.id, o]));
      const salespersonMap = new Map(salespeople.map(s => [s.id, s]));

      const leads = contacts.map(contact => {
        const org = contact.organizationId ? orgMap.get(contact.organizationId) : null;
        const salesperson = (contact as any).salespersonId ? salespersonMap.get((contact as any).salespersonId) : null;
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
          salespersonId: (contact as any).salespersonId || null,
          salespersonName: salesperson ? `${salesperson.firstName} ${salesperson.lastName}` : null,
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
      const salespeople = await storage.getSalespeople();

      // Create lookup maps
      const orgMap = new Map(organizations.map(o => [o.id, o]));
      const contactMap = new Map(contacts.map(c => [c.id, c]));
      const salespersonMap = new Map(salespeople.map(s => [s.id, s]));
      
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
        const salesperson = campaign.salespersonId ? salespersonMap.get(campaign.salespersonId) : null;
        const orderTotal = orderTotalsByCampaign.get(campaign.id) || 0;

        return {
          id: campaign.id,
          name: campaign.name,
          organizationName: org?.name || "Unknown",
          organizationCity: org?.city || null,
          organizationState: org?.state || null,
          contactId: campaign.contactId || null,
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
          flagged: campaign.flagged || false,
          flagReason: campaign.flagReason || null,
          salespersonId: campaign.salespersonId || null,
          salespersonName: salesperson ? `${salesperson.firstName} ${salesperson.lastName}` : null,
          isActive: campaign.isActive !== false,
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

  app.post("/api/organizations", async (req: Request, res: Response) => {
    try {
      const { name, type, address, city, state, zipCode, phone, email, notes } = req.body;
      
      if (!name) {
        return res.status(400).json({ error: "Organization name is required" });
      }

      const organization = await storage.createOrganization({
        name,
        type: type || undefined,
        address: address || undefined,
        city: city || undefined,
        state: state || undefined,
        zipCode: zipCode || undefined,
        phone: phone || undefined,
        email: email || undefined,
        notes: notes || undefined,
      });
      
      res.status(201).json(organization);
    } catch (error) {
      console.error("Error creating organization:", error);
      res.status(500).json({ error: "Failed to create organization" });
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

  app.post("/api/contacts", async (req: Request, res: Response) => {
    try {
      const { firstName, lastName, email, phone, organizationId, organizationName, role, leadStatus, leadSource, notes } = req.body;
      
      if (!firstName || !lastName) {
        return res.status(400).json({ error: "First name and last name are required" });
      }

      // Handle organization: use provided ID, or create new org from name
      let finalOrganizationId = organizationId;
      if (!finalOrganizationId && organizationName) {
        // Create a new organization with the provided name
        const newOrg = await storage.createOrganization({
          name: organizationName,
          isActive: true,
        });
        finalOrganizationId = newOrg.id;
      }

      const contact = await storage.createContact({
        firstName,
        lastName,
        email: email || undefined,
        phone: phone || undefined,
        organizationId: finalOrganizationId || undefined,
        role: role || undefined,
        leadStatus: leadStatus || "new",
        leadSource: leadSource || "sms",
        notes: notes || undefined,
        isActive: true,
      });
      
      res.status(201).json(contact);
    } catch (error) {
      console.error("Error creating contact:", error);
      res.status(500).json({ error: "Failed to create contact" });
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
      // Note: salespersonId is handled separately to allow explicit null assignment
      const contactData: Record<string, any> = {
        ...parseResult.data,
        phone: parseResult.data.phone ?? undefined,
        organizationId: parseResult.data.organizationId ?? undefined,
        role: parseResult.data.role ?? undefined,
        leadSource: parseResult.data.leadSource ?? undefined,
        notes: parseResult.data.notes ?? undefined,
      };
      // Handle salespersonId explicitly - allow null to unassign
      if ('salespersonId' in parseResult.data) {
        contactData.salespersonId = parseResult.data.salespersonId;
      }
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

  // Bulk archive contacts
  app.post("/api/contacts/bulk-archive", async (req: Request, res: Response) => {
    try {
      const { contactIds } = req.body;
      if (!Array.isArray(contactIds) || contactIds.length === 0) {
        return res.status(400).json({ error: "contactIds array is required" });
      }
      
      let archivedCount = 0;
      for (const id of contactIds) {
        const updated = await storage.updateContact(id, { isActive: false });
        if (updated) archivedCount++;
      }
      
      res.json({ success: true, archivedCount });
    } catch (error) {
      console.error("Error bulk archiving contacts:", error);
      res.status(500).json({ error: "Failed to bulk archive contacts" });
    }
  });

  // Campaigns CRUD routes
  // Specific routes must come before parameterized routes
  
  // Bulk archive campaigns
  app.post("/api/campaigns/bulk-archive", async (req: Request, res: Response) => {
    try {
      const { campaignIds } = req.body;
      if (!Array.isArray(campaignIds) || campaignIds.length === 0) {
        return res.status(400).json({ error: "campaignIds array is required" });
      }
      
      let archivedCount = 0;
      for (const id of campaignIds) {
        const updated = await storage.updateCampaign(id, { isActive: false });
        if (updated) archivedCount++;
      }
      
      res.json({ success: true, archivedCount });
    } catch (error) {
      console.error("Error bulk archiving campaigns:", error);
      res.status(500).json({ error: "Failed to bulk archive campaigns" });
    }
  });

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
      // Sanitize empty string fields before validation
      const sanitizedBody = { ...req.body };
      
      // Handle optional ID fields that should be null not empty string
      const optionalIdFields = ['salespersonId'];
      optionalIdFields.forEach(field => {
        if (sanitizedBody[field] === '' || sanitizedBody[field] === 'none') {
          delete sanitizedBody[field];
        }
      });
      
      // Handle numeric fields
      const numericFields = ['goalAmount', 'participantCount', 'profitPercentage'];
      numericFields.forEach(field => {
        if (sanitizedBody[field] === '' || sanitizedBody[field] === null) {
          delete sanitizedBody[field];
        } else if (typeof sanitizedBody[field] === 'string' && !isNaN(Number(sanitizedBody[field]))) {
          sanitizedBody[field] = Number(sanitizedBody[field]);
        }
      });
      
      const parseResult = insertCampaignSchema.safeParse(sanitizedBody);
      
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
      
      // Trigger newCampaign webhook (fire and forget)
      triggerWebhook('newCampaign', {
        campaignId: campaign.id,
        campaignName: campaign.name,
        organizationId: campaign.organizationId,
        startDate: campaign.startDate,
        endDate: campaign.endDate,
        expectedDeliveryDate: campaign.expectedDeliveryDate,
        createdAt: new Date().toISOString(),
      }).catch(err => console.error("Webhook trigger failed:", err));
      
      res.status(201).json(campaign);
    } catch (error) {
      console.error("Error creating campaign:", error);
      res.status(500).json({ error: "Failed to create campaign" });
    }
  });

  app.put("/api/campaigns/:id", async (req: Request, res: Response) => {
    try {
      // Sanitize empty string fields before validation
      const sanitizedBody = { ...req.body };
      
      // Handle optional ID fields that should be null not empty string
      const optionalIdFields = ['salespersonId'];
      optionalIdFields.forEach(field => {
        if (sanitizedBody[field] === '' || sanitizedBody[field] === 'none') {
          sanitizedBody[field] = null;
        }
      });
      
      // Handle numeric fields
      const numericFields = ['goalAmount', 'participantCount', 'profitPercentage'];
      numericFields.forEach(field => {
        if (sanitizedBody[field] === '' || sanitizedBody[field] === null) {
          delete sanitizedBody[field];
        } else if (typeof sanitizedBody[field] === 'string' && !isNaN(Number(sanitizedBody[field]))) {
          sanitizedBody[field] = Number(sanitizedBody[field]);
        }
      });
      
      const parseResult = updateCampaignSchema.safeParse(sanitizedBody);
      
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

  // Campaign flag toggle endpoint
  app.put("/api/campaigns/:id/flag", async (req: Request, res: Response) => {
    try {
      const { flagged, flagReason } = req.body;
      
      const updated = await storage.updateCampaign(req.params.id, { 
        flagged: flagged ?? true,
        flagReason: flagReason || null,
      });
      
      if (!updated) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error flagging campaign:", error);
      res.status(500).json({ error: "Failed to flag campaign" });
    }
  });

  // Send flyer webhook to Make.com
  app.post("/api/campaigns/:id/send-flyer-webhook", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const webhookUrl = process.env.MAKE_WEBHOOK_URL;
      if (!webhookUrl) {
        return res.status(400).json({ error: "Make.com webhook URL not configured. Please set the MAKE_WEBHOOK_URL environment variable." });
      }

      const campaignId = req.params.id;
      
      const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId));
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }

      let organization = null;
      if (campaign.organizationId) {
        const [org] = await db.select().from(organizations).where(eq(organizations.id, campaign.organizationId));
        organization = org || null;
      }

      let primaryContact = null;
      if (campaign.contactId) {
        const [contact] = await db.select().from(contacts).where(eq(contacts.id, campaign.contactId));
        primaryContact = contact || null;
      }

      const user = await storage.getUser(req.session.userId);

      const payload = {
        organization: organization ? {
          id: organization.id,
          name: organization.name,
          type: organization.type,
          address: organization.address,
          city: organization.city,
          state: organization.state,
          zipCode: organization.zipCode,
          phone: organization.phone,
          email: organization.email,
          website: organization.website,
          notes: organization.notes,
          createdAt: organization.createdAt,
          updatedAt: organization.updatedAt,
        } : null,
        campaign: {
          id: campaign.id,
          organizationId: campaign.organizationId,
          contactId: campaign.contactId,
          salespersonId: campaign.salespersonId,
          name: campaign.name,
          goalAmount: campaign.goalAmount,
          status: campaign.status,
          startDate: campaign.startDate,
          endDate: campaign.endDate,
          cutoffDate: campaign.cutoffDate,
          expectedDeliveryDate: campaign.expectedDeliveryDate,
          participantCount: campaign.participantCount,
          notes: campaign.notes,
          flagged: campaign.flagged,
          flagReason: campaign.flagReason,
          assignedTo: campaign.assignedTo,
          createdAt: campaign.createdAt,
          updatedAt: campaign.updatedAt,
        },
        primaryContact: primaryContact ? {
          id: primaryContact.id,
          organizationId: primaryContact.organizationId,
          firstName: primaryContact.firstName,
          lastName: primaryContact.lastName,
          email: primaryContact.email,
          phone: primaryContact.phone,
          role: primaryContact.role,
          isPrimary: primaryContact.isPrimary,
        } : null,
        webhookMeta: {
          triggeredAt: new Date().toISOString(),
          triggeredBy: user?.username || req.session.userId,
          source: "pepperoni-rollers-lite",
        },
      };

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        console.error(`Flyer webhook failed: ${response.status} ${response.statusText}`);
        return res.status(500).json({ error: `Webhook request failed: ${response.status}` });
      }

      console.log(`Flyer webhook sent successfully for campaign ${campaignId}`);
      res.json({ success: true, message: "Flyer data sent to Make.com" });
    } catch (error) {
      console.error("Error sending flyer webhook:", error);
      res.status(500).json({ error: "Failed to send flyer webhook" });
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
        
        // Calculate tax based on state using config
        const stateConfig = await getTaxConfigForState(data.deliveryState);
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
      const contactId = req.params.contactId;
      
      // Get the contact to find their phone number
      const contact = await storage.getContact(contactId);
      
      // Get communications linked by contactId
      const linkedCommunications = await storage.getCommunicationsByContact(contactId);
      
      // If contact has a phone number, also get any orphaned messages from/to that number
      if (contact?.phone) {
        const contactDigits = contact.phone.replace(/[^\d]/g, '');
        const contact10Digit = contactDigits.length >= 10 
          ? contactDigits.slice(-10) 
          : contactDigits;
        
        // Get all SMS communications that might match by phone number
        const allSms = await db
          .select()
          .from(communicationLog)
          .where(
            and(
              eq(communicationLog.type, "sms"),
              isNull(communicationLog.contactId) // Only orphaned messages
            )
          );
        
        // Find matches by phone number (from or to)
        const phoneMatches = allSms.filter(msg => {
          const checkNumber = (num: string | null) => {
            if (!num) return false;
            const digits = num.replace(/[^\d]/g, '');
            const normalized = digits.length >= 10 ? digits.slice(-10) : digits;
            return normalized === contact10Digit;
          };
          return checkNumber(msg.fromPhoneNumber) || checkNumber(msg.toPhoneNumber);
        });
        
        // Link orphaned messages to this contact for future queries
        for (const orphanedMsg of phoneMatches) {
          await db.update(communicationLog)
            .set({ 
              contactId: contactId,
              organizationId: contact.organizationId
            })
            .where(eq(communicationLog.id, orphanedMsg.id));
        }
        
        // Combine and deduplicate by ID
        const allComms = [...linkedCommunications, ...phoneMatches];
        const uniqueById = new Map();
        allComms.forEach(c => uniqueById.set(c.id, c));
        const combined = Array.from(uniqueById.values());
        
        // Sort by date descending
        combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        
        res.json(combined);
      } else {
        res.json(linkedCommunications);
      }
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

  // Consolidated inbox - all communications needing attention (SMS + Email)
  app.get("/api/communications/inbox", async (req: Request, res: Response) => {
    try {
      const { type, limit = '50' } = req.query;
      
      // Build query conditions - inbound messages not resolved
      const conditions = [
        eq(communicationLog.direction, 'inbound'),
        eq(communicationLog.isResolved, false),
      ];
      if (type && type !== 'all') {
        conditions.push(eq(communicationLog.type, type as string));
      }
      
      // Get communications needing reply (inbound, not resolved)
      const unreadComms = await db
        .select({
          id: communicationLog.id,
          type: communicationLog.type,
          direction: communicationLog.direction,
          subject: communicationLog.subject,
          content: communicationLog.content,
          snippet: communicationLog.snippet,
          fromPhoneNumber: communicationLog.fromPhoneNumber,
          fromEmail: communicationLog.fromEmail,
          toPhoneNumber: communicationLog.toPhoneNumber,
          toEmails: communicationLog.toEmails,
          createdAt: communicationLog.createdAt,
          contactId: communicationLog.contactId,
          campaignId: communicationLog.campaignId,
          organizationId: communicationLog.organizationId,
          isResolved: communicationLog.isResolved,
          deliveryStatus: communicationLog.deliveryStatus,
          provider: communicationLog.provider,
          threadId: communicationLog.threadId,
        })
        .from(communicationLog)
        .where(and(...conditions))
        .orderBy(desc(communicationLog.createdAt))
        .limit(parseInt(limit as string));
      
      // Enrich with contact/campaign info
      const enrichedComms = await Promise.all(unreadComms.map(async (comm) => {
        let contactName = null;
        let organizationName = null;
        let campaignName = null;
        
        if (comm.contactId) {
          const [contact] = await db.select({
            firstName: contacts.firstName,
            lastName: contacts.lastName,
          }).from(contacts).where(eq(contacts.id, comm.contactId)).limit(1);
          if (contact) {
            contactName = `${contact.firstName} ${contact.lastName}`.trim();
          }
        }
        
        if (comm.organizationId) {
          const [org] = await db.select({
            name: organizations.name,
          }).from(organizations).where(eq(organizations.id, comm.organizationId)).limit(1);
          if (org) {
            organizationName = org.name;
          }
        }
        
        if (comm.campaignId) {
          const [camp] = await db.select({
            name: campaigns.name,
          }).from(campaigns).where(eq(campaigns.id, comm.campaignId)).limit(1);
          if (camp) {
            campaignName = camp.name;
          }
        }
        
        return {
          ...comm,
          contactName,
          organizationName,
          campaignName,
          needsReply: !comm.isResolved, // Derived field for backwards compatibility
        };
      }));
      
      // Get counts by type
      const smsCount = enrichedComms.filter(c => c.type === 'sms').length;
      const emailCount = enrichedComms.filter(c => c.type === 'email').length;
      
      res.json({
        items: enrichedComms,
        counts: {
          total: enrichedComms.length,
          sms: smsCount,
          email: emailCount,
        },
      });
    } catch (error) {
      console.error("Error fetching consolidated inbox:", error);
      res.status(500).json({ error: "Failed to fetch inbox" });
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

  // Add/update attachments on a communication log entry
  app.patch("/api/communications/:id/attachments", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { attachments } = req.body; // Array of {name, path, size, contentType}
      
      if (!Array.isArray(attachments)) {
        return res.status(400).json({ error: "Attachments must be an array" });
      }
      
      // Validate attachment structure
      for (const att of attachments) {
        if (!att.name || !att.path) {
          return res.status(400).json({ error: "Each attachment must have name and path" });
        }
      }
      
      // Get existing communication
      const existing = await db.select().from(communicationLog).where(eq(communicationLog.id, id)).limit(1);
      if (existing.length === 0) {
        return res.status(404).json({ error: "Communication not found" });
      }
      
      // Parse existing attachments and merge with new ones
      let existingAttachments: any[] = [];
      if (existing[0].attachments) {
        try {
          existingAttachments = JSON.parse(existing[0].attachments);
        } catch (e) {
          existingAttachments = [];
        }
      }
      
      const mergedAttachments = [...existingAttachments, ...attachments];
      
      // Update the record
      const [updated] = await db
        .update(communicationLog)
        .set({ attachments: JSON.stringify(mergedAttachments) })
        .where(eq(communicationLog.id, id))
        .returning();
      
      res.json({ 
        ...updated,
        attachments: mergedAttachments
      });
    } catch (error) {
      console.error("Error adding attachments:", error);
      res.status(500).json({ error: "Failed to add attachments" });
    }
  });

  // SMS Inbox - shows all inbound SMS with reply status
  app.get("/api/sms-inbox", async (req: Request, res: Response) => {
    try {
      // Get all inbound SMS messages with contact info
      const inboundMessages = await db.select({
        id: communicationLog.id,
        contactId: communicationLog.contactId,
        campaignId: communicationLog.campaignId,
        organizationId: communicationLog.organizationId,
        content: communicationLog.content,
        fromPhoneNumber: communicationLog.fromPhoneNumber,
        isResolved: communicationLog.isResolved,
        createdAt: communicationLog.createdAt,
        contactFirstName: contacts.firstName,
        contactLastName: contacts.lastName,
        contactPhone: contacts.phone,
        organizationName: organizations.name,
      })
      .from(communicationLog)
      .leftJoin(contacts, eq(communicationLog.contactId, contacts.id))
      .leftJoin(organizations, eq(communicationLog.organizationId, organizations.id))
      .where(
        and(
          eq(communicationLog.type, 'sms'),
          eq(communicationLog.direction, 'inbound')
        )
      )
      .orderBy(desc(communicationLog.createdAt))
      .limit(100);

      // For each inbound message, check if there's a reply after it
      const messagesWithStatus = await Promise.all(
        inboundMessages.map(async (msg) => {
          // If already resolved, no reply needed
          if (msg.isResolved) {
            return { ...msg, hasReply: false, needsReply: false };
          }

          if (!msg.contactId) {
            return { ...msg, hasReply: false, needsReply: true };
          }

          // Check for outbound SMS to this contact after this message
          const replies = await db.select({ id: communicationLog.id })
            .from(communicationLog)
            .where(
              and(
                eq(communicationLog.contactId, msg.contactId),
                eq(communicationLog.type, 'sms'),
                eq(communicationLog.direction, 'outbound'),
                gt(communicationLog.createdAt, msg.createdAt!)
              )
            )
            .limit(1);

          const hasReply = replies.length > 0;
          return { ...msg, hasReply, needsReply: !hasReply };
        })
      );

      // Count messages needing replies
      const needsReplyCount = messagesWithStatus.filter(m => m.needsReply).length;

      res.json({ 
        messages: messagesWithStatus,
        needsReplyCount 
      });
    } catch (error) {
      console.error("Error fetching SMS inbox:", error);
      res.status(500).json({ error: "Failed to fetch SMS inbox" });
    }
  });

  // Mark SMS message as resolved (no reply needed)
  app.patch("/api/sms-inbox/:id/resolve", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { isResolved } = req.body;

      await db.update(communicationLog)
        .set({ isResolved: isResolved ?? true })
        .where(eq(communicationLog.id, id));

      res.json({ success: true });
    } catch (error) {
      console.error("Error resolving SMS message:", error);
      res.status(500).json({ error: "Failed to resolve message" });
    }
  });

  // Link orphan SMS message to a contact
  app.patch("/api/sms-inbox/:id/link", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { contactId } = req.body;

      if (!contactId) {
        return res.status(400).json({ error: "contactId is required" });
      }

      // Get the contact to retrieve organizationId
      const contact = await storage.getContact(contactId);
      if (!contact) {
        return res.status(404).json({ error: "Contact not found" });
      }

      // Update the message with contact and organization info
      await db.update(communicationLog)
        .set({ 
          contactId,
          organizationId: contact.organizationId
        })
        .where(eq(communicationLog.id, id));

      res.json({ success: true, contactId, organizationId: contact.organizationId });
    } catch (error) {
      console.error("Error linking SMS message to contact:", error);
      res.status(500).json({ error: "Failed to link message to contact" });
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

  // Salespeople CRUD routes
  app.get("/api/salespeople", async (req: Request, res: Response) => {
    try {
      const salespeople = await storage.getSalespeople();
      res.json(salespeople);
    } catch (error) {
      console.error("Error fetching salespeople:", error);
      res.status(500).json({ error: "Failed to fetch salespeople" });
    }
  });

  app.get("/api/salespeople/active", async (req: Request, res: Response) => {
    try {
      const salespeople = await storage.getActiveSalespeople();
      res.json(salespeople);
    } catch (error) {
      console.error("Error fetching active salespeople:", error);
      res.status(500).json({ error: "Failed to fetch active salespeople" });
    }
  });

  app.get("/api/salespeople/:id", async (req: Request, res: Response) => {
    try {
      const salesperson = await storage.getSalesperson(req.params.id);
      if (!salesperson) {
        return res.status(404).json({ error: "Salesperson not found" });
      }
      res.json(salesperson);
    } catch (error) {
      console.error("Error fetching salesperson:", error);
      res.status(500).json({ error: "Failed to fetch salesperson" });
    }
  });

  app.post("/api/salespeople", async (req: Request, res: Response) => {
    try {
      const parseResult = insertSalespersonSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: "Validation failed", details: parseResult.error.flatten() });
      }
      const salesperson = await storage.createSalesperson(parseResult.data);
      res.status(201).json(salesperson);
    } catch (error) {
      console.error("Error creating salesperson:", error);
      res.status(500).json({ error: "Failed to create salesperson" });
    }
  });

  app.put("/api/salespeople/:id", async (req: Request, res: Response) => {
    try {
      const parseResult = updateSalespersonSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: "Validation failed", details: parseResult.error.flatten() });
      }
      const updated = await storage.updateSalesperson(req.params.id, parseResult.data);
      if (!updated) {
        return res.status(404).json({ error: "Salesperson not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error updating salesperson:", error);
      res.status(500).json({ error: "Failed to update salesperson" });
    }
  });

  app.delete("/api/salespeople/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteSalesperson(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Salesperson not found" });
      }
      res.json({ success: true, message: "Salesperson deleted" });
    } catch (error) {
      console.error("Error deleting salesperson:", error);
      res.status(500).json({ error: "Failed to delete salesperson" });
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

  // Campaign Milestones routes (per-campaign date overrides)
  app.get("/api/campaigns/:campaignId/milestones", async (req: Request, res: Response) => {
    try {
      const milestones = await storage.getCampaignMilestones(req.params.campaignId);
      res.json(milestones);
    } catch (error) {
      console.error("Error fetching campaign milestones:", error);
      res.status(500).json({ error: "Failed to fetch campaign milestones" });
    }
  });

  app.post("/api/campaigns/:campaignId/milestones", async (req: Request, res: Response) => {
    try {
      const { milestones } = req.body;
      if (!Array.isArray(milestones)) {
        return res.status(400).json({ error: "milestones must be an array" });
      }
      const result = await storage.upsertCampaignMilestones(req.params.campaignId, milestones);
      res.json(result);
    } catch (error) {
      console.error("Error saving campaign milestones:", error);
      res.status(500).json({ error: "Failed to save campaign milestones" });
    }
  });

  app.patch("/api/campaigns/:campaignId/milestones/:milestoneId", async (req: Request, res: Response) => {
    try {
      const updated = await storage.updateCampaignMilestone(req.params.milestoneId, req.body);
      if (!updated) {
        return res.status(404).json({ error: "Milestone not found" });
      }
      res.json(updated);
    } catch (error) {
      console.error("Error updating campaign milestone:", error);
      res.status(500).json({ error: "Failed to update campaign milestone" });
    }
  });

  app.delete("/api/campaigns/:campaignId/milestones/:milestoneId", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteCampaignMilestone(req.params.milestoneId);
      if (!deleted) {
        return res.status(404).json({ error: "Milestone not found" });
      }
      res.json({ success: true, message: "Milestone deleted" });
    } catch (error) {
      console.error("Error deleting campaign milestone:", error);
      res.status(500).json({ error: "Failed to delete campaign milestone" });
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
        salespersonId: campaigns.salespersonId,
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
        deliveryType: deliveries.deliveryType,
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
        campaignId: orders.campaignId,
        campaignName: campaigns.name,
        organizationName: organizations.name,
        salespersonId: campaigns.salespersonId,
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
      
      // Trigger deliveryDateChange webhook (fire and forget)
      const delivery = updated[0];
      triggerWebhook('deliveryDateChange', {
        deliveryId: delivery.id,
        orderId: delivery.orderId,
        previousDate: req.body.previousDate || null,
        newDate: delivery.scheduledDate,
        scheduledTimeWindow: delivery.scheduledTimeWindow,
        updatedAt: new Date().toISOString(),
      }).catch(err => console.error("Webhook trigger failed:", err));
      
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
  
  // Update delivery type (delivery vs pickup)
  app.put("/api/schedule/delivery/:id/type", async (req: Request, res: Response) => {
    try {
      const { deliveryType } = req.body;
      if (!deliveryType || !['delivery', 'pickup'].includes(deliveryType)) {
        return res.status(400).json({ error: "deliveryType must be 'delivery' or 'pickup'" });
      }
      
      const updated = await db.update(deliveries)
        .set({ deliveryType, updatedAt: new Date() })
        .where(eq(deliveries.id, req.params.id))
        .returning();
        
      if (updated.length === 0) {
        return res.status(404).json({ error: "Delivery not found" });
      }
      
      res.json(updated[0]);
    } catch (error) {
      console.error("Error updating delivery type:", error);
      res.status(500).json({ error: "Failed to update delivery type" });
    }
  });

  // Unified Timeline API - returns all campaigns with computed milestone dates
  app.get("/api/timeline/campaigns", async (req: Request, res: Response) => {
    try {
      const salespersonId = req.query.salespersonId as string | undefined;
      
      // Build where conditions
      const whereConditions = [ne(campaigns.status, 'completed')];
      if (salespersonId) {
        whereConditions.push(eq(campaigns.salespersonId, salespersonId));
      }
      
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
        salespersonId: campaigns.salespersonId,
      })
      .from(campaigns)
      .leftJoin(organizations, eq(campaigns.organizationId, organizations.id))
      .where(and(...whereConditions));
      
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

  // ==========================================
  // Customer Intake Form Submission Endpoints
  // ==========================================

  // Rate limiting store for intake form submissions (IP -> timestamp array)
  const intakeRateLimitStore = new Map<string, number[]>();
  const INTAKE_RATE_LIMIT_WINDOW = 60 * 60 * 1000; // 1 hour
  const INTAKE_RATE_LIMIT_MAX = 5; // max 5 submissions per hour per IP
  const MIN_FORM_TIME_MS = 10000; // minimum 10 seconds to fill form (bot detection)

  // Intake form submission endpoint (handles both public and staff submissions)
  app.post("/api/intake/submit", async (req: Request, res: Response) => {
    try {
      // Check if this is a staff submission (authenticated user)
      // Source is determined server-side by authentication status, not client-provided value
      const isStaffSubmission = !!req.session.userId;
      
      // === SPAM PROTECTION (skip for staff submissions) ===
      if (!isStaffSubmission) {
        // 1. Honeypot check - if filled, it's a bot
        if (req.body._honeypot && req.body._honeypot.length > 0) {
          console.log("[SPAM] Honeypot triggered from IP:", req.ip);
          // Return fake success to fool the bot
          return res.status(201).json({ 
            success: true,
            message: "Your intake form has been submitted successfully."
          });
        }
        
        // 2. Time-based check - forms submitted too fast are likely bots
        const formLoadTime = req.body._formLoadTime;
        const submitTime = req.body._submitTime;
        if (formLoadTime && submitTime) {
          const timeTaken = submitTime - formLoadTime;
          if (timeTaken < MIN_FORM_TIME_MS) {
            console.log("[SPAM] Form submitted too fast:", timeTaken, "ms from IP:", req.ip);
            // Return fake success to fool the bot
            return res.status(201).json({ 
              success: true,
              message: "Your intake form has been submitted successfully."
            });
          }
        }
        
        // 3. Rate limiting by IP
        const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
        const now = Date.now();
        
        // Clean old entries and get recent submissions
        const recentSubmissions = (intakeRateLimitStore.get(clientIp) || [])
          .filter(timestamp => now - timestamp < INTAKE_RATE_LIMIT_WINDOW);
        
        if (recentSubmissions.length >= INTAKE_RATE_LIMIT_MAX) {
          console.log("[SPAM] Rate limit exceeded for IP:", clientIp);
          return res.status(429).json({ 
            error: "Too many submissions. Please try again later."
          });
        }
        
        // Record this submission
        recentSubmissions.push(now);
        intakeRateLimitStore.set(clientIp, recentSubmissions);
      }
      // === SPAM PROTECTION END ===
      
      // Remove spam protection fields from data before validation
      const { _honeypot, _formLoadTime, _submitTime, ...formData } = req.body;
      
      // Generate unique token for this submission
      const token = crypto.randomBytes(32).toString('hex');
      
      // Determine source and submitted by user (server-side only, ignore client-provided values)
      // Only mark as staff if user is authenticated - prevents spoofing
      const isAuthenticatedStaff = !!req.session.userId;
      const source = isAuthenticatedStaff ? 'staff' : 'public';
      const submittedByUserId = isAuthenticatedStaff ? req.session.userId : null;
      
      // Validate the submission data
      const parseResult = insertFormSubmissionSchema.safeParse({
        ...formData,
        token,
        status: 'pending',
        source,
        submittedByUserId,
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Invalid submission data", 
          details: parseResult.error.flatten() 
        });
      }
      
      // Insert the submission
      const [submission] = await db.insert(formSubmissions).values({
        ...parseResult.data,
        preferredStartDate: parseResult.data.preferredStartDate 
          ? new Date(parseResult.data.preferredStartDate) 
          : null,
      }).returning();
      
      res.status(201).json({ 
        success: true,
        message: "Your intake form has been submitted successfully. Our team will review it and contact you soon.",
        submission: {
          id: submission.id,
          token: submission.token,
          organizationName: submission.organizationName,
          submittedAt: submission.submittedAt,
        }
      });
    } catch (error) {
      console.error("Error submitting intake form:", error);
      res.status(500).json({ error: "Failed to submit intake form" });
    }
  });

  // Public endpoint - get submission by token (to reopen/repopulate form)
  app.get("/api/intake/token/:token", async (req: Request, res: Response) => {
    try {
      const [submission] = await db.select().from(formSubmissions)
        .where(eq(formSubmissions.token, req.params.token));
      
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }
      
      res.json(submission);
    } catch (error) {
      console.error("Error fetching submission by token:", error);
      res.status(500).json({ error: "Failed to fetch submission" });
    }
  });

  // Public endpoint - update submission by token (edit before approval)
  app.patch("/api/intake/token/:token", async (req: Request, res: Response) => {
    try {
      const [existing] = await db.select().from(formSubmissions)
        .where(eq(formSubmissions.token, req.params.token));
      
      if (!existing) {
        return res.status(404).json({ error: "Submission not found" });
      }
      
      // Only allow editing pending or needs_review submissions
      if (existing.status !== 'pending' && existing.status !== 'needs_review') {
        return res.status(400).json({ error: "Submission cannot be edited after it has been approved or rejected" });
      }
      
      // Remove spam protection fields and validate
      const { _honeypot, _formLoadTime, _submitTime, ...formData } = req.body;
      
      const [updated] = await db.update(formSubmissions)
        .set({
          ...formData,
          preferredStartDate: formData.preferredStartDate 
            ? new Date(formData.preferredStartDate) 
            : null,
          updatedAt: new Date(),
        })
        .where(eq(formSubmissions.token, req.params.token))
        .returning();
      
      res.json({ 
        success: true,
        message: "Your submission has been updated successfully.",
        submission: {
          id: updated.id,
          token: updated.token,
          organizationName: updated.organizationName,
          submittedAt: updated.submittedAt,
        }
      });
    } catch (error) {
      console.error("Error updating submission by token:", error);
      res.status(500).json({ error: "Failed to update submission" });
    }
  });

  // Get all submissions (admin/ops only)
  app.get("/api/intake/submissions", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const statusFilter = req.query.status as string | undefined;
      
      let submissions;
      if (statusFilter && ['pending', 'approved', 'rejected', 'needs_review'].includes(statusFilter)) {
        submissions = await db.select().from(formSubmissions)
          .where(eq(formSubmissions.status, statusFilter as any))
          .orderBy(formSubmissions.submittedAt);
      } else {
        submissions = await db.select().from(formSubmissions)
          .orderBy(formSubmissions.submittedAt);
      }
      
      // Return in descending order (newest first)
      res.json(submissions.reverse());
    } catch (error) {
      console.error("Error fetching submissions:", error);
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  // Get single submission details
  app.get("/api/intake/submissions/:id", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const [submission] = await db.select().from(formSubmissions)
        .where(eq(formSubmissions.id, req.params.id));
      
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }
      
      res.json(submission);
    } catch (error) {
      console.error("Error fetching submission:", error);
      res.status(500).json({ error: "Failed to fetch submission" });
    }
  });

  // Approve submission and create entities
  app.put("/api/intake/submissions/:id/approve", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const [submission] = await db.select().from(formSubmissions)
        .where(eq(formSubmissions.id, req.params.id));
      
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }
      
      if (submission.status === 'approved') {
        return res.status(400).json({ error: "Submission already approved" });
      }

      // Create organization
      const [org] = await db.insert(organizations).values({
        name: submission.organizationName,
        city: submission.city || undefined,
        state: submission.state || undefined,
        zipCode: submission.zipCode || undefined,
        address: submission.deliveryAddress || undefined,
        notes: submission.additionalNotes || undefined,
      }).returning();

      // Create primary contact
      const [primaryContact] = await db.insert(contacts).values({
        organizationId: org.id,
        firstName: submission.primaryContactFirstName,
        lastName: submission.primaryContactLastName,
        email: submission.primaryContactEmail,
        phone: submission.primaryContactPhone || undefined,
        isPrimary: true,
        leadSource: submission.leadSource || 'intake_form',
        leadStatus: 'qualified',
      }).returning();

      // Create secondary contact if provided
      let secondaryContact = null;
      if (submission.secondaryContactFirstName && submission.secondaryContactEmail) {
        [secondaryContact] = await db.insert(contacts).values({
          organizationId: org.id,
          firstName: submission.secondaryContactFirstName,
          lastName: submission.secondaryContactLastName || 'Contact',
          email: submission.secondaryContactEmail,
          phone: submission.secondaryContactPhone || undefined,
          isPrimary: false,
          leadSource: submission.leadSource || 'intake_form',
        }).returning();
      }

      // Optionally create a campaign if requested in body
      let campaign = null;
      if (req.body.createCampaign !== false) {
        [campaign] = await db.insert(campaigns).values({
          organizationId: org.id,
          contactId: primaryContact.id,
          name: `${submission.organizationName} Fundraiser`,
          goalAmount: submission.fundraisingGoal || undefined,
          status: 'pending',
          startDate: submission.preferredStartDate || undefined,
          participantCount: submission.participantCount || undefined,
          notes: `Sale length: ${submission.saleLengthPreference || 'Not specified'}. ${submission.reasonForFundraiser ? 'Reason: ' + submission.reasonForFundraiser : ''}`,
        }).returning();
      }

      // Update submission with approval info
      const [updatedSubmission] = await db.update(formSubmissions)
        .set({
          status: 'approved',
          reviewedBy: user.id,
          reviewedAt: new Date(),
          reviewNotes: req.body.reviewNotes || null,
          createdOrganizationId: org.id,
          createdContactId: primaryContact.id,
          createdCampaignId: campaign?.id || null,
          updatedAt: new Date(),
        })
        .where(eq(formSubmissions.id, req.params.id))
        .returning();

      res.json({
        success: true,
        message: "Submission approved and entities created",
        submission: updatedSubmission,
        organization: org,
        primaryContact,
        secondaryContact,
        campaign,
      });
    } catch (error) {
      console.error("Error approving submission:", error);
      res.status(500).json({ error: "Failed to approve submission" });
    }
  });

  // Reject submission
  app.put("/api/intake/submissions/:id/reject", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const [submission] = await db.select().from(formSubmissions)
        .where(eq(formSubmissions.id, req.params.id));
      
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }

      const [updatedSubmission] = await db.update(formSubmissions)
        .set({
          status: 'rejected',
          reviewedBy: user.id,
          reviewedAt: new Date(),
          reviewNotes: req.body.reviewNotes || null,
          updatedAt: new Date(),
        })
        .where(eq(formSubmissions.id, req.params.id))
        .returning();

      res.json({
        success: true,
        message: "Submission rejected",
        submission: updatedSubmission,
      });
    } catch (error) {
      console.error("Error rejecting submission:", error);
      res.status(500).json({ error: "Failed to reject submission" });
    }
  });

  // Flag for review
  app.put("/api/intake/submissions/:id/needs-review", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const [submission] = await db.select().from(formSubmissions)
        .where(eq(formSubmissions.id, req.params.id));
      
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }

      const [updatedSubmission] = await db.update(formSubmissions)
        .set({
          status: 'needs_review',
          reviewedBy: user.id,
          reviewNotes: req.body.reviewNotes || null,
          updatedAt: new Date(),
        })
        .where(eq(formSubmissions.id, req.params.id))
        .returning();

      res.json({
        success: true,
        message: "Submission flagged for review",
        submission: updatedSubmission,
      });
    } catch (error) {
      console.error("Error flagging submission:", error);
      res.status(500).json({ error: "Failed to flag submission for review" });
    }
  });

  // Edit intake submission (staff only)
  app.put("/api/intake/submissions/:id", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const [submission] = await db.select().from(formSubmissions)
        .where(eq(formSubmissions.id, req.params.id));
      
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }

      // Only allow editing fields that make sense for staff to modify
      const allowedFields = [
        'organizationName', 'reasonForFundraiser', 'leadSource',
        'primaryContactFirstName', 'primaryContactLastName', 'primaryContactPhone', 'primaryContactEmail', 'preferredContactMethod',
        'secondaryContactFirstName', 'secondaryContactLastName', 'secondaryContactPhone', 'secondaryContactEmail',
        'participantCount', 'fundraisingGoal', 'paymentPayableTo', 'saleLengthPreference',
        'city', 'state', 'zipCode', 'deliveryAddress',
        'preferredDeliveryDays', 'preferredDeliveryTime', 'specificDeliveryRequirement',
        'additionalNotes'
      ];

      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updateData[field] = req.body[field];
        }
      }

      const [updatedSubmission] = await db.update(formSubmissions)
        .set(updateData)
        .where(eq(formSubmissions.id, req.params.id))
        .returning();

      // Create an edit note to track the change
      if (req.body.editNote) {
        await db.insert(intakeSubmissionNotes).values({
          submissionId: req.params.id,
          authorId: user.id,
          content: req.body.editNote,
          noteType: 'edit_note',
        });
      }

      res.json(updatedSubmission);
    } catch (error) {
      console.error("Error updating submission:", error);
      res.status(500).json({ error: "Failed to update submission" });
    }
  });

  // Get notes for an intake submission
  app.get("/api/intake/submissions/:id/notes", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const notes = await db.select({
        id: intakeSubmissionNotes.id,
        submissionId: intakeSubmissionNotes.submissionId,
        authorId: intakeSubmissionNotes.authorId,
        authorName: sql<string>`CONCAT(${users.firstName}, ' ', ${users.lastName})`,
        authorUsername: users.username,
        content: intakeSubmissionNotes.content,
        noteType: intakeSubmissionNotes.noteType,
        createdAt: intakeSubmissionNotes.createdAt,
        updatedAt: intakeSubmissionNotes.updatedAt,
      })
        .from(intakeSubmissionNotes)
        .leftJoin(users, eq(intakeSubmissionNotes.authorId, users.id))
        .where(eq(intakeSubmissionNotes.submissionId, req.params.id))
        .orderBy(desc(intakeSubmissionNotes.createdAt));

      res.json(notes);
    } catch (error) {
      console.error("Error fetching notes:", error);
      res.status(500).json({ error: "Failed to fetch notes" });
    }
  });

  // Add a note to an intake submission
  app.post("/api/intake/submissions/:id/notes", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const [submission] = await db.select().from(formSubmissions)
        .where(eq(formSubmissions.id, req.params.id));
      
      if (!submission) {
        return res.status(404).json({ error: "Submission not found" });
      }

      const noteData = insertIntakeSubmissionNoteSchema.parse({
        submissionId: req.params.id,
        authorId: user.id,
        content: req.body.content,
        noteType: req.body.noteType || 'comment',
      });

      const [note] = await db.insert(intakeSubmissionNotes).values(noteData).returning();

      res.status(201).json({
        ...note,
        authorName: `${user.firstName} ${user.lastName}`,
        authorUsername: user.username,
      });
    } catch (error) {
      console.error("Error adding note:", error);
      res.status(500).json({ error: "Failed to add note" });
    }
  });

  // Update a note
  app.put("/api/intake/submissions/:id/notes/:noteId", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const [existingNote] = await db.select().from(intakeSubmissionNotes)
        .where(eq(intakeSubmissionNotes.id, req.params.noteId));
      
      if (!existingNote) {
        return res.status(404).json({ error: "Note not found" });
      }

      // Only the author or admin can edit the note
      if (existingNote.authorId !== user.id && user.role !== 'admin') {
        return res.status(403).json({ error: "You can only edit your own notes" });
      }

      const [updatedNote] = await db.update(intakeSubmissionNotes)
        .set({
          content: req.body.content,
          updatedAt: new Date(),
        })
        .where(eq(intakeSubmissionNotes.id, req.params.noteId))
        .returning();

      res.json({
        ...updatedNote,
        authorName: `${user.firstName} ${user.lastName}`,
        authorUsername: user.username,
      });
    } catch (error) {
      console.error("Error updating note:", error);
      res.status(500).json({ error: "Failed to update note" });
    }
  });

  // Delete a note
  app.delete("/api/intake/submissions/:id/notes/:noteId", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || (user.role !== 'admin' && user.role !== 'ops')) {
        return res.status(403).json({ error: "Admin or ops access required" });
      }

      const [existingNote] = await db.select().from(intakeSubmissionNotes)
        .where(eq(intakeSubmissionNotes.id, req.params.noteId));
      
      if (!existingNote) {
        return res.status(404).json({ error: "Note not found" });
      }

      // Only the author or admin can delete the note
      if (existingNote.authorId !== user.id && user.role !== 'admin') {
        return res.status(403).json({ error: "You can only delete your own notes" });
      }

      await db.delete(intakeSubmissionNotes)
        .where(eq(intakeSubmissionNotes.id, req.params.noteId));

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting note:", error);
      res.status(500).json({ error: "Failed to delete note" });
    }
  });

  // =====================
  // ORDER COLLECTION ROUTES (Public - token-based access for sponsor coordinators)
  // =====================

  // Get campaign order collection data by campaign token (public endpoint)
  app.get("/api/order-collection/:campaignId", async (req: Request, res: Response) => {
    try {
      const campaignId = req.params.campaignId;
      
      // Verify campaign exists and join with organization to get the name
      const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId));
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      
      // Get organization info if available
      let organizationName = null;
      let organizationState = null;
      let organizationAddress = null;
      let organizationCity = null;
      let organizationZipCode = null;
      if (campaign.organizationId) {
        const [org] = await db.select().from(organizations).where(eq(organizations.id, campaign.organizationId));
        if (org) {
          organizationName = org.name;
          organizationState = org.state;
          organizationAddress = org.address;
          organizationCity = org.city;
          organizationZipCode = org.zipCode;
        }
      }
      
      // Get POC (contact) name if available
      let contactName = null;
      if (campaign.contactId) {
        const [contact] = await db.select().from(contacts).where(eq(contacts.id, campaign.contactId));
        if (contact) {
          contactName = `${contact.firstName} ${contact.lastName}`.trim();
        }
      }
      
      // Get profit margin from config
      const config = await configService.get();
      const profitPercentage = config.businessRules?.profitMarginPercent ?? 40;
      
      // Get order groups for this campaign
      const groups = await db.select().from(orderGroups)
        .where(eq(orderGroups.campaignId, campaignId))
        .orderBy(orderGroups.sortOrder);
      
      // Get line items for all groups
      const groupIds = groups.map(g => g.id);
      let lineItems: any[] = [];
      if (groupIds.length > 0) {
        lineItems = await db.select().from(orderGroupLineItems)
          .where(inArray(orderGroupLineItems.orderGroupId, groupIds));
      }
      
      // Get products
      const allProducts = await db.select().from(products)
        .where(eq(products.isActive, true))
        .orderBy(products.name);
      
      res.json({
        campaign: {
          id: campaign.id,
          name: campaign.name,
          organizationName,
          organizationState,
          organizationAddress,
          organizationCity,
          organizationZipCode,
          contactName,
          profitPercentage,
          pocNotes: campaign.pocNotes || "",
          opsNotes: campaign.opsNotes || "",
          attachments: campaign.orderFormAttachments ? JSON.parse(campaign.orderFormAttachments) : [],
        },
        groups: groups.map(g => ({
          ...g,
          lineItems: lineItems.filter(li => li.orderGroupId === g.id),
        })),
        products: allProducts,
      });
    } catch (error) {
      console.error("Error fetching order collection data:", error);
      res.status(500).json({ error: "Failed to fetch order collection data" });
    }
  });

  // Save order collection data (public endpoint)
  app.post("/api/order-collection/:campaignId", async (req: Request, res: Response) => {
    try {
      const campaignId = req.params.campaignId;
      const { 
        groups, 
        pocNotes, 
        opsNotes, 
        initials, 
        totalRollers, 
        totalRevenue, 
        totalEarnings, 
        deliveryFee, 
        transportationFee, 
        otherDeductions, 
        isFinalSubmission,
        finalSubmissionComment
      } = req.body;
      
      // Validate input
      if (!groups || !Array.isArray(groups)) {
        return res.status(400).json({ error: "Invalid request: groups must be an array" });
      }
      
      // Validate initials (required)
      if (!initials || typeof initials !== 'string' || initials.trim().length === 0) {
        return res.status(400).json({ error: "Initials are required to save orders" });
      }
      
      // If final submission, require a comment
      if (isFinalSubmission && (!finalSubmissionComment || typeof finalSubmissionComment !== 'string' || finalSubmissionComment.trim().length === 0)) {
        return res.status(400).json({ error: "A comment is required for final submission" });
      }
      
      const sanitizedInitials = initials.trim().toUpperCase().slice(0, 10);
      
      // Validate and sanitize notes (max 5000 characters each)
      const MAX_NOTES_LENGTH = 5000;
      const sanitizedPocNotes = typeof pocNotes === 'string' ? pocNotes.slice(0, MAX_NOTES_LENGTH) : undefined;
      const sanitizedOpsNotes = typeof opsNotes === 'string' ? opsNotes.slice(0, MAX_NOTES_LENGTH) : undefined;
      
      // Verify campaign exists
      const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId));
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      
      // Update campaign notes if provided
      if (sanitizedPocNotes !== undefined || sanitizedOpsNotes !== undefined) {
        const updateData: Record<string, string | null> = {};
        if (sanitizedPocNotes !== undefined) updateData.pocNotes = sanitizedPocNotes;
        if (sanitizedOpsNotes !== undefined) updateData.opsNotes = sanitizedOpsNotes;
        await db.update(campaigns)
          .set(updateData)
          .where(eq(campaigns.id, campaignId));
      }
      
      // Delete existing groups and line items for this campaign
      const existingGroups = await db.select().from(orderGroups)
        .where(eq(orderGroups.campaignId, campaignId));
      
      for (const group of existingGroups) {
        await db.delete(orderGroupLineItems)
          .where(eq(orderGroupLineItems.orderGroupId, group.id));
      }
      await db.delete(orderGroups).where(eq(orderGroups.campaignId, campaignId));
      
      // Insert new groups and line items
      for (let i = 0; i < groups.length; i++) {
        const group = groups[i];
        const groupId = `og-${campaignId}-${Date.now()}-${i}`;
        
        await db.insert(orderGroups).values({
          id: groupId,
          campaignId,
          groupName: group.groupName,
          sortOrder: i,
        });
        
        // Insert line items for this group
        if (group.lineItems && Array.isArray(group.lineItems)) {
          for (const item of group.lineItems) {
            if (item.quantity && item.quantity > 0) {
              await db.insert(orderGroupLineItems).values({
                id: `ogli-${groupId}-${item.productId}-${Date.now()}`,
                orderGroupId: groupId,
                productId: item.productId,
                quantity: item.quantity,
              });
            }
          }
        }
      }
      
      // Save to order_collection_saves for audit trail (let DB generate UUID)
      // Build action comment for final submission with initials and timestamp
      let actionComment: string | null = null;
      if (isFinalSubmission && finalSubmissionComment) {
        actionComment = `[FINAL SUBMISSION by ${sanitizedInitials} - ${new Date().toLocaleString()}] - ${finalSubmissionComment.trim()}`;
      }
      
      await db.insert(orderCollectionSaves).values({
        campaignId,
        savedByInitials: sanitizedInitials,
        totalRollers: totalRollers || 0,
        totalRevenue: totalRevenue?.toString() || "0",
        totalEarnings: totalEarnings?.toString() || "0",
        deliveryFee: deliveryFee?.toString() || "0",
        transportationFee: transportationFee?.toString() || "0",
        otherDeductions: otherDeductions?.toString() || "0",
        isFinalSubmission: isFinalSubmission || false,
        isUnlock: false,
        actionComment,
        snapshotData: groups,
      });
      
      res.json({ success: true, message: "Order collection data saved successfully" });
    } catch (error) {
      console.error("Error saving order collection data:", error);
      res.status(500).json({ error: "Failed to save order collection data" });
    }
  });

  // Get save history for a campaign's order collection
  app.get("/api/order-collection/:campaignId/history", async (req: Request, res: Response) => {
    try {
      const campaignId = req.params.campaignId;
      
      const saves = await db.select().from(orderCollectionSaves)
        .where(eq(orderCollectionSaves.campaignId, campaignId))
        .orderBy(desc(orderCollectionSaves.savedAt))
        .limit(20);
      
      res.json(saves);
    } catch (error) {
      console.error("Error fetching save history:", error);
      res.status(500).json({ error: "Failed to fetch save history" });
    }
  });

  // Update order collection attachments (public endpoint)
  app.patch("/api/order-collection/:campaignId/attachments", async (req: Request, res: Response) => {
    try {
      const campaignId = req.params.campaignId;
      const { attachments } = req.body;
      
      // Verify campaign exists
      const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId));
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      
      // Validate attachments format
      if (!Array.isArray(attachments)) {
        return res.status(400).json({ error: "Attachments must be an array" });
      }
      
      // Update campaign with new attachments
      await db.update(campaigns)
        .set({ orderFormAttachments: JSON.stringify(attachments) })
        .where(eq(campaigns.id, campaignId));
      
      res.json({ success: true, attachments });
    } catch (error) {
      console.error("Error updating attachments:", error);
      res.status(500).json({ error: "Failed to update attachments" });
    }
  });

  // Unlock order collection form (requires ops/admin role)
  app.post("/api/order-collection/:campaignId/unlock", requireAuthenticatedUser, async (req: Request, res: Response) => {
    try {
      const campaignId = req.params.campaignId;
      const { initials, unlockReason } = req.body;
      
      // Check user role - only ops and admin can unlock
      const userId = req.session.userId;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const [user] = await db.select().from(users).where(eq(users.id, userId));
      if (!user || !['admin', 'ops'].includes(user.role || '')) {
        return res.status(403).json({ error: "Only admin or operations users can unlock forms" });
      }
      
      // Validate inputs
      if (!initials || typeof initials !== 'string' || initials.trim().length === 0) {
        return res.status(400).json({ error: "Initials are required" });
      }
      if (!unlockReason || typeof unlockReason !== 'string' || unlockReason.trim().length === 0) {
        return res.status(400).json({ error: "Unlock reason is required" });
      }
      
      // Verify campaign exists
      const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId));
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      
      // Create an unlock record in the save history
      const sanitizedInitials = initials.trim().toUpperCase().slice(0, 10);
      const unlockComment = `[FORM UNLOCKED by ${sanitizedInitials} - ${new Date().toLocaleString()}] - ${unlockReason.trim()}`;
      
      await db.insert(orderCollectionSaves).values({
        campaignId,
        savedByInitials: sanitizedInitials,
        isUnlock: true,
        actionComment: unlockComment,
        isFinalSubmission: false,
      });
      
      res.json({ success: true, message: "Form has been unlocked" });
    } catch (error) {
      console.error("Error unlocking order collection:", error);
      res.status(500).json({ error: "Failed to unlock order collection" });
    }
  });

  // Get aggregated order group totals for a campaign
  app.get("/api/order-groups/campaign/:campaignId", async (req: Request, res: Response) => {
    try {
      const campaignId = req.params.campaignId;
      
      // Get order groups for this campaign
      const groups = await db.select().from(orderGroups)
        .where(eq(orderGroups.campaignId, campaignId))
        .orderBy(orderGroups.sortOrder);
      
      if (groups.length === 0) {
        return res.json({ 
          groups: [], 
          totals: { totalItems: 0, totalRevenue: 0 },
          productTotals: [] 
        });
      }
      
      // Get line items for all groups
      const groupIds = groups.map(g => g.id);
      const lineItems = await db.select().from(orderGroupLineItems)
        .where(inArray(orderGroupLineItems.orderGroupId, groupIds));
      
      // Get products for pricing
      const allProducts = await db.select().from(products)
        .where(eq(products.isActive, true));
      const productMap = new Map(allProducts.map(p => [p.id, p]));
      
      // Calculate totals per product
      const productTotals: Record<string, { productId: string; productName: string; quantity: number; revenue: number }> = {};
      let totalItems = 0;
      let totalRevenue = 0;
      
      for (const item of lineItems) {
        const product = productMap.get(item.productId);
        if (!product) continue;
        
        const price = parseFloat(product.unitPrice);
        const quantity = item.quantity;
        const revenue = price * quantity;
        
        totalItems += quantity;
        totalRevenue += revenue;
        
        if (!productTotals[item.productId]) {
          productTotals[item.productId] = {
            productId: item.productId,
            productName: product.name,
            quantity: 0,
            revenue: 0,
          };
        }
        productTotals[item.productId].quantity += quantity;
        productTotals[item.productId].revenue += revenue;
      }
      
      res.json({
        groups: groups.map(g => ({
          ...g,
          lineItems: lineItems.filter(li => li.orderGroupId === g.id),
        })),
        totals: { totalItems, totalRevenue },
        productTotals: Object.values(productTotals),
      });
    } catch (error) {
      console.error("Error fetching order group totals:", error);
      res.status(500).json({ error: "Failed to fetch order group data" });
    }
  });

  // Get all campaigns with their order totals (for the Orders table view)
  // Uses the orders table as the single source of truth
  app.get("/api/campaigns-with-orders", async (req: Request, res: Response) => {
    try {
      // Get all campaigns
      const allCampaigns = await db.select().from(campaigns);
      
      // Get all organizations for names
      const allOrganizations = await db.select().from(organizations);
      const orgMap = new Map(allOrganizations.map(o => [o.id, o]));
      
      // Get all salespeople for names
      const allSalespeople = await db.select().from(salespeople);
      const salespersonMap = new Map(allSalespeople.map(sp => [sp.id, sp]));
      
      // Get products for names
      const allProducts = await db.select().from(products);
      const productMap = new Map(allProducts.map(p => [p.id, p]));
      
      // Get all orders
      const allOrders = await db.select().from(orders);
      const ordersByCampaign = new Map<string, typeof allOrders>();
      for (const order of allOrders) {
        if (!order.campaignId) continue;
        const existing = ordersByCampaign.get(order.campaignId) || [];
        existing.push(order);
        ordersByCampaign.set(order.campaignId, existing);
      }
      
      // Get all order line items
      const allOrderLineItems = await db.select().from(orderLineItems);
      const lineItemsByOrder = new Map<string, typeof allOrderLineItems>();
      for (const item of allOrderLineItems) {
        if (!item.orderId) continue;
        const existing = lineItemsByOrder.get(item.orderId) || [];
        existing.push(item);
        lineItemsByOrder.set(item.orderId, existing);
      }
      
      // Calculate totals for each campaign
      const campaignsWithOrders = allCampaigns.map(campaign => {
        let totalItems = 0;
        let totalRevenue = 0;
        const productTotals: Record<string, number> = {};
        
        const campaignOrders = ordersByCampaign.get(campaign.id) || [];
        
        for (const order of campaignOrders) {
          // Use order total for revenue
          totalRevenue += parseFloat(order.total || '0');
          
          // Count items from line items
          const orderItems = lineItemsByOrder.get(order.id) || [];
          for (const item of orderItems) {
            totalItems += item.quantity;
            if (item.productId) {
              productTotals[item.productId] = (productTotals[item.productId] || 0) + item.quantity;
            }
          }
        }
        
        const org = campaign.organizationId ? orgMap.get(campaign.organizationId) : null;
        const salesperson = campaign.salespersonId ? salespersonMap.get(campaign.salespersonId) : null;
        
        return {
          id: campaign.id,
          name: campaign.name,
          status: campaign.status,
          organizationId: campaign.organizationId,
          organizationName: org?.name || null,
          salespersonId: campaign.salespersonId,
          salespersonName: salesperson ? `${salesperson.firstName} ${salesperson.lastName}` : null,
          expectedDeliveryDate: campaign.expectedDeliveryDate,
          orderCount: campaignOrders.length,
          totalItems,
          totalRevenue,
          productTotals,
          hasOrders: campaignOrders.length > 0,
        };
      });
      
      // Return only campaigns with orders, sorted by delivery date
      const withOrders = campaignsWithOrders
        .filter(c => c.hasOrders)
        .sort((a, b) => {
          if (!a.expectedDeliveryDate && !b.expectedDeliveryDate) return 0;
          if (!a.expectedDeliveryDate) return 1;
          if (!b.expectedDeliveryDate) return -1;
          return new Date(a.expectedDeliveryDate).getTime() - new Date(b.expectedDeliveryDate).getTime();
        });
      
      res.json({
        campaigns: withOrders,
        products: allProducts.filter(p => p.isActive),
      });
    } catch (error) {
      console.error("Error fetching campaigns with orders:", error);
      res.status(500).json({ error: "Failed to fetch campaigns with orders" });
    }
  });

  // ===== URL Shortener Endpoints =====
  
  // Generate a random short code
  function generateShortCode(length = 6): string {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
  
  // Generate a campaign-specific short code (uppercase, alphanumeric, easy to read)
  function generateCampaignCode(length = 6): string {
    // Avoid ambiguous characters: 0/O, 1/I/L
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
  
  // Get or generate order link for a campaign
  app.get("/api/campaigns/:id/order-link", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Get the campaign
      const [campaign] = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.id, id))
        .limit(1);
      
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      
      let shortCode = campaign.shortCode;
      
      // Generate a short code if one doesn't exist
      if (!shortCode) {
        let attempts = 0;
        while (attempts < 10) {
          shortCode = generateCampaignCode();
          const existing = await db
            .select()
            .from(campaigns)
            .where(eq(campaigns.shortCode, shortCode))
            .limit(1);
          if (existing.length === 0) break;
          attempts++;
        }
        
        if (attempts >= 10) {
          return res.status(500).json({ error: "Failed to generate unique code" });
        }
        
        // Update the campaign with the new short code
        await db
          .update(campaigns)
          .set({ shortCode })
          .where(eq(campaigns.id, id));
      }
      
      // Build the full URL
      const protocol = req.headers["x-forwarded-proto"] || req.protocol;
      const host = req.headers["x-forwarded-host"] || req.get("host");
      const orderLink = `${protocol}://${host}/o/${shortCode}`;
      
      res.json({
        shortCode,
        orderLink,
        campaignId: campaign.id,
        campaignName: campaign.name,
      });
    } catch (error) {
      console.error("Error getting campaign order link:", error);
      res.status(500).json({ error: "Failed to get order link" });
    }
  });
  
  // Generate short codes for all campaigns that don't have one
  app.post("/api/campaigns/generate-all-codes", async (req: Request, res: Response) => {
    try {
      // Get all campaigns without short codes
      const campaignsWithoutCodes = await db
        .select()
        .from(campaigns)
        .where(isNull(campaigns.shortCode));
      
      let generated = 0;
      for (const campaign of campaignsWithoutCodes) {
        let shortCode = '';
        let attempts = 0;
        while (attempts < 10) {
          shortCode = generateCampaignCode();
          const existing = await db
            .select()
            .from(campaigns)
            .where(eq(campaigns.shortCode, shortCode))
            .limit(1);
          if (existing.length === 0) break;
          attempts++;
        }
        
        if (attempts < 10 && shortCode) {
          await db
            .update(campaigns)
            .set({ shortCode })
            .where(eq(campaigns.id, campaign.id));
          generated++;
        }
      }
      
      res.json({ success: true, generated, total: campaignsWithoutCodes.length });
    } catch (error) {
      console.error("Error generating campaign codes:", error);
      res.status(500).json({ error: "Failed to generate codes" });
    }
  });

  // List all short URLs (public read access - Make.com creates without auth)
  app.get("/api/short-urls", async (req: Request, res: Response) => {
    try {
      const allShortUrls = await db
        .select()
        .from(shortUrls)
        .orderBy(desc(shortUrls.createdAt));
      res.json(allShortUrls);
    } catch (error) {
      console.error("Error fetching short URLs:", error);
      res.status(500).json({ error: "Failed to fetch short URLs" });
    }
  });

  // Create a new short URL (no auth required - consistent with Make.com API)
  app.post("/api/short-urls", async (req: Request, res: Response) => {
    try {
      const body = insertShortUrlSchema.parse(req.body);
      
      // Generate a unique short code if not provided
      let shortCode = body.shortCode;
      if (!shortCode) {
        // Generate unique code
        let attempts = 0;
        while (attempts < 10) {
          shortCode = generateShortCode();
          const existing = await db
            .select()
            .from(shortUrls)
            .where(eq(shortUrls.shortCode, shortCode))
            .limit(1);
          if (existing.length === 0) break;
          attempts++;
        }
        if (attempts >= 10) {
          return res.status(500).json({ error: "Failed to generate unique short code" });
        }
      } else {
        // Check if custom code already exists
        const existing = await db
          .select()
          .from(shortUrls)
          .where(eq(shortUrls.shortCode, shortCode))
          .limit(1);
        if (existing.length > 0) {
          return res.status(400).json({ error: "Short code already exists" });
        }
      }

      // Use session user if available, otherwise null (API/Make.com)
      const createdBy = req.session.userId || null;

      const [newShortUrl] = await db
        .insert(shortUrls)
        .values({
          originalUrl: body.originalUrl,
          label: body.label,
          shortCode: shortCode!,
          createdBy,
        })
        .returning();

      res.status(201).json(newShortUrl);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      console.error("Error creating short URL:", error);
      res.status(500).json({ error: "Failed to create short URL" });
    }
  });

  // Delete a short URL (admin only)
  app.delete("/api/short-urls/:id", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await storage.getUser(req.session.userId);
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: "Admin access required" });
      }
      
      const { id } = req.params;
      await db.delete(shortUrls).where(eq(shortUrls.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting short URL:", error);
      res.status(500).json({ error: "Failed to delete short URL" });
    }
  });

  // ===== Make.com Integration Endpoint =====
  
  // Public API endpoint for creating short URLs (for Make.com and other integrations)
  // Requires API key authentication via X-API-Key header or api_key query parameter
  app.post("/api/integrations/short-url", async (req: Request, res: Response) => {
    try {
      // Check for API key authentication
      const apiKey = req.headers["x-api-key"] || req.query.api_key;
      const expectedApiKey = process.env.MAKE_API_KEY;
      
      if (!expectedApiKey) {
        console.error("MAKE_API_KEY environment variable not set");
        return res.status(500).json({ error: "API key not configured on server" });
      }
      
      if (!apiKey || apiKey !== expectedApiKey) {
        return res.status(401).json({ error: "Invalid or missing API key" });
      }
      
      const { originalUrl, label } = req.body;
      
      if (!originalUrl) {
        return res.status(400).json({ error: "originalUrl is required" });
      }
      
      // Validate URL format
      try {
        new URL(originalUrl);
      } catch {
        return res.status(400).json({ error: "Invalid URL format" });
      }
      
      // Generate unique short code
      let shortCode = generateShortCode();
      let attempts = 0;
      const maxAttempts = 10;
      
      while (attempts < maxAttempts) {
        const existing = await db
          .select()
          .from(shortUrls)
          .where(eq(shortUrls.shortCode, shortCode))
          .limit(1);
        if (existing.length === 0) break;
        shortCode = generateShortCode();
        attempts++;
      }
      
      if (attempts >= maxAttempts) {
        return res.status(500).json({ error: "Failed to generate unique short code" });
      }
      
      // Create the short URL (no user association for API-created URLs)
      const [newShortUrl] = await db
        .insert(shortUrls)
        .values({
          originalUrl,
          shortCode,
          label: label || null,
          createdBy: null, // API-created, no user
        })
        .returning();
      
      // Build the full short URL
      const protocol = req.headers["x-forwarded-proto"] || req.protocol;
      const host = req.headers["x-forwarded-host"] || req.get("host");
      const fullShortUrl = `${protocol}://${host}/s/${shortCode}`;
      
      res.status(201).json({
        success: true,
        shortUrl: fullShortUrl,
        shortCode: shortCode,
        originalUrl: newShortUrl.originalUrl,
        label: newShortUrl.label,
        id: newShortUrl.id,
        createdAt: newShortUrl.createdAt,
      });
    } catch (error) {
      console.error("Error creating short URL via API:", error);
      res.status(500).json({ error: "Failed to create short URL" });
    }
  });

  // ===== Twilio SMS Endpoints =====
  
  // Check Twilio connection status
  app.get("/api/twilio/status", async (req: Request, res: Response) => {
    try {
      const { checkTwilioConnection } = await import("./twilio-service");
      const connected = await checkTwilioConnection();
      res.json({ connected });
    } catch (error) {
      res.json({ connected: false });
    }
  });

  // Send SMS via Twilio (with optional logging)
  app.post("/api/twilio/send-sms", async (req: Request, res: Response) => {
    try {
      const { to, body, contactId, campaignId, organizationId, senderInitials, templateUsed } = req.body;
      if (!to || !body) {
        return res.status(400).json({ error: "Missing 'to' or 'body' in request" });
      }

      const { sendSms, getTwilioFromPhoneNumber } = await import("./twilio-service");
      const result = await sendSms({ to, body });
      const fromNumber = await getTwilioFromPhoneNumber().catch(() => null);
      
      // Format the recipient phone number for storage
      let formattedTo = to.replace(/[^\d+]/g, '');
      if (!formattedTo.startsWith('+')) {
        if (formattedTo.length === 10) {
          formattedTo = '+1' + formattedTo;
        } else if (formattedTo.length === 11 && formattedTo.startsWith('1')) {
          formattedTo = '+' + formattedTo;
        }
      }
      
      if (result.success) {
        // Log the outbound SMS to communication log if contactId or campaignId provided
        if (contactId || campaignId) {
          await db.insert(communicationLog).values({
            contactId: contactId || null,
            campaignId: campaignId || null,
            organizationId: organizationId || null,
            type: "sms",
            direction: "outbound",
            content: body,
            templateUsed: templateUsed || null,
            senderInitials: senderInitials || null,
            messageSid: result.messageSid || null,
            deliveryStatus: "sent",
            fromPhoneNumber: fromNumber || null,
            toPhoneNumber: formattedTo,
          });
          
          // Cancel any pending follow-ups for this contact since we're replying
          if (contactId) {
            await cancelPendingFollowUpsForContact(contactId);
          }
        }
        res.json({ success: true, messageSid: result.messageSid });
      } else {
        // Log failed attempt if tracking enabled
        if (contactId || campaignId) {
          await db.insert(communicationLog).values({
            contactId: contactId || null,
            campaignId: campaignId || null,
            organizationId: organizationId || null,
            type: "sms",
            direction: "outbound",
            content: body,
            templateUsed: templateUsed || null,
            senderInitials: senderInitials || null,
            deliveryStatus: "failed",
            fromPhoneNumber: fromNumber || null,
            toPhoneNumber: formattedTo,
          });
        }
        res.status(500).json({ success: false, error: result.error });
      }
    } catch (error: any) {
      console.error("Error sending SMS:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to send SMS" });
    }
  });
  
  // Simple webhook authentication helper
  // Checks for a secret token in query params or headers (for webhooks without Twilio signature verification)
  const verifyWebhookToken = (req: Request): boolean => {
    const webhookSecret = process.env.TWILIO_WEBHOOK_SECRET;
    if (!webhookSecret) {
      // If no secret is configured, allow requests (for development)
      // In production, a secret should always be set
      console.warn("TWILIO_WEBHOOK_SECRET not configured - webhook security disabled");
      return true;
    }
    const tokenFromQuery = req.query.token as string;
    const tokenFromHeader = req.headers['x-twilio-webhook-token'] as string;
    return tokenFromQuery === webhookSecret || tokenFromHeader === webhookSecret;
  };

  // Twilio webhook for incoming SMS messages
  // URL should include ?token=YOUR_SECRET or X-Twilio-Webhook-Token header
  app.post("/api/twilio/webhook/incoming", async (req: Request, res: Response) => {
    try {
      // Verify webhook authentication
      if (!verifyWebhookToken(req)) {
        console.warn("Unauthorized webhook attempt to /api/twilio/webhook/incoming");
        return res.status(403).send('<Response></Response>');
      }

      const { From, To, Body, MessageSid } = req.body;
      
      console.log("Incoming SMS webhook received:", { From, To, Body: Body?.substring(0, 50) });
      
      if (!From || !Body) {
        return res.status(400).send('<Response></Response>');
      }
      
      // Normalize the incoming phone number for lookup (extract last 10 digits)
      const incomingDigits = From.replace(/[^\d]/g, '');
      const normalized10Digit = incomingDigits.length >= 10 
        ? incomingDigits.slice(-10)  // Last 10 digits
        : incomingDigits;
      
      // Try to find a contact with this phone number
      const matchingContacts = await db
        .select({
          id: contacts.id,
          phone: contacts.phone,
          organizationId: contacts.organizationId,
          firstName: contacts.firstName,
          lastName: contacts.lastName,
        })
        .from(contacts)
        .where(isNotNull(contacts.phone));
      
      // Find contact by matching phone digits
      // Priority: exact match on last 10 digits, must match uniquely
      let matchedContact = null;
      const matchingResults: typeof matchingContacts = [];
      
      for (const contact of matchingContacts) {
        if (contact.phone) {
          const contactDigits = contact.phone.replace(/[^\d]/g, '');
          const contact10Digit = contactDigits.length >= 10 
            ? contactDigits.slice(-10) 
            : contactDigits;
          
          // Exact 10-digit match
          if (contact10Digit === normalized10Digit) {
            matchingResults.push(contact);
          }
        }
      }
      
      // Only assign contact if we have exactly one match (prevents mis-association)
      if (matchingResults.length === 1) {
        matchedContact = matchingResults[0];
      } else if (matchingResults.length > 1) {
        console.warn("Multiple contacts match phone", From, "- logging without contact association");
      }
      
      // Find the campaign by looking at recent outbound SMS to this phone number
      // This ensures replies are associated with the same campaign the message was sent from
      let campaignId = null;
      let organizationId = matchedContact?.organizationId || null;
      
      // First, try to find the most recent outbound SMS to this phone number
      // Get all recent outbound SMS and match by normalized phone (last 10 digits)
      const recentOutboundSmsAll = await db
        .select({
          campaignId: communicationLog.campaignId,
          organizationId: communicationLog.organizationId,
          contactId: communicationLog.contactId,
          toPhoneNumber: communicationLog.toPhoneNumber,
        })
        .from(communicationLog)
        .where(
          and(
            eq(communicationLog.type, "sms"),
            eq(communicationLog.direction, "outbound"),
            isNotNull(communicationLog.toPhoneNumber)
          )
        )
        .orderBy(desc(communicationLog.createdAt))
        .limit(50);
      
      // Find matching outbound SMS by normalized phone number (last 10 digits)
      let recentOutboundSms = null;
      for (const sms of recentOutboundSmsAll) {
        if (sms.toPhoneNumber) {
          const smsDigits = sms.toPhoneNumber.replace(/[^\d]/g, '');
          const sms10Digit = smsDigits.length >= 10 ? smsDigits.slice(-10) : smsDigits;
          if (sms10Digit === normalized10Digit) {
            recentOutboundSms = sms;
            break; // Found the most recent match
          }
        }
      }
      
      if (recentOutboundSms && recentOutboundSms.campaignId) {
        campaignId = recentOutboundSms.campaignId;
        organizationId = recentOutboundSms.organizationId || organizationId;
        // Also use the contact from the outbound SMS if we didn't find one
        if (!matchedContact && recentOutboundSms.contactId) {
          const [foundContact] = await db
            .select({
              id: contacts.id,
              phone: contacts.phone,
              organizationId: contacts.organizationId,
              firstName: contacts.firstName,
              lastName: contacts.lastName,
            })
            .from(contacts)
            .where(eq(contacts.id, recentOutboundSms.contactId))
            .limit(1);
          if (foundContact) {
            matchedContact = foundContact;
            organizationId = foundContact.organizationId || organizationId;
          }
        }
        console.log("Found campaign from recent outbound SMS:", campaignId);
      } else if (matchedContact) {
        // Fallback: check if this contact is the primary contact for any active campaign
        const activeCampaign = await db
          .select({ id: campaigns.id, organizationId: campaigns.organizationId })
          .from(campaigns)
          .where(
            and(
              eq(campaigns.contactId, matchedContact.id),
              eq(campaigns.isActive, true)
            )
          )
          .limit(1);
        
        if (activeCampaign.length > 0) {
          campaignId = activeCampaign[0].id;
          organizationId = activeCampaign[0].organizationId || organizationId;
          console.log("Found campaign from contact primary association:", campaignId);
        }
      }
      
      // Log the inbound SMS
      const [logEntry] = await db.insert(communicationLog).values({
        contactId: matchedContact?.id || null,
        campaignId: campaignId,
        organizationId: organizationId,
        type: "sms",
        direction: "inbound",
        content: Body,
        messageSid: MessageSid || null,
        deliveryStatus: "delivered",
        fromPhoneNumber: From,
        toPhoneNumber: To,
      }).returning();
      
      console.log("Inbound SMS logged:", {
        from: From,
        contactMatch: matchedContact ? `${matchedContact.firstName} ${matchedContact.lastName}` : "No match",
        campaignId,
        organizationId,
      });
      
      // SMS Automation: Check for keyword triggers first
      const keywordResult = await checkKeywordTriggers(Body);
      let autoReplyMessage: string | null = null;
      
      if (keywordResult.matched) {
        console.log(`Keyword trigger matched: action=${keywordResult.action}`);
        
        if (keywordResult.action === 'resolve' && logEntry?.id) {
          // Mark as resolved
          await db.update(communicationLog)
            .set({ isResolved: true })
            .where(eq(communicationLog.id, logEntry.id));
        }
        
        if (keywordResult.response && (keywordResult.action === 'auto_reply' || keywordResult.action === 'resolve')) {
          autoReplyMessage = keywordResult.response;
        }
      } else if (!isWithinBusinessHours()) {
        // Outside business hours - send after-hours message
        autoReplyMessage = getAfterHoursMessage();
        console.log("Outside business hours, will send auto-reply");
      }
      
      // Schedule inactivity follow-up if we have a matched contact and no keyword match
      if (matchedContact && logEntry?.id && !keywordResult.matched) {
        await scheduleInactivityFollowUp(matchedContact.id, logEntry.id, From);
      }
      
      // Send auto-reply if we have one
      if (autoReplyMessage) {
        res.type('text/xml');
        res.send(`<Response><Message>${autoReplyMessage}</Message></Response>`);
        
        // Log the auto-reply
        await db.insert(communicationLog).values({
          contactId: matchedContact?.id || null,
          campaignId: campaignId,
          organizationId: matchedContact?.organizationId || null,
          type: "sms",
          direction: "outbound",
          content: autoReplyMessage,
          deliveryStatus: "sent",
          toPhoneNumber: From,
        });
        
        return;
      }
      
      // Return empty TwiML response (no auto-reply)
      res.type('text/xml');
      res.send('<Response></Response>');
    } catch (error) {
      console.error("Error processing incoming SMS:", error);
      res.type('text/xml');
      res.send('<Response></Response>');
    }
  });
  
  // Twilio webhook for SMS delivery status updates
  // URL should include ?token=YOUR_SECRET or X-Twilio-Webhook-Token header
  app.post("/api/twilio/webhook/status", async (req: Request, res: Response) => {
    try {
      // Verify webhook authentication
      if (!verifyWebhookToken(req)) {
        console.warn("Unauthorized webhook attempt to /api/twilio/webhook/status");
        return res.status(403).send('Forbidden');
      }

      const { MessageSid, MessageStatus } = req.body;
      
      if (MessageSid && MessageStatus) {
        // Update the delivery status in the communication log
        await db
          .update(communicationLog)
          .set({ deliveryStatus: MessageStatus })
          .where(eq(communicationLog.messageSid, MessageSid));
        
        console.log("SMS delivery status updated:", { MessageSid, MessageStatus });
      }
      
      res.status(200).send('OK');
    } catch (error) {
      console.error("Error processing SMS status update:", error);
      res.status(200).send('OK'); // Return 200 even on error to prevent Twilio retries
    }
  });

  // ===== Email (SendGrid) Endpoints =====

  // Check SendGrid connection status
  app.get("/api/sendgrid/status", async (req: Request, res: Response) => {
    try {
      const { checkSendGridStatus } = await import("./sendgrid-service");
      const status = await checkSendGridStatus();
      res.json(status);
    } catch (error: any) {
      res.json({ connected: false, error: error.message });
    }
  });

  // Send email via SendGrid
  app.post("/api/sendgrid/send-email", async (req: Request, res: Response) => {
    try {
      const { 
        to, cc, bcc, subject, text, html, 
        contactId, campaignId, organizationId,
        senderInitials, templateUsed
      } = req.body;

      if (!to || !subject) {
        return res.status(400).json({ error: "Missing 'to' or 'subject' in request" });
      }

      if (!text && !html) {
        return res.status(400).json({ error: "Either 'text' or 'html' body is required" });
      }

      const { sendEmail, extractSnippet, generateThreadId } = await import("./sendgrid-service");
      
      const result = await sendEmail({
        to,
        cc,
        bcc,
        subject,
        text,
        html,
      });

      if (result.success) {
        // Log the outbound email to communication log
        const toArray = Array.isArray(to) ? to : [to];
        const threadId = generateThreadId(undefined, undefined, subject, toArray);
        const snippet = extractSnippet(text || html || '');

        await db.insert(communicationLog).values({
          contactId: contactId || null,
          campaignId: campaignId || null,
          organizationId: organizationId || null,
          type: "email",
          direction: "outbound",
          subject: subject,
          content: text || '',
          contentHtml: html || null,
          templateUsed: templateUsed || null,
          senderInitials: senderInitials || null,
          provider: "sendgrid",
          providerMessageId: result.messageId || null,
          deliveryStatus: "sent",
          toEmails: JSON.stringify(toArray),
          ccEmails: cc ? JSON.stringify(Array.isArray(cc) ? cc : [cc]) : null,
          bccEmails: bcc ? JSON.stringify(Array.isArray(bcc) ? bcc : [bcc]) : null,
          threadId: threadId,
          snippet: snippet,
        });

        res.json({ 
          success: true, 
          messageId: result.messageId 
        });
      } else {
        // Log failed attempt
        await db.insert(communicationLog).values({
          contactId: contactId || null,
          campaignId: campaignId || null,
          organizationId: organizationId || null,
          type: "email",
          direction: "outbound",
          subject: subject,
          content: text || '',
          contentHtml: html || null,
          provider: "sendgrid",
          deliveryStatus: "failed",
          toEmails: JSON.stringify(Array.isArray(to) ? to : [to]),
          metadata: JSON.stringify({ error: result.error }),
        });

        res.status(500).json({ 
          success: false, 
          error: result.error 
        });
      }
    } catch (error: any) {
      console.error("Error sending email via SendGrid:", error);
      res.status(500).json({ error: error.message || "Failed to send email" });
    }
  });

  // SendGrid Inbound Parse webhook for receiving emails
  // Uses multer to handle multipart/form-data which is how SendGrid sends inbound emails
  app.post("/api/webhooks/sendgrid/inbound", sendGridInboundUpload.any(), async (req: Request, res: Response) => {
    try {
      console.log("[sendgrid-inbound] Webhook received");
      console.log("[sendgrid-inbound] Content-Type:", req.headers['content-type']);
      console.log("[sendgrid-inbound] Body keys:", Object.keys(req.body || {}));
      
      // Verify webhook secret if configured (via query param for easy SendGrid setup)
      const webhookSecret = process.env.SENDGRID_INBOUND_WEBHOOK_SECRET;
      if (webhookSecret) {
        const tokenFromQuery = req.query.token as string;
        if (tokenFromQuery !== webhookSecret) {
          console.warn("[sendgrid-inbound] Unauthorized attempt - token mismatch");
          return res.status(403).send('Forbidden');
        }
      } else {
        console.warn("[sendgrid-inbound] WARNING: No SENDGRID_INBOUND_WEBHOOK_SECRET configured. Webhook is open to spoofed emails.");
      }

      // SendGrid sends data as form fields in multipart/form-data
      const { 
        from, to, cc, subject, text, html, headers,
        envelope, charsets, SPF, dkim
      } = req.body;

      // Log received data for debugging
      console.log("[sendgrid-inbound] From:", from);
      console.log("[sendgrid-inbound] To:", to);
      console.log("[sendgrid-inbound] Subject:", subject);
      console.log("[sendgrid-inbound] Has text:", !!text);
      console.log("[sendgrid-inbound] Has html:", !!html);
      console.log("[sendgrid-inbound] Has headers:", !!headers);
      
      // Parse envelope for structured email addresses
      let envelopeData: { from?: string; to?: string[] } = {};
      if (envelope) {
        try {
          envelopeData = JSON.parse(envelope);
          console.log("[sendgrid-inbound] Envelope parsed:", envelopeData);
        } catch (e) {
          console.log("[sendgrid-inbound] Could not parse envelope:", envelope);
        }
      }

      // Get attached files info
      const files = (req as any).files || [];
      console.log("[sendgrid-inbound] Attachments count:", files.length);

      const { extractSnippet, generateThreadId, parseEmailHeaders } = await import("./sendgrid-service");
      
      // Parse headers to extract threading info
      const parsedHeaders = headers ? parseEmailHeaders(headers) : {};
      const inReplyTo = parsedHeaders['in-reply-to'];
      const references = parsedHeaders['references'];
      const messageId = parsedHeaders['message-id'];
      
      console.log("[sendgrid-inbound] In-Reply-To:", inReplyTo);
      console.log("[sendgrid-inbound] References:", references);
      console.log("[sendgrid-inbound] Message-ID:", messageId);
      
      // Extract email address from "Name <email@domain.com>" format
      const extractEmail = (emailString: string): string => {
        if (!emailString) return '';
        const match = emailString.match(/<(.+?)>/);
        return match ? match[1].toLowerCase().trim() : emailString.toLowerCase().trim();
      };
      
      // Extract email addresses - prefer envelope for accuracy
      const fromEmail = extractEmail(envelopeData.from || from || '');
      const toEmailsRaw = envelopeData.to || (to ? (Array.isArray(to) ? to : to.split(',')) : []);
      const toEmails = toEmailsRaw.map((e: string) => extractEmail(e)).filter(Boolean);
      const ccEmailsRaw = cc ? (Array.isArray(cc) ? cc : cc.split(',')) : [];
      const ccEmails = ccEmailsRaw.map((e: string) => extractEmail(e)).filter(Boolean);

      console.log("[sendgrid-inbound] Parsed fromEmail:", fromEmail);
      console.log("[sendgrid-inbound] Parsed toEmails:", toEmails);

      // Generate thread ID for grouping related emails
      const threadId = generateThreadId(inReplyTo, references, subject, [fromEmail, ...toEmails]);
      console.log("[sendgrid-inbound] Generated threadId:", threadId);

      // Try to find the entity this email belongs to
      let contactId: string | null = null;
      let campaignId: string | null = null;
      let organizationId: string | null = null;
      let matchedThreadId = threadId;

      // First, try to find by In-Reply-To header matching our sent email's Message-ID
      // This is the most reliable way to match a reply to our original email
      if (inReplyTo) {
        const cleanInReplyTo = inReplyTo.replace(/[<>]/g, '').trim();
        console.log("[sendgrid-inbound] Looking for message with providerMessageId:", cleanInReplyTo);
        
        const [originalEmail] = await db
          .select()
          .from(communicationLog)
          .where(eq(communicationLog.providerMessageId, cleanInReplyTo))
          .limit(1);
        
        if (originalEmail) {
          contactId = originalEmail.contactId;
          campaignId = originalEmail.campaignId;
          organizationId = originalEmail.organizationId;
          // Use the same thread ID as the original email for consistency
          matchedThreadId = originalEmail.threadId || threadId;
          console.log("[sendgrid-inbound] Matched by In-Reply-To, found original email:", originalEmail.id);
          console.log("[sendgrid-inbound] Using threadId:", matchedThreadId, "contactId:", contactId);
        }
      }

      // If no match by In-Reply-To, try matching by References header
      // References can contain multiple Message-IDs from the email thread
      if (!contactId && references) {
        const refIds = references.split(/\s+/).map((ref: string) => ref.replace(/[<>]/g, '').trim()).filter(Boolean);
        console.log("[sendgrid-inbound] Checking References:", refIds);
        
        for (const refId of refIds) {
          const [refMatch] = await db
            .select()
            .from(communicationLog)
            .where(eq(communicationLog.providerMessageId, refId))
            .limit(1);
          
          if (refMatch) {
            contactId = refMatch.contactId;
            campaignId = refMatch.campaignId;
            organizationId = refMatch.organizationId;
            matchedThreadId = refMatch.threadId || threadId;
            console.log("[sendgrid-inbound] Matched by References header:", refId);
            break;
          }
        }
      }
      
      // If still no match, try matching by generated threadId
      if (!contactId && (inReplyTo || references)) {
        const [existingComm] = await db
          .select()
          .from(communicationLog)
          .where(eq(communicationLog.threadId, threadId))
          .limit(1);
        
        if (existingComm) {
          contactId = existingComm.contactId;
          campaignId = existingComm.campaignId;
          organizationId = existingComm.organizationId;
          matchedThreadId = existingComm.threadId || threadId;
          console.log("[sendgrid-inbound] Found existing thread by threadId, contactId:", contactId);
        }
      }

      // If no thread match, try to find contact by sender email
      if (!contactId && fromEmail) {
        const [matchingContact] = await db
          .select()
          .from(contacts)
          .where(sql`LOWER(${contacts.email}) = ${fromEmail.toLowerCase()}`)
          .limit(1);
        
        if (matchingContact) {
          contactId = matchingContact.id;
          organizationId = matchingContact.organizationId || null;
          console.log("[sendgrid-inbound] Matched contact by email:", matchingContact.id, matchingContact.firstName, matchingContact.lastName);
        }
      }

      const snippet = extractSnippet(text || html || '');

      // Store the inbound email
      const [inserted] = await db.insert(communicationLog).values({
        contactId,
        campaignId,
        organizationId,
        type: "email",
        direction: "inbound",
        subject: subject || "(No subject)",
        content: text || '',
        contentHtml: html || null,
        provider: "sendgrid",
        deliveryStatus: "received",
        fromEmail: fromEmail,
        toEmails: JSON.stringify(toEmails),
        ccEmails: ccEmails.length > 0 ? JSON.stringify(ccEmails) : null,
        threadId: matchedThreadId,
        providerMessageId: messageId || null,
        snippet: snippet,
        metadata: JSON.stringify({
          rawHeaders: parsedHeaders,
          hasAttachments: files.length > 0,
          attachmentCount: files.length,
          spf: SPF,
          dkim: dkim,
          charsets: charsets,
        }),
      }).returning();

      console.log("[sendgrid-inbound] Email stored successfully:", { 
        id: inserted?.id,
        from: fromEmail, 
        subject, 
        contactId,
        organizationId,
        threadId: matchedThreadId 
      });

      res.status(200).send('OK');
    } catch (error: any) {
      console.error("[sendgrid-inbound] Error processing inbound email:", error);
      console.error("[sendgrid-inbound] Error stack:", error.stack);
      // Return 200 to prevent SendGrid retries, but log the error
      res.status(200).send('OK');
    }
  });

  // SendGrid Event webhook for delivery status updates
  app.post("/api/webhooks/sendgrid/events", async (req: Request, res: Response) => {
    try {
      // Verify webhook secret if configured
      const webhookSecret = process.env.SENDGRID_EVENT_WEBHOOK_SECRET;
      if (webhookSecret) {
        const tokenFromQuery = req.query.token as string;
        const tokenFromHeader = req.headers['x-sendgrid-webhook-token'] as string;
        if (tokenFromQuery !== webhookSecret && tokenFromHeader !== webhookSecret) {
          console.warn("Unauthorized event webhook attempt");
          return res.status(403).send('Forbidden');
        }
      }

      const events = Array.isArray(req.body) ? req.body : [req.body];
      
      // Helper function to normalize email status
      const normalizeEmailStatus = (sgEvent: string): string => {
        const statusMap: Record<string, string> = {
          'processed': 'queued', 'dropped': 'failed', 'deferred': 'queued',
          'delivered': 'delivered', 'bounce': 'bounced', 'blocked': 'blocked',
          'spam_report': 'spam', 'unsubscribe': 'unsubscribed', 'open': 'delivered', 'click': 'delivered',
        };
        return statusMap[sgEvent] || 'unknown';
      };

      for (const event of events) {
        const { sg_message_id, event: eventType } = event;
        
        if (sg_message_id && eventType) {
          // Extract the message ID (remove the filter ID suffix if present)
          const messageId = sg_message_id.split('.')[0];
          const normalizedStatus = normalizeEmailStatus(eventType);

          // Update the delivery status
          await db
            .update(communicationLog)
            .set({ 
              deliveryStatus: normalizedStatus,
              metadata: sql`
                CASE 
                  WHEN ${communicationLog.metadata} IS NULL THEN ${JSON.stringify({ lastEvent: event })}
                  ELSE jsonb_set(
                    COALESCE(${communicationLog.metadata}::jsonb, '{}'),
                    '{lastEvent}',
                    ${JSON.stringify(event)}::jsonb
                  )::text
                END
              `
            })
            .where(eq(communicationLog.providerMessageId, messageId));

          console.log("[sendgrid] Event received:", { messageId, eventType, normalizedStatus });
        }
      }

      res.status(200).send('OK');
    } catch (error: any) {
      console.error("Error processing SendGrid event:", error);
      res.status(200).send('OK'); // Return 200 to prevent retries
    }
  });

  // Public order collection redirect - looks up campaign by short code
  // URL format: /o/ABC123 redirects to /order-collection/:campaignId
  app.get("/o/:code", async (req: Request, res: Response) => {
    try {
      const { code } = req.params;
      const [campaign] = await db
        .select({ id: campaigns.id, shortCode: campaigns.shortCode, isActive: campaigns.isActive })
        .from(campaigns)
        .where(eq(campaigns.shortCode, code.toUpperCase()))
        .limit(1);

      if (!campaign) {
        return res.status(404).send(`
          <!DOCTYPE html>
          <html>
          <head><title>Campaign Not Found</title></head>
          <body style="font-family: sans-serif; text-align: center; padding: 50px;">
            <h1>Campaign Not Found</h1>
            <p>This order collection link is invalid or has expired.</p>
            <p>Please contact your fundraising coordinator for the correct link.</p>
          </body>
          </html>
        `);
      }

      if (!campaign.isActive) {
        return res.status(410).send(`
          <!DOCTYPE html>
          <html>
          <head><title>Campaign Inactive</title></head>
          <body style="font-family: sans-serif; text-align: center; padding: 50px;">
            <h1>Campaign Inactive</h1>
            <p>This fundraising campaign is no longer accepting orders.</p>
            <p>Please contact your fundraising coordinator for more information.</p>
          </body>
          </html>
        `);
      }

      // Redirect to the order collection form
      res.redirect(`/order-collection/${campaign.id}`);
    } catch (error) {
      console.error("Error redirecting order collection:", error);
      res.status(500).send("Error processing redirect");
    }
  });

  // Public redirect endpoint - must be registered before httpServer return
  // This is handled at root level with /s/:code pattern
  app.get("/s/:code", async (req: Request, res: Response) => {
    try {
      const { code } = req.params;
      const [shortUrl] = await db
        .select()
        .from(shortUrls)
        .where(eq(shortUrls.shortCode, code))
        .limit(1);

      if (!shortUrl) {
        return res.status(404).send("Short URL not found");
      }

      // Increment click count
      await db
        .update(shortUrls)
        .set({ clickCount: (shortUrl.clickCount || 0) + 1 })
        .where(eq(shortUrls.id, shortUrl.id));

      // Redirect to original URL
      res.redirect(shortUrl.originalUrl);
    } catch (error) {
      console.error("Error redirecting short URL:", error);
      res.status(500).send("Error processing redirect");
    }
  });

  // ===== PDF Generation Routes =====
  const { 
    generateOrderFormPdf, 
    generateSalesFlyerPdf, 
    generateHowWeDoItPdf, 
    generateInfoFlowPdf 
  } = await import('./pdf-service');

  // Generate Order Form PDF for a campaign
  app.get("/api/pdf/order-form/:campaignId", async (req: Request, res: Response) => {
    try {
      const { campaignId } = req.params;
      const pdfBytes = await generateOrderFormPdf(campaignId);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="order-form-${campaignId}.pdf"`);
      res.send(Buffer.from(pdfBytes));
    } catch (error: any) {
      console.error("Error generating order form PDF:", error);
      res.status(500).json({ error: error.message || "Failed to generate PDF" });
    }
  });

  // Generate Sales Flyer PDF for a campaign
  app.get("/api/pdf/sales-flyer/:campaignId", async (req: Request, res: Response) => {
    try {
      const { campaignId } = req.params;
      const pdfBytes = await generateSalesFlyerPdf(campaignId);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="sales-flyer-${campaignId}.pdf"`);
      res.send(Buffer.from(pdfBytes));
    } catch (error: any) {
      console.error("Error generating sales flyer PDF:", error);
      res.status(500).json({ error: error.message || "Failed to generate PDF" });
    }
  });

  // Generate How We Do It PDF (static, no campaign needed)
  app.get("/api/pdf/how-we-do-it", async (req: Request, res: Response) => {
    try {
      const pdfBytes = await generateHowWeDoItPdf();
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="how-we-do-it.pdf"');
      res.send(Buffer.from(pdfBytes));
    } catch (error: any) {
      console.error("Error generating how-we-do-it PDF:", error);
      res.status(500).json({ error: error.message || "Failed to generate PDF" });
    }
  });

  // Generate Information Flow PDF (optional campaign for dates)
  app.get("/api/pdf/info-flow/:campaignId?", async (req: Request, res: Response) => {
    try {
      const { campaignId } = req.params;
      const pdfBytes = await generateInfoFlowPdf(campaignId);
      
      const filename = campaignId ? `info-flow-${campaignId}.pdf` : 'info-flow.pdf';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(Buffer.from(pdfBytes));
    } catch (error: any) {
      console.error("Error generating info flow PDF:", error);
      res.status(500).json({ error: error.message || "Failed to generate PDF" });
    }
  });

  // Create artifact entry in communication log
  app.post("/api/artifacts", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const { contactId, campaignId, organizationId, name, description, attachments } = req.body;
      
      // At least one association is required
      if (!contactId && !campaignId && !organizationId) {
        return res.status(400).json({ error: "At least one of contactId, campaignId, or organizationId is required" });
      }
      
      // Attachments must be provided for artifacts
      if (!attachments || (typeof attachments === 'string' && attachments === '[]') || 
          (Array.isArray(attachments) && attachments.length === 0)) {
        return res.status(400).json({ error: "At least one file attachment is required" });
      }
      
      // Get user info for sender initials
      const [user] = await db.select().from(users).where(eq(users.id, req.session.userId!)).limit(1);
      const senderInitials = user?.firstName && user?.lastName 
        ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
        : user?.username?.substring(0, 2).toUpperCase() || 'SYS';
      
      const attachmentsStr = typeof attachments === 'string' ? attachments : JSON.stringify(attachments);
      
      await db.insert(communicationLog).values({
        contactId: contactId || null,
        campaignId: campaignId || null,
        organizationId: organizationId || null,
        type: "artifact",
        direction: "internal",
        subject: name || "File Upload",
        content: description || null,
        senderInitials,
        attachments: attachmentsStr,
      });
      
      res.status(201).json({ success: true });
    } catch (error: any) {
      console.error("Error creating artifact:", error);
      res.status(500).json({ error: error.message || "Failed to create artifact" });
    }
  });

  // API endpoint to manually trigger follow-up processing (can be called by cron/scheduler)
  app.post("/api/sms-automation/process-follow-ups", async (req: Request, res: Response) => {
    try {
      const { processPendingFollowUps } = await import("./sms-automation-service");
      const sentCount = await processPendingFollowUps();
      res.json({ success: true, sentCount });
    } catch (error: any) {
      console.error("Error processing follow-ups:", error);
      res.status(500).json({ error: error.message || "Failed to process follow-ups" });
    }
  });

  // API endpoint to get SMS automation status
  app.get("/api/sms-automation/status", async (req: Request, res: Response) => {
    try {
      const { isWithinBusinessHours } = await import("./sms-automation-service");
      const config = await configService.get();
      const smsAutomation = (config as any).smsAutomation || {};
      
      res.json({
        businessHours: {
          enabled: smsAutomation.businessHours?.enabled || false,
          currentlyOpen: isWithinBusinessHours(),
          timezone: smsAutomation.businessHours?.timezone || 'America/New_York',
          startTime: smsAutomation.businessHours?.startTime || '09:00',
          endTime: smsAutomation.businessHours?.endTime || '17:00',
          activeDays: smsAutomation.businessHours?.activeDays || []
        },
        keywordTriggers: {
          enabled: smsAutomation.keywordTriggers?.enabled || false,
          count: (smsAutomation.keywordTriggers?.triggers || []).length
        },
        inactivityFollowUp: {
          enabled: smsAutomation.inactivityFollowUp?.enabled || false,
          rulesCount: (smsAutomation.inactivityFollowUp?.rules || []).length
        }
      });
    } catch (error: any) {
      console.error("Error getting SMS automation status:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Start follow-up processor interval (every 5 minutes)
  setInterval(async () => {
    try {
      const { processPendingFollowUps } = await import("./sms-automation-service");
      const sentCount = await processPendingFollowUps();
      if (sentCount > 0) {
        console.log(`SMS follow-up processor: sent ${sentCount} messages`);
      }
    } catch (error) {
      console.error("Error in follow-up processor interval:", error);
    }
  }, 5 * 60 * 1000); // Every 5 minutes

  // ============================================================
  // Email Inbox Routes
  // ============================================================

  // Get email thread by ID (from communication log)
  app.get("/api/gmail/thread/:threadId", async (req: Request, res: Response) => {
    try {
      const { threadId } = req.params;
      
      // Get messages from communication log with this threadId
      const messages = await db.select()
        .from(communicationLog)
        .where(and(
          eq(communicationLog.type, 'email'),
          eq(communicationLog.threadId, threadId)
        ))
        .orderBy(asc(communicationLog.createdAt));
      
      res.json({ messages });
    } catch (error: any) {
      console.error("Error getting thread:", error);
      res.status(500).json({ error: error.message || "Failed to get thread" });
    }
  });

  // Search emails by contact email address (from communication log)
  app.get("/api/gmail/contact/:contactId", async (req: Request, res: Response) => {
    try {
      const { contactId } = req.params;
      
      // Get contact email
      const [contact] = await db.select().from(contacts).where(eq(contacts.id, contactId));
      if (!contact || !contact.email) {
        return res.json({ messages: [], threads: [] });
      }
      
      // Get email communication log entries for this contact
      const logEntries = await db
        .select()
        .from(communicationLog)
        .where(
          and(
            eq(communicationLog.type, "email"),
            or(
              eq(communicationLog.contactId, contactId),
              sql`${communicationLog.fromEmail} = ${contact.email}`,
              sql`${communicationLog.toEmails}::text LIKE ${'%' + contact.email + '%'}`
            )
          )
        )
        .orderBy(desc(communicationLog.createdAt))
        .limit(50);
      
      // Get sender email from SendGrid config
      const { checkSendGridStatus } = await import("./sendgrid-service");
      const sgStatus = await checkSendGridStatus();
      const myEmail = sgStatus.fromEmail || "noreply@example.com";
      
      // Transform communication log entries to email format
      const messages = logEntries.map(entry => ({
        id: entry.id,
        threadId: entry.threadId || entry.id,
        subject: entry.subject || "(No Subject)",
        from: entry.direction === "inbound" ? (entry.fromEmail || contact.email) : myEmail,
        fromEmail: entry.direction === "inbound" ? (entry.fromEmail || contact.email) : myEmail,
        to: entry.toEmails ? JSON.parse(entry.toEmails) : [],
        cc: entry.ccEmails ? JSON.parse(entry.ccEmails) : [],
        date: entry.createdAt,
        snippet: entry.snippet || entry.content?.substring(0, 100) || "",
        body: entry.content || "",
        bodyHtml: entry.contentHtml || "",
        isUnread: !entry.isResolved,
        labels: [entry.direction, entry.deliveryStatus].filter(Boolean),
        direction: entry.direction,
        provider: entry.provider,
      }));
      
      // Group by thread
      const threadMap = new Map<string, typeof messages>();
      for (const msg of messages) {
        const existing = threadMap.get(msg.threadId) || [];
        existing.push(msg);
        threadMap.set(msg.threadId, existing);
      }
      
      const threads = Array.from(threadMap.entries()).map(([threadId, msgs]) => ({
        threadId,
        subject: msgs[0].subject,
        latestDate: msgs[0].date,
        messageCount: msgs.length,
        hasUnread: msgs.some(m => m.isUnread),
        snippet: msgs[0].snippet,
        participants: Array.from(new Set(msgs.flatMap(m => [m.fromEmail, ...m.to]))).filter(e => e !== myEmail),
      }));
      
      res.json({ 
        messages: messages.slice(0, 50), 
        threads: threads.slice(0, 20),
        contactEmail: contact.email 
      });
    } catch (error: any) {
      console.error("Error getting contact emails:", error);
      res.status(500).json({ error: error.message || "Failed to get emails" });
    }
  });

  // Get single email message (from communication log)
  app.get("/api/gmail/message/:messageId", async (req: Request, res: Response) => {
    try {
      const { messageId } = req.params;
      
      // Get message from communication log
      const [message] = await db.select()
        .from(communicationLog)
        .where(eq(communicationLog.id, messageId))
        .limit(1);
      
      if (!message) {
        return res.status(404).json({ error: "Message not found" });
      }
      
      // Mark as read (resolved)
      if (!message.isResolved) {
        await db.update(communicationLog)
          .set({ isResolved: true })
          .where(eq(communicationLog.id, messageId));
      }
      
      res.json({
        id: message.id,
        threadId: message.threadId || message.id,
        subject: message.subject || "(No Subject)",
        from: message.fromEmail || "Unknown",
        fromEmail: message.fromEmail,
        to: message.toEmails ? JSON.parse(message.toEmails) : [],
        date: message.createdAt,
        snippet: message.snippet || message.content?.substring(0, 100) || "",
        body: message.content || "",
        bodyHtml: message.contentHtml || "",
        isUnread: false,
        direction: message.direction,
        provider: message.provider,
      });
    } catch (error: any) {
      console.error("Error getting message:", error);
      res.status(500).json({ error: error.message || "Failed to get message" });
    }
  });

  // Email inbox - get recent inbound emails (from communication log)
  app.get("/api/email-inbox", async (req: Request, res: Response) => {
    try {
      // Get sender email from SendGrid config
      const { checkSendGridStatus } = await import("./sendgrid-service");
      const sgStatus = await checkSendGridStatus();
      const myEmail = sgStatus.fromEmail || "noreply@example.com";
      
      // Get all inbound email entries with contact info (matching SMS inbox pattern)
      const inboundEmails = await db.select({
        id: communicationLog.id,
        contactId: communicationLog.contactId,
        campaignId: communicationLog.campaignId,
        organizationId: communicationLog.organizationId,
        subject: communicationLog.subject,
        content: communicationLog.content,
        contentHtml: communicationLog.contentHtml,
        fromEmail: communicationLog.fromEmail,
        toEmails: communicationLog.toEmails,
        ccEmails: communicationLog.ccEmails,
        threadId: communicationLog.threadId,
        snippet: communicationLog.snippet,
        isResolved: communicationLog.isResolved,
        provider: communicationLog.provider,
        deliveryStatus: communicationLog.deliveryStatus,
        createdAt: communicationLog.createdAt,
        contactFirstName: contacts.firstName,
        contactLastName: contacts.lastName,
        contactEmail: contacts.email,
        organizationName: organizations.name,
      })
      .from(communicationLog)
      .leftJoin(contacts, eq(communicationLog.contactId, contacts.id))
      .leftJoin(organizations, eq(communicationLog.organizationId, organizations.id))
      .where(
        and(
          eq(communicationLog.type, 'email'),
          eq(communicationLog.direction, 'inbound')
        )
      )
      .orderBy(desc(communicationLog.createdAt))
      .limit(100);

      // Get outbound thread IDs for reply detection
      const outboundThreads = await db.select({
        threadId: communicationLog.threadId,
        createdAt: communicationLog.createdAt,
        contactId: communicationLog.contactId,
      })
      .from(communicationLog)
      .where(
        and(
          eq(communicationLog.type, 'email'),
          eq(communicationLog.direction, 'outbound')
        )
      );
      
      // Build set of threads that have been replied to
      const sentThreads = new Set(
        outboundThreads
          .filter(l => l.threadId)
          .map(l => l.threadId)
      );

      // Transform to expected format with contact info
      const messagesWithStatus = inboundEmails.map(entry => {
        const hasReply = sentThreads.has(entry.threadId || '');
        const isResolved = entry.isResolved || false;
        // Email needs reply if it's inbound, hasn't been replied to, and isn't resolved
        const needsReply = !hasReply && !isResolved;
        
        return {
          id: entry.id,
          contactId: entry.contactId,
          campaignId: entry.campaignId,
          organizationId: entry.organizationId,
          threadId: entry.threadId || entry.id,
          subject: entry.subject || "(No Subject)",
          from: entry.contactId 
            ? `${entry.contactFirstName} ${entry.contactLastName}`
            : (entry.fromEmail || "Unknown"),
          fromEmail: entry.fromEmail || "",
          to: entry.toEmails ? JSON.parse(entry.toEmails) : [myEmail],
          cc: entry.ccEmails ? JSON.parse(entry.ccEmails) : [],
          date: entry.createdAt,
          snippet: entry.snippet || entry.content?.substring(0, 100) || "",
          body: entry.content || "",
          bodyHtml: entry.contentHtml || "",
          isUnread: needsReply,
          labels: [entry.deliveryStatus].filter(Boolean),
          hasReply,
          needsReply,
          isResolved,
          provider: entry.provider,
          // Contact info for display
          contactFirstName: entry.contactFirstName,
          contactLastName: entry.contactLastName,
          contactEmail: entry.contactEmail,
          organizationName: entry.organizationName,
        };
      });
      
      const needsReplyCount = messagesWithStatus.filter(m => m.needsReply).length;
      
      res.json({ 
        messages: messagesWithStatus,
        needsReplyCount,
        myEmail 
      });
    } catch (error: any) {
      console.error("Error fetching email inbox:", error);
      res.status(500).json({ error: "Failed to fetch email inbox" });
    }
  });

  // Mark email as resolved (no reply needed)
  app.patch("/api/email-inbox/:messageId/resolve", async (req: Request, res: Response) => {
    try {
      const { messageId } = req.params;
      
      // Try to find by ID first, then by providerMessageId
      let [existing] = await db.select()
        .from(communicationLog)
        .where(eq(communicationLog.id, messageId))
        .limit(1);
      
      if (!existing) {
        [existing] = await db.select()
          .from(communicationLog)
          .where(eq(communicationLog.providerMessageId, messageId))
          .limit(1);
      }
      
      if (existing) {
        // Update existing record
        await db.update(communicationLog)
          .set({ isResolved: true })
          .where(eq(communicationLog.id, existing.id));
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Message not found" });
      }
    } catch (error: any) {
      console.error("Error resolving email:", error);
      res.status(500).json({ error: "Failed to resolve email" });
    }
  });

  // Link orphan email to a contact (matching SMS pattern)
  app.patch("/api/email-inbox/:id/link", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { contactId } = req.body;

      if (!contactId) {
        return res.status(400).json({ error: "contactId is required" });
      }

      // Get the contact to retrieve organizationId
      const contact = await storage.getContact(contactId);
      if (!contact) {
        return res.status(404).json({ error: "Contact not found" });
      }

      // Update the email with contact and organization info
      await db.update(communicationLog)
        .set({ 
          contactId,
          organizationId: contact.organizationId
        })
        .where(eq(communicationLog.id, id));

      res.json({ success: true, contactId, organizationId: contact.organizationId });
    } catch (error) {
      console.error("Error linking email to contact:", error);
      res.status(500).json({ error: "Failed to link email to contact" });
    }
  });

  // Create dummy inbound email for testing orphan email flow
  app.post("/api/email-inbox/dummy", async (req: Request, res: Response) => {
    try {
      const { fromEmail, fromName, subject, content } = req.body;
      
      const dummyEmail = {
        type: 'email' as const,
        direction: 'inbound' as const,
        subject: subject || "Test Email - Fundraising Inquiry",
        content: content || "Hello, I am interested in learning more about your fundraising program. Can someone please contact me?",
        fromEmail: fromEmail || `test${Date.now()}@example.com`,
        provider: 'dummy',
        deliveryStatus: 'received',
        snippet: (content || "Hello, I am interested in learning more...").substring(0, 100),
        threadId: `thread-${Date.now()}`,
        isResolved: false,
      };
      
      const [created] = await db.insert(communicationLog)
        .values(dummyEmail)
        .returning();
      
      res.status(201).json({ 
        success: true, 
        message: "Dummy inbound email created",
        email: created 
      });
    } catch (error: any) {
      console.error("Error creating dummy email:", error);
      res.status(500).json({ error: "Failed to create dummy email" });
    }
  });

  return httpServer;
}
