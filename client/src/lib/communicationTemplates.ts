export interface CommunicationTemplate {
  id: string;
  name: string;
  type: "email" | "letter" | "sms";
  subject: string;
  content: string;
  description: string;
}

export const communicationTemplates: CommunicationTemplate[] = [
  {
    id: "welcome-intro",
    name: "Welcome & Introduction",
    type: "email",
    subject: "Welcome to Pepperoni Rollers Fundraising!",
    description: "Initial outreach to new leads introducing our fundraising program",
    content: `Dear {{contactFirstName}},

Thank you for your interest in Pepperoni Rollers fundraising program! We're excited to partner with {{organizationName}} to help you reach your fundraising goals.

Our program has helped organizations like yours raise thousands of dollars through our delicious pepperoni rolls. Here's what makes our program special:

- High-quality, locally-made pepperoni rolls
- 40% profit margin for your organization
- Free delivery to your location
- Dedicated support throughout your campaign

I'd love to schedule a quick call to discuss how we can help {{organizationName}} succeed. What time works best for you?

Looking forward to connecting!

Best regards,
{{senderInitials}}
Pepperoni Rollers Fundraising Team`
  },
  {
    id: "campaign-kickoff",
    name: "Campaign Kickoff",
    type: "email",
    subject: "Your {{organizationName}} Fundraiser is Ready to Launch!",
    description: "Sent when a campaign is activated and ready to begin",
    content: `Dear {{contactFirstName}},

Great news! Your {{organizationName}} fundraiser is officially set up and ready to go!

Here are your campaign details:
- Campaign Name: {{campaignName}}
- Goal Amount: {{goalAmount}}
- Order Deadline: {{endDate}}
- Expected Delivery: {{deliveryDate}}

Next Steps:
1. Distribute order forms to your participants
2. Collect orders by the deadline
3. Submit your final order count to us
4. We'll handle production and delivery!

If you have any questions, don't hesitate to reach out. We're here to help you succeed!

Best regards,
{{senderInitials}}
Pepperoni Rollers Fundraising Team`
  },
  {
    id: "order-reminder",
    name: "Order Deadline Reminder",
    type: "email",
    subject: "Reminder: Order Deadline Approaching for {{organizationName}}",
    description: "Reminder sent as the order collection deadline approaches",
    content: `Dear {{contactFirstName}},

This is a friendly reminder that your {{organizationName}} fundraiser order deadline is coming up!

Current Status:
- Orders Collected: {{orderTotal}}
- Goal: {{goalAmount}}
- Deadline: {{endDate}}

To ensure we can fulfill your order on time, please submit all collected orders by the deadline.

Need more order forms? Have questions? Just reply to this message and we'll get you sorted!

Thank you for choosing Pepperoni Rollers!

Best regards,
{{senderInitials}}
Pepperoni Rollers Fundraising Team`
  },
  {
    id: "delivery-confirmation",
    name: "Delivery Confirmation",
    type: "letter",
    subject: "Delivery Scheduled for {{organizationName}}",
    description: "Confirms delivery date and details for completed orders",
    content: `Dear {{contactFirstName}},

We're pleased to confirm that your Pepperoni Rollers order is ready for delivery!

Delivery Details:
- Organization: {{organizationName}}
- Delivery Date: {{deliveryDate}}
- Delivery Address: {{organizationAddress}}, {{organizationCity}}, {{organizationState}}

Please ensure someone is available to receive the delivery and verify the order count. Our driver will need a signature upon delivery.

If you need to reschedule or have any special instructions, please contact us immediately.

Thank you for your business!

Best regards,
{{senderInitials}}
Pepperoni Rollers Fundraising Team`
  },
  {
    id: "thank-you-followup",
    name: "Thank You & Follow-up",
    type: "sms",
    subject: "Thank You from Pepperoni Rollers",
    description: "Post-campaign thank you message with feedback request",
    content: `Hi {{contactFirstName}}! Thank you for choosing Pepperoni Rollers for {{organizationName}}'s fundraiser! We hope everything went smoothly. We'd love your feedback - reply with any comments. Looking forward to next year! - {{senderInitials}}`
  }
];

export function mergeTemplate(
  template: CommunicationTemplate,
  data: Record<string, string | undefined>
): { subject: string; content: string } {
  let subject = template.subject;
  let content = template.content;

  Object.entries(data).forEach(([key, value]) => {
    const placeholder = new RegExp(`{{${key}}}`, 'g');
    subject = subject.replace(placeholder, value || '');
    content = content.replace(placeholder, value || '');
  });

  return { subject, content };
}

export function getMergeFields(): string[] {
  return [
    "contactFirstName",
    "contactLastName",
    "contactEmail",
    "contactPhone",
    "organizationName",
    "organizationAddress",
    "organizationCity",
    "organizationState",
    "campaignName",
    "goalAmount",
    "orderTotal",
    "endDate",
    "deliveryDate",
    "senderInitials"
  ];
}
