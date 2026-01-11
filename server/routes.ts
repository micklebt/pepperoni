import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertContactSchema, insertOrganizationSchema, insertOrderSchema, insertDeliverySchema, insertFeedbackSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Lead Inquiry endpoint - creates organization and contact together
  app.post("/api/leads", async (req: Request, res: Response) => {
    try {
      const data = req.body;
      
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
        notes: `Goal: $${data.fundraiserGoal || 'Not specified'}, Participants: ${data.participantCount || 'Not specified'}, Preferred Start: ${data.preferredStartDate || 'Not specified'}`,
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
      const data = req.body;
      
      // Calculate totals
      const items = data.items || [];
      const subtotal = items.reduce((sum: number, item: any) => sum + (item.quantity * item.unitPrice), 0);
      const tax = subtotal * 0.06;
      const total = subtotal + tax;
      
      // Generate order number
      const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}`;
      
      // Create order
      const order = await storage.createOrder({
        campaignId: data.campaignId || null,
        orderNumber,
        status: "submitted",
        subtotal: subtotal.toString(),
        tax: tax.toString(),
        total: total.toString(),
        submittedAt: new Date(),
        notes: `Contact: ${data.contactName} (${data.contactEmail}), Org: ${data.organizationName}. ${data.notes || ''}`,
      });
      
      // Create line items
      for (const item of items) {
        if (item.quantity > 0) {
          await storage.createOrderLineItem({
            orderId: order.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice.toString(),
            lineTotal: (item.quantity * item.unitPrice).toString(),
            participantName: item.participantName || null,
          });
        }
      }
      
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
      const data = req.body;
      
      const delivery = await storage.createDelivery({
        orderId: data.orderId,
        status: data.status || "scheduled",
        scheduledDate: data.scheduledDate ? new Date(data.scheduledDate) : null,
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
      const data = req.body;
      
      const feedback = await storage.createFeedback({
        campaignId: data.campaignId || null,
        contactId: data.contactId || null,
        rating: data.overallRating,
        productQuality: data.productQuality || null,
        deliveryExperience: data.deliveryExperience || null,
        overallSatisfaction: data.overallRating,
        wouldRecommend: data.wouldRecommend || false,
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
