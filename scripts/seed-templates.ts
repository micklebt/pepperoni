import "dotenv/config";
import { db } from "../server/db";
import { communicationTemplates } from "../shared/schema";

async function seedTemplates() {
  console.log("Seeding communication templates...\n");

  // SMS Templates
  const smsTemplates = [
    {
      name: "Campaign Kickoff",
      type: "sms" as const,
      content: "Hi {{firstName}}! Your {{campaignName}} fundraiser is now live! Order deadline is {{cutoffDate}}. Questions? Reply to this text or call {{supportPhone}}.",
      description: "Initial campaign launch notification",
      variables: "firstName, campaignName, cutoffDate, supportPhone",
      category: "campaign_kickoff",
    },
    {
      name: "Order Reminder",
      type: "sms" as const,
      content: "Hi {{firstName}}, friendly reminder: {{campaignName}} orders are due by {{cutoffDate}}. Don't miss out! Reply HELP for assistance.",
      description: "Reminder before order deadline",
      variables: "firstName, campaignName, cutoffDate",
      category: "order_reminder",
    },
    {
      name: "Delivery Notification",
      type: "sms" as const,
      content: "Hi {{firstName}}! Great news - your {{campaignName}} order is scheduled for delivery on {{deliveryDate}} between {{timeWindow}}. Please ensure someone is available to receive it.",
      description: "Delivery date notification",
      variables: "firstName, campaignName, deliveryDate, timeWindow",
      category: "delivery_notification",
    },
    {
      name: "Thank You",
      type: "sms" as const,
      content: "Thank you {{firstName}} for participating in {{campaignName}}! Your support means so much to {{organizationName}}. We hope to see you again!",
      description: "Post-delivery thank you message",
      variables: "firstName, campaignName, organizationName",
      category: "thank_you",
    },
    {
      name: "Quick Check-in",
      type: "sms" as const,
      content: "Hi {{firstName}}, just checking in on {{campaignName}}. How are sales going? Let me know if you need any support! - Pepperoni Rollers",
      description: "Mid-campaign check-in",
      variables: "firstName, campaignName",
      category: "check_in",
    },
  ];

  // Email Templates
  const emailTemplates = [
    {
      name: "Campaign Welcome",
      type: "email" as const,
      subject: "Welcome to {{campaignName}} - Let's Get Started!",
      content: `Hi {{firstName}},

Welcome to {{campaignName}}! We're excited to partner with {{organizationName}} for this fundraiser.

Here are the important dates:
- Order Deadline: {{cutoffDate}}
- Expected Delivery: {{deliveryDate}}

If you have any questions, don't hesitate to reach out at {{supportPhone}}.

Best regards,
Pepperoni Rollers Team`,
      description: "Welcome email for new campaigns",
      variables: "firstName, campaignName, organizationName, cutoffDate, deliveryDate, supportPhone",
      category: "campaign_kickoff",
      isHtml: false,
    },
    {
      name: "Order Confirmation",
      type: "email" as const,
      subject: "Order Confirmed - {{campaignName}}",
      content: `Hi {{firstName}},

Thank you for your order! We've received your submission for {{campaignName}}.

Your order is now being processed. Expected delivery date: {{deliveryDate}}.

If you need to make any changes, please contact us as soon as possible.

Thank you for supporting {{organizationName}}!

Best regards,
Pepperoni Rollers Team`,
      description: "Order confirmation email",
      variables: "firstName, campaignName, organizationName, deliveryDate",
      category: "order_confirmation",
      isHtml: false,
    },
    {
      name: "Delivery Reminder",
      type: "email" as const,
      subject: "Delivery Tomorrow - {{campaignName}}",
      content: `Hi {{firstName}},

This is a reminder that your {{campaignName}} order will be delivered tomorrow, {{deliveryDate}}.

Delivery window: {{timeWindow}}
Delivery address: Please ensure someone is available to receive the order.

If you have any questions or need to reschedule, please call us immediately at {{supportPhone}}.

Thank you!
Pepperoni Rollers Team`,
      description: "Day-before delivery reminder",
      variables: "firstName, campaignName, deliveryDate, timeWindow, supportPhone",
      category: "delivery_notification",
      isHtml: false,
    },
    {
      name: "Feedback Request",
      type: "email" as const,
      subject: "How did we do? - {{campaignName}}",
      content: `Hi {{firstName}},

Thank you for participating in {{campaignName}} with {{organizationName}}!

We'd love to hear your feedback. How was your experience? Your input helps us improve our service for future fundraisers.

Please reply to this email with any comments or suggestions.

Thank you for your support!
Pepperoni Rollers Team`,
      description: "Post-delivery feedback request",
      variables: "firstName, campaignName, organizationName",
      category: "feedback_request",
      isHtml: false,
    },
  ];

  // Insert all templates
  const allTemplates = [...smsTemplates, ...emailTemplates];

  for (const template of allTemplates) {
    await db.insert(communicationTemplates).values(template);
    console.log(`  Created template: ${template.name} (${template.type})`);
  }

  console.log(`\n✅ Created ${allTemplates.length} templates (${smsTemplates.length} SMS, ${emailTemplates.length} Email)`);
  process.exit(0);
}

seedTemplates().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
