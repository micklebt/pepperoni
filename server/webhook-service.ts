import { configService } from './config-service';

export type WebhookEventType = 'newCustomer' | 'newCampaign' | 'deliveryDateChange';

interface WebhookPayload {
  event: WebhookEventType;
  timestamp: string;
  data: Record<string, any>;
}

async function sendWebhook(url: string, payload: WebhookPayload): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Event': payload.event,
      },
      body: JSON.stringify(payload),
    });
    
    if (!response.ok) {
      console.error(`Webhook failed: ${url} - Status: ${response.status}`);
      return false;
    }
    
    console.log(`Webhook sent successfully: ${payload.event} to ${url}`);
    return true;
  } catch (error) {
    console.error(`Webhook error: ${url}`, error);
    return false;
  }
}

export async function triggerWebhook(eventType: WebhookEventType, data: Record<string, any>): Promise<boolean> {
  try {
    const config = await configService.get();
    
    if (!config.webhooks?.enabled) {
      return false;
    }
    
    const endpoint = config.webhooks.endpoints?.[eventType];
    if (!endpoint?.enabled || !endpoint?.url) {
      return false;
    }
    
    const payload: WebhookPayload = {
      event: eventType,
      timestamp: new Date().toISOString(),
      data,
    };
    
    return await sendWebhook(endpoint.url, payload);
  } catch (error) {
    console.error(`Error triggering webhook ${eventType}:`, error);
    return false;
  }
}

export async function triggerNewCustomerWebhook(organization: Record<string, any>): Promise<boolean> {
  return triggerWebhook('newCustomer', {
    organizationId: organization.id,
    organizationName: organization.name,
    type: organization.type,
    city: organization.city,
    state: organization.state,
    phone: organization.phone,
    email: organization.email,
  });
}

export async function triggerNewCampaignWebhook(campaign: Record<string, any>): Promise<boolean> {
  return triggerWebhook('newCampaign', {
    campaignId: campaign.id,
    campaignName: campaign.name,
    organizationId: campaign.organizationId,
    contactId: campaign.contactId,
    status: campaign.status,
    goalAmount: campaign.goalAmount,
    startDate: campaign.startDate,
    endDate: campaign.endDate,
    expectedDeliveryDate: campaign.expectedDeliveryDate,
  });
}

export async function triggerDeliveryDateChangeWebhook(
  deliveryId: string,
  organizationName: string,
  oldDate: string | Date | null,
  newDate: string | Date,
  timeWindow?: string
): Promise<boolean> {
  return triggerWebhook('deliveryDateChange', {
    deliveryId,
    organizationName,
    previousDate: oldDate ? new Date(oldDate).toISOString() : null,
    newDate: new Date(newDate).toISOString(),
    timeWindow: timeWindow || null,
  });
}
