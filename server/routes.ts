import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";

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
  items: z.array(orderLineItemSchema),
  notes: z.string().optional().nullable(),
});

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

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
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
        phone: data.phone || null,
        role: data.role || null,
        isPrimary: true,
        leadStatus: "new",
        leadSource: data.leadSource || "Web Form",
        notes: goalInfo.length > 0 ? goalInfo.join(", ") : null,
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
      
      // Calculate totals as numbers first
      const subtotalNum = validItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
      const taxNum = subtotalNum * 0.06;
      const totalNum = subtotalNum + taxNum;
      
      // Generate order number
      const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}`;
      
      // Create order with string values for decimal columns
      const order = await storage.createOrder({
        campaignId: data.campaignId || null,
        orderNumber,
        status: "submitted",
        subtotal: subtotalNum.toFixed(2),
        tax: taxNum.toFixed(2),
        total: totalNum.toFixed(2),
        submittedAt: new Date(),
        notes: `Contact: ${data.contactName} (${data.contactEmail}), Org: ${data.organizationName}. ${data.notes || ''}`.trim(),
      });
      
      // Store line item details in order notes for demo (products table not seeded)
      // In production, you would create actual line items with foreign keys to products
      const lineItemNotes = validItems.map(item => 
        `${item.productName} x${item.quantity} @ $${item.unitPrice.toFixed(2)}`
      ).join("; ");
      
      // Update order notes with line items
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

  // Get products (sample products for now)
  app.get("/api/products", async (req: Request, res: Response) => {
    try {
      const products = await storage.getProducts();
      
      // If no products exist, return sample products
      if (products.length === 0) {
        res.json([
          { id: "prod-1", name: "Classic Pepperoni Roll", unitPrice: "3.50", fundraiserPrice: "3.50", description: "Our signature recipe", isActive: true },
          { id: "prod-2", name: "Cheese Lovers Roll", unitPrice: "3.50", fundraiserPrice: "3.50", description: "Extra mozzarella", isActive: true },
          { id: "prod-3", name: "Spicy Jalapeño Roll", unitPrice: "4.00", fundraiserPrice: "4.00", description: "With jalapeño kick", isActive: true },
          { id: "prod-4", name: "Supreme Roll", unitPrice: "4.50", fundraiserPrice: "4.50", description: "Loaded with toppings", isActive: true },
          { id: "prod-5", name: "Party Pack (12 rolls)", unitPrice: "36.00", fundraiserPrice: "36.00", description: "Perfect for gatherings", isActive: true },
        ]);
      } else {
        res.json(products);
      }
    } catch (error) {
      console.error("Error fetching products:", error);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  return httpServer;
}
