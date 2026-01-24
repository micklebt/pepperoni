import "dotenv/config";
import { db } from "../server/db";
import { 
  organizations, contacts, products, campaigns, 
  orders, orderLineItems, deliveries, payments, feedback, communicationLog 
} from "../shared/schema";
import { sql } from "drizzle-orm";

async function seed() {
  console.log("Seeding database with demo data...\n");

  // Clear existing data (in reverse order of dependencies)
  console.log("Clearing existing data...");
  await db.delete(communicationLog);
  await db.delete(feedback);
  await db.delete(payments);
  await db.delete(deliveries);
  await db.delete(orderLineItems);
  await db.delete(orders);
  await db.delete(campaigns);
  await db.delete(contacts);
  await db.delete(organizations);
  await db.delete(products);

  // Seed Products
  console.log("Seeding products...");
  const [prod1, prod2, prod3, prod4, prod5] = await db.insert(products).values([
    { name: "Classic Pepperoni Roll", description: "Our signature recipe - a perfect blend of pepperoni and cheese", sku: "PPR-001", unitPrice: "3.50", fundraiserPrice: "3.50", isActive: true },
    { name: "Cheese Lovers Roll", description: "Extra mozzarella for cheese enthusiasts", sku: "PPR-002", unitPrice: "3.50", fundraiserPrice: "3.50", isActive: true },
    { name: "Spicy Jalapeño Roll", description: "With a jalapeño kick for those who like it hot", sku: "PPR-003", unitPrice: "4.00", fundraiserPrice: "4.00", isActive: true },
    { name: "Supreme Roll", description: "Loaded with pepperoni, sausage, and extra cheese", sku: "PPR-004", unitPrice: "4.50", fundraiserPrice: "4.50", isActive: true },
    { name: "Party Pack (12 rolls)", description: "Perfect for gatherings - 12 classic rolls", sku: "PPR-PP12", unitPrice: "36.00", fundraiserPrice: "36.00", isActive: true },
  ]).returning();

  // Seed Organizations with varying statuses
  console.log("Seeding organizations...");
  const orgs = await db.insert(organizations).values([
    { name: "Lincoln Elementary PTA", type: "School", address: "100 Lincoln Ave", city: "Morgantown", state: "WV", zipCode: "26505", phone: "(304) 555-0101", email: "pta@lincoln-elem.edu" },
    { name: "First Baptist Youth Group", type: "Church", address: "200 Faith Street", city: "Fairmont", state: "WV", zipCode: "26554", phone: "(304) 555-0102", email: "youth@firstbaptist.org" },
    { name: "Mountaineer Little League", type: "Sports Team", address: "300 Stadium Drive", city: "Clarksburg", state: "WV", zipCode: "26301", phone: "(304) 555-0103", email: "coach@mtrlittleleague.com" },
    { name: "Westview High Band Boosters", type: "School", address: "400 Education Blvd", city: "Bridgeport", state: "WV", zipCode: "26330", phone: "(304) 555-0104", email: "boosters@westviewband.org" },
    { name: "Community Volunteer Corps", type: "Nonprofit", address: "500 Main Street", city: "Grafton", state: "WV", zipCode: "26354", phone: "(304) 555-0105", email: "info@communitycorps.org" },
    { name: "Riverside Soccer Club", type: "Sports Team", address: "600 River Road", city: "Weston", state: "WV", zipCode: "26452", phone: "(304) 555-0106", email: "admin@riversidesoccer.net" },
    { name: "St. Mary's School", type: "School", address: "700 Church Lane", city: "Star City", state: "WV", zipCode: "26505", phone: "(304) 555-0107", email: "office@stmarysschool.edu" },
  ]).returning();

  // Seed Contacts with varying lead statuses
  console.log("Seeding contacts...");
  const contactData = await db.insert(contacts).values([
    // New leads
    { organizationId: orgs[5].id, firstName: "Tom", lastName: "Roberts", email: "tom.roberts@riversidesoccer.net", phone: "(304) 555-2106", role: "Coach", isPrimary: true, leadStatus: "new", leadSource: "Web Form", notes: "Interested in spring fundraiser" },
    { organizationId: orgs[6].id, firstName: "Linda", lastName: "Garcia", email: "linda.garcia@stmarysschool.edu", phone: "(304) 555-2107", role: "Administrator", isPrimary: true, leadStatus: "new", leadSource: "Referral", notes: "Referred by Lincoln Elementary" },
    // Contacted
    { organizationId: orgs[4].id, firstName: "Robert", lastName: "Brown", email: "robert.brown@communitycorps.org", phone: "(304) 555-2105", role: "Director", isPrimary: true, leadStatus: "contacted", leadSource: "Phone", notes: "Called back, interested in fall campaign" },
    // Qualified
    { organizationId: orgs[3].id, firstName: "Emily", lastName: "Davis", email: "emily.davis@westviewband.org", phone: "(304) 555-2104", role: "Parent/Volunteer", isPrimary: true, leadStatus: "qualified", leadSource: "Facebook", notes: "Band trip fundraiser, 60 participants" },
    // Converted (active fundraisers)
    { organizationId: orgs[0].id, firstName: "Sarah", lastName: "Johnson", email: "sarah.johnson@lincoln-elem.edu", phone: "(304) 555-2101", role: "Parent/Volunteer", isPrimary: true, leadStatus: "converted", leadSource: "Referral", notes: "Annual spring fundraiser coordinator" },
    { organizationId: orgs[1].id, firstName: "Michael", lastName: "Williams", email: "michael.williams@firstbaptist.org", phone: "(304) 555-2102", role: "Director", isPrimary: true, leadStatus: "converted", leadSource: "Google Search", notes: "Summer mission trip fundraiser" },
    { organizationId: orgs[2].id, firstName: "Jennifer", lastName: "Miller", email: "jennifer.miller@mtrlittleleague.com", phone: "(304) 555-2103", role: "Coach", isPrimary: true, leadStatus: "converted", leadSource: "Past Customer", notes: "Repeat customer - 3rd year" },
  ]).returning();

  // Seed Campaigns at different stages
  console.log("Seeding campaigns...");
  const campaignData = await db.insert(campaigns).values([
    // Pending - just approved
    { organizationId: orgs[3].id, contactId: contactData[3].id, name: "Band Trip 2026", goalAmount: "5000.00", status: "pending", startDate: new Date("2026-02-01"), endDate: new Date("2026-02-28"), participantCount: 60, notes: "Fundraiser for Washington DC trip" },
    // Active - collecting orders
    { organizationId: orgs[0].id, contactId: contactData[4].id, name: "Spring Fundraiser 2026", goalAmount: "3000.00", status: "active", startDate: new Date("2026-01-15"), endDate: new Date("2026-01-31"), cutoffDate: new Date("2026-01-28"), participantCount: 45, notes: "Annual PTA fundraiser" },
    // Collecting - orders coming in
    { organizationId: orgs[1].id, contactId: contactData[5].id, name: "Mission Trip 2026", goalAmount: "4000.00", status: "collecting", startDate: new Date("2026-01-10"), endDate: new Date("2026-01-25"), cutoffDate: new Date("2026-01-22"), participantCount: 30, notes: "Summer mission trip funding" },
    // Submitted - orders finalized
    { organizationId: orgs[2].id, contactId: contactData[6].id, name: "Equipment Fund 2026", goalAmount: "2500.00", status: "submitted", startDate: new Date("2026-01-01"), endDate: new Date("2026-01-15"), cutoffDate: new Date("2026-01-12"), expectedDeliveryDate: new Date("2026-01-25"), participantCount: 35, notes: "New equipment for spring season" },
    // Production - being made
    { organizationId: orgs[0].id, contactId: contactData[4].id, name: "Fall Fundraiser 2025", goalAmount: "2800.00", status: "production", startDate: new Date("2025-11-01"), endDate: new Date("2025-11-15"), cutoffDate: new Date("2025-11-12"), expectedDeliveryDate: new Date("2025-11-22"), participantCount: 42, notes: "Previous campaign - in production" },
    // Scheduled - delivery scheduled
    { organizationId: orgs[1].id, contactId: contactData[5].id, name: "Holiday Fundraiser 2025", goalAmount: "3500.00", status: "scheduled", startDate: new Date("2025-10-15"), endDate: new Date("2025-10-31"), expectedDeliveryDate: new Date("2025-11-10"), participantCount: 28, notes: "Holiday fundraiser - delivery scheduled" },
    // Delivered
    { organizationId: orgs[2].id, contactId: contactData[6].id, name: "Summer Camp Fund 2025", goalAmount: "2000.00", status: "delivered", startDate: new Date("2025-09-01"), endDate: new Date("2025-09-15"), expectedDeliveryDate: new Date("2025-09-25"), participantCount: 32, notes: "Successful delivery completed" },
    // Completed
    { organizationId: orgs[0].id, contactId: contactData[4].id, name: "Spring Fundraiser 2025", goalAmount: "2500.00", status: "completed", startDate: new Date("2025-03-01"), endDate: new Date("2025-03-15"), expectedDeliveryDate: new Date("2025-03-25"), participantCount: 40, notes: "Successfully raised $2,847!" },
  ]).returning();

  // Seed Orders at different stages
  console.log("Seeding orders...");
  const orderData = await db.insert(orders).values([
    // Draft
    { campaignId: campaignData[0].id, orderNumber: "ORD-2026-001", status: "draft", subtotal: "0.00", tax: "0.00", total: "0.00", notes: "Pending order collection" },
    // Submitted
    { campaignId: campaignData[1].id, orderNumber: "ORD-2026-002", status: "submitted", subtotal: "1250.00", tax: "75.00", total: "1325.00", submittedAt: new Date("2026-01-20"), notes: "Order submitted, awaiting payment" },
    // Invoiced
    { campaignId: campaignData[2].id, orderNumber: "ORD-2026-003", status: "submitted", subtotal: "980.00", tax: "58.80", total: "1038.80", submittedAt: new Date("2026-01-18"), notes: "Invoice sent" },
    // Paid
    { campaignId: campaignData[3].id, orderNumber: "ORD-2026-004", status: "paid", subtotal: "875.50", tax: "52.53", total: "928.03", submittedAt: new Date("2026-01-10"), notes: "Payment received" },
    // In Production
    { campaignId: campaignData[4].id, orderNumber: "ORD-2025-005", status: "in_production", subtotal: "1100.00", tax: "66.00", total: "1166.00", submittedAt: new Date("2025-11-08"), notes: "Production started 11/15" },
    // Ready for delivery
    { campaignId: campaignData[5].id, orderNumber: "ORD-2025-006", status: "ready", subtotal: "1450.00", tax: "87.00", total: "1537.00", submittedAt: new Date("2025-10-28"), notes: "Ready for delivery" },
    // Delivered
    { campaignId: campaignData[6].id, orderNumber: "ORD-2025-007", status: "delivered", subtotal: "720.00", tax: "43.20", total: "763.20", submittedAt: new Date("2025-09-12"), notes: "Successfully delivered" },
    // Completed previous campaign
    { campaignId: campaignData[7].id, orderNumber: "ORD-2025-008", status: "delivered", subtotal: "950.00", tax: "57.00", total: "1007.00", submittedAt: new Date("2025-03-12"), notes: "All done - great fundraiser!" },
  ]).returning();

  // Seed Order Line Items
  console.log("Seeding order line items...");
  await db.insert(orderLineItems).values([
    // Order 2 items
    { orderId: orderData[1].id, productId: prod1.id, quantity: 200, unitPrice: "3.50", lineTotal: "700.00", participantName: "Various" },
    { orderId: orderData[1].id, productId: prod2.id, quantity: 100, unitPrice: "3.50", lineTotal: "350.00", participantName: "Various" },
    { orderId: orderData[1].id, productId: prod3.id, quantity: 50, unitPrice: "4.00", lineTotal: "200.00", participantName: "Various" },
    // Order 3 items
    { orderId: orderData[2].id, productId: prod1.id, quantity: 180, unitPrice: "3.50", lineTotal: "630.00", participantName: "Youth Group" },
    { orderId: orderData[2].id, productId: prod4.id, quantity: 50, unitPrice: "4.50", lineTotal: "225.00", participantName: "Youth Group" },
    { orderId: orderData[2].id, productId: prod5.id, quantity: 3, unitPrice: "36.00", lineTotal: "108.00", participantName: "Youth Group" },
    // Order 4 items
    { orderId: orderData[3].id, productId: prod1.id, quantity: 150, unitPrice: "3.50", lineTotal: "525.00", participantName: "Team Players" },
    { orderId: orderData[3].id, productId: prod2.id, quantity: 75, unitPrice: "3.50", lineTotal: "262.50", participantName: "Team Players" },
    { orderId: orderData[3].id, productId: prod3.id, quantity: 22, unitPrice: "4.00", lineTotal: "88.00", participantName: "Team Players" },
    // Order 5 items
    { orderId: orderData[4].id, productId: prod1.id, quantity: 220, unitPrice: "3.50", lineTotal: "770.00" },
    { orderId: orderData[4].id, productId: prod4.id, quantity: 60, unitPrice: "4.50", lineTotal: "270.00" },
    { orderId: orderData[4].id, productId: prod5.id, quantity: 2, unitPrice: "36.00", lineTotal: "72.00" },
    // Order 6 items
    { orderId: orderData[5].id, productId: prod1.id, quantity: 280, unitPrice: "3.50", lineTotal: "980.00" },
    { orderId: orderData[5].id, productId: prod2.id, quantity: 100, unitPrice: "3.50", lineTotal: "350.00" },
    { orderId: orderData[5].id, productId: prod3.id, quantity: 30, unitPrice: "4.00", lineTotal: "120.00" },
    // Order 7 items
    { orderId: orderData[6].id, productId: prod1.id, quantity: 120, unitPrice: "3.50", lineTotal: "420.00" },
    { orderId: orderData[6].id, productId: prod2.id, quantity: 60, unitPrice: "3.50", lineTotal: "210.00" },
    { orderId: orderData[6].id, productId: prod3.id, quantity: 25, unitPrice: "4.00", lineTotal: "100.00" },
  ]);

  // Seed Payments
  console.log("Seeding payments...");
  await db.insert(payments).values([
    { orderId: orderData[1].id, amount: "500.00", status: "partial", method: "check", referenceNumber: "CHK-4521", paidAt: new Date("2026-01-22"), notes: "Partial payment received" },
    { orderId: orderData[3].id, amount: "928.03", status: "paid", method: "check", referenceNumber: "CHK-4498", paidAt: new Date("2026-01-12"), notes: "Paid in full" },
    { orderId: orderData[4].id, amount: "1166.00", status: "paid", method: "card", referenceNumber: "TXN-78234", paidAt: new Date("2025-11-10"), notes: "Credit card payment" },
    { orderId: orderData[5].id, amount: "1537.00", status: "paid", method: "check", referenceNumber: "CHK-4412", paidAt: new Date("2025-11-02"), notes: "Full payment" },
    { orderId: orderData[6].id, amount: "763.20", status: "paid", method: "check", referenceNumber: "CHK-4356", paidAt: new Date("2025-09-18"), notes: "Paid" },
    { orderId: orderData[7].id, amount: "1007.00", status: "paid", method: "cash", paidAt: new Date("2025-03-18"), notes: "Cash payment at delivery" },
  ]);

  // Seed Deliveries
  console.log("Seeding deliveries...");
  const deliveryData = await db.insert(deliveries).values([
    // Scheduled
    { orderId: orderData[3].id, status: "scheduled", scheduledDate: new Date("2026-01-25"), scheduledTimeWindow: "10:00 AM - 12:00 PM", deliveryAddress: "300 Stadium Drive", deliveryCity: "Clarksburg", deliveryState: "WV", deliveryZip: "26301", notes: "Call 30 min before arrival" },
    // Scheduled
    { orderId: orderData[5].id, status: "scheduled", scheduledDate: new Date("2025-11-10"), scheduledTimeWindow: "2:00 PM - 4:00 PM", deliveryAddress: "200 Faith Street", deliveryCity: "Fairmont", deliveryState: "WV", deliveryZip: "26554", driverName: "Mike Johnson", driverPhone: "(304) 555-8001", notes: "Side entrance" },
    // In Transit
    { orderId: orderData[4].id, status: "in_transit", scheduledDate: new Date("2025-11-22"), scheduledTimeWindow: "10:00 AM - 12:00 PM", deliveryAddress: "100 Lincoln Ave", deliveryCity: "Morgantown", deliveryState: "WV", deliveryZip: "26505", driverName: "Tom Smith", driverPhone: "(304) 555-8002", notes: "Driver en route" },
    // Delivered
    { orderId: orderData[6].id, status: "delivered", scheduledDate: new Date("2025-09-25"), scheduledTimeWindow: "2:00 PM - 4:00 PM", deliveryAddress: "300 Stadium Drive", deliveryCity: "Clarksburg", deliveryState: "WV", deliveryZip: "26301", driverName: "Mike Johnson", actualDeliveryTime: new Date("2025-09-25T14:30:00"), signedBy: "Jennifer Miller", notes: "Delivered on time" },
    // Confirmed
    { orderId: orderData[7].id, status: "confirmed", scheduledDate: new Date("2025-03-25"), scheduledTimeWindow: "10:00 AM - 12:00 PM", deliveryAddress: "100 Lincoln Ave", deliveryCity: "Morgantown", deliveryState: "WV", deliveryZip: "26505", driverName: "Tom Smith", actualDeliveryTime: new Date("2025-03-25T10:45:00"), signedBy: "Sarah Johnson", notes: "Confirmed receipt - excellent feedback" },
  ]).returning();

  // Seed Feedback
  console.log("Seeding feedback...");
  await db.insert(feedback).values([
    { campaignId: campaignData[6].id, contactId: contactData[6].id, rating: 5, productQuality: 5, deliveryExperience: 5, overallSatisfaction: 5, wouldRecommend: true, comments: "Amazing product! Kids loved selling them and customers raved about the taste.", followUpRequired: false },
    { campaignId: campaignData[7].id, contactId: contactData[4].id, rating: 5, productQuality: 5, deliveryExperience: 4, overallSatisfaction: 5, wouldRecommend: true, comments: "Great fundraiser! We exceeded our goal. Will definitely do this again.", followUpRequired: false },
    { campaignId: campaignData[6].id, contactId: contactData[6].id, rating: 4, productQuality: 5, deliveryExperience: 4, overallSatisfaction: 4, wouldRecommend: true, comments: "Good experience overall. Product was excellent.", issues: "Delivery was 15 minutes late", followUpRequired: false },
    { campaignId: campaignData[7].id, contactId: contactData[4].id, rating: 3, productQuality: 4, deliveryExperience: 2, overallSatisfaction: 3, wouldRecommend: true, comments: "Product was good but we had some delivery confusion.", issues: "Wrong address initially, had to redirect", followUpRequired: true },
  ]);

  // Seed Communication Log
  console.log("Seeding communication log...");
  await db.insert(communicationLog).values([
    { contactId: contactData[0].id, campaignId: null, type: "email", direction: "inbound", subject: "Fundraiser Inquiry", content: "Hi, I'm interested in learning more about your pepperoni roll fundraiser for our soccer club." },
    { contactId: contactData[1].id, campaignId: null, type: "phone", direction: "inbound", subject: "Initial Call", content: "Called to inquire about fundraising options for school." },
    { contactId: contactData[2].id, campaignId: null, type: "phone", direction: "outbound", subject: "Follow-up Call", content: "Called back to discuss fall campaign options. Interested in 50+ participants." },
    { contactId: contactData[3].id, campaignId: campaignData[0].id, type: "email", direction: "outbound", subject: "Campaign Details", content: "Sent detailed proposal for Band Trip 2026 fundraiser." },
    { contactId: contactData[4].id, campaignId: campaignData[1].id, type: "email", direction: "outbound", subject: "Order Forms Sent", content: "Distributed order forms to all 45 participating families." },
    { contactId: contactData[5].id, campaignId: campaignData[2].id, type: "phone", direction: "inbound", subject: "Order Update", content: "Called to add 10 more orders before cutoff." },
    { contactId: contactData[6].id, campaignId: campaignData[3].id, type: "email", direction: "outbound", subject: "Delivery Confirmation", content: "Confirmed delivery date and time window for January 25th." },
  ]);

  console.log("\n✅ Database seeded successfully!");
  console.log("Summary:");
  console.log("- 5 Products");
  console.log("- 7 Organizations");
  console.log("- 7 Contacts (various lead statuses)");
  console.log("- 8 Campaigns (all status phases)");
  console.log("- 8 Orders (various statuses)");
  console.log("- 18 Order Line Items");
  console.log("- 6 Payments");
  console.log("- 5 Deliveries");
  console.log("- 4 Feedback entries");
  console.log("- 7 Communication logs");
  
  process.exit(0);
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
