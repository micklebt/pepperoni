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
      
      const updated = await storage.updateContact(req.params.id, parseResult.data);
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

  app.put("/api/orders/:id", async (req: Request, res: Response) => {
    try {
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
      
      const updated = await storage.updateOrder(req.params.id, updateData);
      if (!updated) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating order:", error);
      res.status(500).json({ error: "Failed to update order" });
    }
  });

  app.delete("/api/orders/:id", async (req: Request, res: Response) => {
    try {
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

  return httpServer;
}
