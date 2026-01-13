import { db } from "./db";
import { 
  organizations, contacts, campaigns, orders, orderLineItems, 
  deliveries, payments, feedback, communicationLog, products,
  leadTimeTemplates, leadTimeMilestones
} from "@shared/schema";
import { sql } from "drizzle-orm";

// Helper functions
function randomFromArray<T>(arr: readonly T[] | T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDecimal(min: number, max: number, decimals: number = 2): string {
  return (Math.random() * (max - min) + min).toFixed(decimals);
}

function generatePhone(): string {
  const area = randomInt(200, 999);
  const exchange = randomInt(200, 999);
  const subscriber = randomInt(1000, 9999);
  return `(${area}) ${exchange}-${subscriber}`;
}

function generateOrderNumber(index: number, year: number): string {
  const prefix = `ORD-${year}-D`;
  return prefix + String(index).padStart(4, '0');
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function randomDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

// Data arrays for realistic generation
const organizationTypes = [
  "Elementary School", "Middle School", "High School", "Private School",
  "Church", "Youth Group", "Sports Team", "Little League", "Soccer Club",
  "Swim Team", "Dance Studio", "Martial Arts", "Scout Troop", "4-H Club",
  "Band Boosters", "PTA", "Choir", "Theater Group", "Civic Organization",
  "Volunteer Fire Department", "Community Center", "Rotary Club"
];

const firstNames = [
  "James", "Mary", "Robert", "Patricia", "John", "Jennifer", "Michael", "Linda",
  "David", "Elizabeth", "William", "Barbara", "Richard", "Susan", "Joseph", "Jessica",
  "Thomas", "Sarah", "Christopher", "Karen", "Charles", "Lisa", "Daniel", "Nancy",
  "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley",
  "Steven", "Kimberly", "Paul", "Emily", "Andrew", "Donna", "Joshua", "Michelle",
  "Kenneth", "Carol", "Kevin", "Amanda", "Brian", "Dorothy", "George", "Melissa",
  "Timothy", "Deborah", "Ronald", "Stephanie", "Edward", "Rebecca", "Jason", "Sharon"
];

const lastNames = [
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
  "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson",
  "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson",
  "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker",
  "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores",
  "Green", "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell"
];

const contactRoles = [
  "Coordinator", "Teacher", "Coach", "Principal", "Vice Principal", "Secretary",
  "Treasurer", "President", "Director", "Manager", "Volunteer", "Parent",
  "Board Member", "Fundraising Chair", "Activities Director", "Athletic Director"
];

const leadSources = [
  "Website Form", "Phone Call", "Referral", "Facebook", "Instagram", "Email",
  "Word of Mouth", "Returning Customer", "Trade Show", "Community Event",
  "School Directory", "Chamber of Commerce", "Google Search", "Direct Mail"
];

const cities = {
  WV: ["Morgantown", "Charleston", "Huntington", "Parkersburg", "Wheeling", "Fairmont", "Clarksburg", "Martinsburg", "Beckley", "Weirton"],
  OH: ["Columbus", "Cleveland", "Cincinnati", "Toledo", "Akron", "Dayton", "Canton", "Youngstown", "Lorain", "Hamilton"],
  PA: ["Pittsburgh", "Philadelphia", "Allentown", "Reading", "Erie", "Scranton", "Bethlehem", "Lancaster", "Harrisburg", "York"],
  MD: ["Baltimore", "Frederick", "Rockville", "Gaithersburg", "Hagerstown"],
  VA: ["Richmond", "Virginia Beach", "Norfolk", "Chesapeake", "Arlington"]
};

const states = ["WV", "OH", "PA", "MD", "VA"];

const streetNames = [
  "Main Street", "Oak Avenue", "Maple Drive", "Cedar Lane", "Pine Road",
  "Elm Street", "Church Street", "Park Avenue", "School Street", "Center Street",
  "Washington Avenue", "Market Street", "Mill Road", "River Road", "Highland Avenue"
];

const campaignEventTypes = [
  "Spring Fundraiser", "Fall Fundraiser", "Holiday Sale", "Winter Drive",
  "Summer Kickoff", "Back to School", "End of Year", "Tournament Fund",
  "Trip Fund", "Equipment Drive", "Scholarship Drive", "Upgrade Campaign",
  "Community Outreach", "Renovation Fund", "Arts Support", "Annual Sale"
];

// Seasons for campaign naming variety
const seasons = ["Spring", "Summer", "Fall", "Winter"];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const timeWindows = [
  "9:00 AM - 11:00 AM", "10:00 AM - 12:00 PM", "11:00 AM - 1:00 PM",
  "12:00 PM - 2:00 PM", "1:00 PM - 3:00 PM", "2:00 PM - 4:00 PM",
  "3:00 PM - 5:00 PM", "4:00 PM - 6:00 PM"
];

const drivers = [
  { name: "Mike Johnson", phone: "(304) 555-1001" },
  { name: "Tom Wilson", phone: "(304) 555-1002" },
  { name: "Steve Brown", phone: "(304) 555-1003" },
  { name: "Dave Miller", phone: "(304) 555-1004" },
  { name: "Chris Davis", phone: "(304) 555-1005" }
];

const communicationTypes = ["email", "phone", "sms"];
const communicationSubjects = [
  "Campaign Kickoff Information", "Order Confirmation", "Delivery Schedule Update",
  "Payment Reminder", "Thank You for Your Order", "Fundraiser Update",
  "Follow-up Call", "Order Status Inquiry", "Delivery Confirmation",
  "Feedback Request", "Campaign Extension Notice", "Final Order Deadline Reminder"
];

export async function seedDemoData() {
  console.log("[seed] Starting comprehensive demo data generation...");
  
  const now = new Date();
  const july2026 = new Date("2026-07-31");
  
  // Get existing products
  const existingProducts = await db.select().from(products);
  if (existingProducts.length === 0) {
    console.log("[seed] No products found. Please ensure base products are seeded first.");
    return;
  }
  
  const createdOrganizations: { id: string; state: string; city: string }[] = [];
  const createdContacts: { id: string; orgId: string }[] = [];
  const createdCampaigns: { id: string; orgId: string; contactId: string; deliveryDate: Date | null }[] = [];
  const createdOrders: { id: string; campaignId: string; total: number; state: string }[] = [];
  
  // Create 100+ organizations with varied data
  console.log("[seed] Creating 100 organizations...");
  for (let i = 0; i < 100; i++) {
    const state = randomFromArray(states);
    const city = randomFromArray(cities[state as keyof typeof cities]);
    const streetNum = randomInt(100, 9999);
    const street = randomFromArray(streetNames);
    const zipCode = String(randomInt(10000, 99999));
    const orgType = randomFromArray(organizationTypes);
    
    let orgName: string;
    if (orgType.includes("School")) {
      orgName = `${city} ${orgType}`;
    } else if (orgType === "Little League" || orgType === "Soccer Club") {
      orgName = `${city} ${orgType}`;
    } else if (orgType === "Church") {
      const churchNames = ["First Baptist", "St. Mary's", "Grace Community", "Faith Lutheran", "Hope Presbyterian", "Christ the King", "Trinity United Methodist"];
      orgName = `${randomFromArray(churchNames)} ${orgType}`;
    } else if (orgType === "Scout Troop") {
      orgName = `${orgType} ${randomInt(100, 999)}`;
    } else {
      orgName = `${city} ${orgType}`;
    }
    
    // Add suffix to make unique
    if (i > 50) {
      orgName = `${orgName} #${i - 50}`;
    }
    
    const result = await db.insert(organizations).values({
      name: orgName,
      type: orgType,
      address: `${streetNum} ${street}`,
      city: city,
      state: state,
      zipCode: zipCode,
      phone: generatePhone(),
      email: `info@${orgName.toLowerCase().replace(/[^a-z0-9]/g, '')}.org`.substring(0, 50),
      notes: i % 10 === 0 ? "Returning customer - excellent relationship" : null,
    }).returning({ id: organizations.id });
    
    createdOrganizations.push({ id: result[0].id, state, city });
  }
  console.log(`[seed] Created ${createdOrganizations.length} organizations`);
  
  // Create 2-3 contacts per organization (200-300 contacts total)
  console.log("[seed] Creating contacts...");
  for (const org of createdOrganizations) {
    const numContacts = randomInt(1, 3);
    for (let j = 0; j < numContacts; j++) {
      const firstName = randomFromArray(firstNames);
      const lastName = randomFromArray(lastNames);
      const leadStatuses = ["new", "contacted", "qualified", "converted", "lost"] as const;
      const status = randomFromArray(leadStatuses);
      
      const result = await db.insert(contacts).values({
        organizationId: org.id,
        firstName,
        lastName,
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`,
        phone: generatePhone(),
        role: randomFromArray(contactRoles),
        isPrimary: j === 0,
        isActive: Math.random() > 0.1, // 90% active
        leadStatus: status,
        leadSource: randomFromArray(leadSources),
        notes: j === 0 ? "Primary contact" : null,
      }).returning({ id: contacts.id });
      
      createdContacts.push({ id: result[0].id, orgId: org.id });
    }
  }
  console.log(`[seed] Created ${createdContacts.length} contacts`);
  
  // Create campaigns - distribute across time from now to July 2026
  console.log("[seed] Creating campaigns...");
  const campaignStatuses = ["pending", "active", "collecting", "submitted", "production", "scheduled", "delivered", "completed"] as const;
  
  // Create 120 campaigns spread across 18 months (Jan 2025 to July 2026)
  // Each campaign gets a unique organization to avoid duplicate organizations on same dates
  const shuffledOrgs = [...createdOrganizations].sort(() => Math.random() - 0.5);
  const usedCampaignNames = new Set<string>();
  
  for (let i = 0; i < 120; i++) {
    // Use different organization for each campaign to spread data
    const org = shuffledOrgs[i % shuffledOrgs.length];
    const orgContacts = createdContacts.filter(c => c.orgId === org.id);
    const primaryContact = orgContacts.find(c => true) || orgContacts[0];
    
    if (!primaryContact) continue;
    
    // Spread campaigns evenly from Jan 2025 to July 2026 (570 days total)
    // Add randomization to prevent clustering
    const baseOffset = Math.floor((i / 120) * 570);
    const randomOffset = randomInt(-14, 14); // More variation
    const campaignStartOffset = Math.max(0, baseOffset + randomOffset);
    const startDate = addDays(new Date("2025-01-01"), campaignStartOffset);
    const campaignDuration = randomInt(21, 45); // More varied durations
    const endDate = addDays(startDate, campaignDuration);
    const deliveryOffset = randomInt(3, 21); // Wider delivery offset range
    const deliveryDate = addDays(endDate, deliveryOffset);
    
    // Determine status with weighted distribution for better mix
    // Goal: ~35% scheduled, ~20% in various active states, ~25% future/pending, ~20% completed
    let status: typeof campaignStatuses[number];
    const rand = Math.random();
    if (deliveryDate < now) {
      // Past deliveries: 60% delivered/completed, 40% still scheduled (backlog)
      if (rand < 0.4) {
        status = "scheduled"; // Overdue but still scheduled
      } else if (rand < 0.7) {
        status = "delivered";
      } else {
        status = "completed";
      }
    } else if (endDate < now) {
      // Ended but not yet delivered: mostly production/scheduled
      if (rand < 0.5) {
        status = "scheduled";
      } else if (rand < 0.75) {
        status = "production";
      } else {
        status = "submitted";
      }
    } else if (startDate < now) {
      // Currently active
      if (rand < 0.6) {
        status = "collecting";
      } else {
        status = "active";
      }
    } else {
      // Future campaigns
      status = "pending";
    }
    
    // Generate unique campaign name: OrgShortName + EventType + Month/Year
    const orgData = await db.select().from(organizations).where(sql`id = ${org.id}`);
    const orgName = orgData[0]?.name || "Organization";
    const orgShortName = orgName.split(" ").slice(0, 2).join(" ");
    const eventType = campaignEventTypes[i % campaignEventTypes.length]; // Cycle through event types
    const monthName = months[startDate.getMonth()];
    const year = startDate.getFullYear();
    
    // Create unique campaign name
    let campaignName = `${orgShortName} ${eventType}`;
    let nameAttempt = 0;
    while (usedCampaignNames.has(`${campaignName} ${monthName} ${year}`) && nameAttempt < 10) {
      campaignName = `${orgShortName} ${seasons[nameAttempt % 4]} ${year}`;
      nameAttempt++;
    }
    const fullCampaignName = `${campaignName} ${monthName} ${year}`;
    usedCampaignNames.add(fullCampaignName);
    
    const result = await db.insert(campaigns).values({
      organizationId: org.id,
      contactId: primaryContact.id,
      name: fullCampaignName,
      goalAmount: randomDecimal(500, 5000),
      status,
      startDate,
      endDate,
      cutoffDate: addDays(endDate, -3),
      expectedDeliveryDate: deliveryDate,
      participantCount: randomInt(10, 150),
      notes: i % 15 === 0 ? "High priority campaign" : null,
    }).returning({ id: campaigns.id });
    
    createdCampaigns.push({ 
      id: result[0].id, 
      orgId: org.id, 
      contactId: primaryContact.id,
      deliveryDate: deliveryDate // Always include delivery date for calendar visibility
    });
  }
  console.log(`[seed] Created ${createdCampaigns.length} campaigns`);
  
  // Create orders for ALL campaigns (including pending ones as draft orders)
  // This ensures future campaigns appear on the calendar
  // Only 1 order per campaign to avoid duplicates on the calendar
  console.log("[seed] Creating orders and line items...");
  let orderCounter = 1;
  
  for (const campaign of createdCampaigns) {
    // Get campaign status
    const campaignData = await db.select().from(campaigns).where(sql`id = ${campaign.id}`);
    if (!campaignData[0]) continue;
    
    // Create exactly 1 order per campaign (no duplicates)
    {
      const org = createdOrganizations.find(o => o.id === campaign.orgId);
      const state = org?.state || "WV";
      const year = campaign.deliveryDate?.getFullYear() || 2025;
      
      // Calculate order totals
      const numLineItems = randomInt(2, 6);
      let subtotal = 0;
      const lineItemsData: { productId: string; quantity: number; unitPrice: number; productName: string }[] = [];
      
      for (let j = 0; j < numLineItems; j++) {
        const product = randomFromArray(existingProducts);
        const quantity = randomInt(6, 48);
        const unitPrice = parseFloat(product.fundraiserPrice);
        subtotal += quantity * unitPrice;
        lineItemsData.push({
          productId: product.id,
          quantity,
          unitPrice,
          productName: product.name
        });
      }
      
      // Calculate tax based on state
      let taxRate = 0;
      let taxOptIn = false;
      if (state === "WV") {
        taxRate = 0.075;
      } else if (state === "OH" && Math.random() > 0.5) {
        taxRate = 0.065;
        taxOptIn = true;
      } else if (state === "PA" && Math.random() > 0.5) {
        taxRate = 0.06;
        taxOptIn = true;
      }
      
      const tripFee = Math.random() > 0.7 ? parseFloat(randomDecimal(15, 35)) : 0;
      const mileageFee = Math.random() > 0.8 ? parseFloat(randomDecimal(10, 50)) : 0;
      const tax = subtotal * taxRate;
      const total = subtotal + tax + tripFee + mileageFee;
      
      // Determine order status based on campaign status
      const campaignStatus = campaignData[0].status;
      let orderStatus: "draft" | "submitted" | "invoiced" | "paid" | "in_production" | "ready" | "delivered";
      if (campaignStatus === "completed" || campaignStatus === "delivered") {
        orderStatus = randomFromArray(["delivered", "paid"]);
      } else if (campaignStatus === "scheduled") {
        orderStatus = randomFromArray(["ready", "in_production", "paid"]);
      } else if (campaignStatus === "production") {
        orderStatus = randomFromArray(["in_production", "paid", "invoiced"]);
      } else if (campaignStatus === "submitted") {
        orderStatus = randomFromArray(["submitted", "invoiced"]);
      } else if (campaignStatus === "pending") {
        orderStatus = "draft"; // Pending campaigns get draft orders
      } else {
        orderStatus = randomFromArray(["draft", "submitted"]);
      }
      
      const orderNumber = generateOrderNumber(orderCounter++, year);
      const submittedAt = orderStatus !== "draft" ? addDays(campaignData[0].startDate || new Date(), randomInt(7, 30)) : null;
      
      const orderResult = await db.insert(orders).values({
        campaignId: campaign.id,
        orderNumber,
        status: orderStatus,
        subtotal: subtotal.toFixed(2),
        tripFee: tripFee > 0 ? tripFee.toFixed(2) : null,
        mileageFee: mileageFee > 0 ? mileageFee.toFixed(2) : null,
        taxRate: taxRate > 0 ? taxRate.toFixed(4) : null,
        tax: tax > 0 ? tax.toFixed(2) : null,
        total: total.toFixed(2),
        deliveryState: state,
        taxOptIn,
        submittedAt,
      }).returning({ id: orders.id });
      
      const orderId = orderResult[0].id;
      createdOrders.push({ id: orderId, campaignId: campaign.id, total, state });
      
      // Create line items
      const participantNames = ["Team Alpha", "Room 101", "Grade 5", "Youth Group A", "Troop 123", "Section B"];
      for (const item of lineItemsData) {
        await db.insert(orderLineItems).values({
          orderId,
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toFixed(2),
          lineTotal: (item.quantity * item.unitPrice).toFixed(2),
          participantName: randomFromArray(participantNames),
        });
      }
    }
  }
  console.log(`[seed] Created ${createdOrders.length} orders with line items`);
  
  // Create deliveries for all orders (including draft for future calendar visibility)
  console.log("[seed] Creating deliveries...");
  let deliveryCount = 0;
  
  for (const order of createdOrders) {
    const orderData = await db.select().from(orders).where(sql`id = ${order.id}`);
    if (!orderData[0]) continue;
    
    const orderStatus = orderData[0].status;
    // Skip only submitted orders (they're still being processed, not scheduled yet)
    if (orderStatus === "submitted") continue;
    
    const campaign = createdCampaigns.find(c => c.id === order.campaignId);
    if (!campaign?.deliveryDate) continue;
    
    const org = createdOrganizations.find(o => o.id === campaign.orgId);
    
    // Create a realistic mix of delivery statuses
    // ~50% scheduled (for calendar practice), ~15% in_transit, ~25% delivered, ~10% confirmed
    let deliveryStatus: "scheduled" | "in_transit" | "delivered" | "confirmed";
    const deliveryRand = Math.random();
    
    if (orderStatus === "delivered") {
      // Completed orders: 30% delivered, 20% confirmed, 50% still scheduled (backlog)
      if (deliveryRand < 0.3) {
        deliveryStatus = "delivered";
      } else if (deliveryRand < 0.5) {
        deliveryStatus = "confirmed";
      } else {
        deliveryStatus = "scheduled";
      }
    } else if (orderStatus === "ready") {
      // Ready orders: 60% scheduled, 40% in_transit
      deliveryStatus = deliveryRand < 0.6 ? "scheduled" : "in_transit";
    } else if (orderStatus === "in_production" || orderStatus === "paid") {
      // In progress: 80% scheduled, 20% in_transit
      deliveryStatus = deliveryRand < 0.8 ? "scheduled" : "in_transit";
    } else {
      // Draft/submitted orders: always scheduled
      deliveryStatus = "scheduled";
    }
    
    const driver = randomFromArray(drivers);
    const scheduledDate = campaign.deliveryDate;
    const actualDelivery = deliveryStatus === "delivered" || deliveryStatus === "confirmed" 
      ? addDays(scheduledDate, randomInt(-1, 1)) 
      : null;
    
    await db.insert(deliveries).values({
      orderId: order.id,
      status: deliveryStatus,
      scheduledDate,
      scheduledTimeWindow: randomFromArray(timeWindows),
      deliveryAddress: `${randomInt(100, 9999)} ${randomFromArray(streetNames)}`,
      deliveryCity: org?.city || "Unknown",
      deliveryState: org?.state || "WV",
      deliveryZip: String(randomInt(10000, 99999)),
      driverName: driver.name,
      driverPhone: driver.phone,
      actualDeliveryTime: actualDelivery,
      signedBy: actualDelivery ? `${randomFromArray(firstNames)} ${randomFromArray(lastNames)}` : null,
    });
    
    deliveryCount++;
  }
  console.log(`[seed] Created ${deliveryCount} deliveries`);
  
  // Create payments for orders that are paid
  console.log("[seed] Creating payments...");
  let paymentCount = 0;
  
  for (const order of createdOrders) {
    const orderData = await db.select().from(orders).where(sql`id = ${order.id}`);
    if (!orderData[0]) continue;
    
    if (orderData[0].status === "paid" || orderData[0].status === "delivered") {
      const paymentMethods = ["check", "card", "cash"];
      const method = randomFromArray(paymentMethods);
      
      await db.insert(payments).values({
        orderId: order.id,
        amount: orderData[0].total || "0",
        status: "paid",
        method,
        referenceNumber: method === "check" ? String(randomInt(1000, 9999)) : null,
        paidAt: addDays(orderData[0].submittedAt || new Date(), randomInt(7, 21)),
      });
      
      paymentCount++;
    }
  }
  console.log(`[seed] Created ${paymentCount} payments`);
  
  // Create feedback for completed campaigns
  console.log("[seed] Creating feedback...");
  let feedbackCount = 0;
  
  for (const campaign of createdCampaigns) {
    const campaignData = await db.select().from(campaigns).where(sql`id = ${campaign.id}`);
    if (!campaignData[0] || (campaignData[0].status !== "completed" && campaignData[0].status !== "delivered")) continue;
    
    // 70% chance of feedback
    if (Math.random() > 0.3) {
      const rating = randomInt(3, 5);
      
      await db.insert(feedback).values({
        campaignId: campaign.id,
        contactId: campaign.contactId,
        rating,
        productQuality: randomInt(3, 5),
        deliveryExperience: randomInt(3, 5),
        overallSatisfaction: rating,
        wouldRecommend: rating >= 4,
        comments: rating === 5 ? "Excellent experience! Will definitely order again." : 
                  rating === 4 ? "Good quality products, smooth process." : 
                  "Satisfactory but room for improvement.",
        followUpRequired: rating < 4,
      });
      
      feedbackCount++;
    }
  }
  console.log(`[seed] Created ${feedbackCount} feedback entries`);
  
  // Create communication log entries
  console.log("[seed] Creating communication log...");
  let commCount = 0;
  
  for (const campaign of createdCampaigns) {
    const numComms = randomInt(2, 6);
    
    for (let i = 0; i < numComms; i++) {
      const commType = randomFromArray(communicationTypes);
      const subject = randomFromArray(communicationSubjects);
      
      await db.insert(communicationLog).values({
        contactId: campaign.contactId,
        campaignId: campaign.id,
        organizationId: campaign.orgId,
        type: commType,
        direction: randomFromArray(["inbound", "outbound"]),
        subject,
        content: `${subject} - Communication regarding campaign activities.`,
        senderInitials: randomFromArray(["MJ", "TW", "SB", "DM", "CD"]),
      });
      
      commCount++;
    }
  }
  console.log(`[seed] Created ${commCount} communication log entries`);
  
  // Create lead time templates with milestones
  console.log("[seed] Creating lead time templates...");
  
  const templates = [
    {
      name: "Standard 4-Week Campaign",
      description: "Default timeline for typical 4-week fundraising campaigns",
      isDefault: true,
      milestones: [
        { type: "campaign_start", offset: -28, color: "#22c55e" },
        { type: "order_deadline", offset: -14, color: "#eab308" },
        { type: "final_order_due", offset: -7, color: "#f97316" },
        { type: "production_start", offset: -5, color: "#8b5cf6" },
        { type: "production_complete", offset: -2, color: "#6366f1" },
        { type: "delivery_date", offset: 0, color: "#ef4444" },
        { type: "followup_due", offset: 7, color: "#06b6d4" },
      ]
    },
    {
      name: "Express 2-Week Campaign",
      description: "Accelerated timeline for quick turnaround campaigns",
      isDefault: false,
      milestones: [
        { type: "campaign_start", offset: -14, color: "#22c55e" },
        { type: "order_deadline", offset: -7, color: "#eab308" },
        { type: "final_order_due", offset: -3, color: "#f97316" },
        { type: "production_start", offset: -2, color: "#8b5cf6" },
        { type: "delivery_date", offset: 0, color: "#ef4444" },
        { type: "followup_due", offset: 3, color: "#06b6d4" },
      ]
    },
    {
      name: "Extended 6-Week Campaign",
      description: "Extended timeline for larger organizations",
      isDefault: false,
      milestones: [
        { type: "campaign_start", offset: -42, color: "#22c55e" },
        { type: "payment_due", offset: -28, color: "#84cc16" },
        { type: "order_deadline", offset: -21, color: "#eab308" },
        { type: "final_order_due", offset: -14, color: "#f97316" },
        { type: "production_start", offset: -10, color: "#8b5cf6" },
        { type: "production_complete", offset: -3, color: "#6366f1" },
        { type: "delivery_scheduled", offset: -1, color: "#ec4899" },
        { type: "delivery_date", offset: 0, color: "#ef4444" },
        { type: "followup_due", offset: 14, color: "#06b6d4" },
      ]
    }
  ];
  
  for (const template of templates) {
    const templateResult = await db.insert(leadTimeTemplates).values({
      name: template.name,
      description: template.description,
      isDefault: template.isDefault,
      isActive: true,
    }).returning({ id: leadTimeTemplates.id });
    
    const templateId = templateResult[0].id;
    
    for (let i = 0; i < template.milestones.length; i++) {
      const m = template.milestones[i];
      await db.insert(leadTimeMilestones).values({
        templateId,
        milestoneType: m.type as any,
        offsetDays: m.offset,
        color: m.color,
        sortOrder: i,
        useBusinessDays: Math.random() > 0.7,
        isRequired: true,
      });
    }
  }
  console.log(`[seed] Created ${templates.length} lead time templates with milestones`);
  
  console.log("[seed] Demo data generation complete!");
  console.log(`[seed] Summary:`);
  console.log(`  - Organizations: ${createdOrganizations.length}`);
  console.log(`  - Contacts: ${createdContacts.length}`);
  console.log(`  - Campaigns: ${createdCampaigns.length}`);
  console.log(`  - Orders: ${createdOrders.length}`);
  console.log(`  - Deliveries: ${deliveryCount}`);
  console.log(`  - Payments: ${paymentCount}`);
  console.log(`  - Feedback: ${feedbackCount}`);
  console.log(`  - Communications: ${commCount}`);
  console.log(`  - Lead Time Templates: ${templates.length}`);
}
