// SMS Automation Service - TextLine-inspired features
// Handles business hours auto-reply, keyword triggers, and inactivity follow-ups

import { configService } from "./config-service";
import { db } from "./db";
import { keywordTriggers, scheduledFollowUps, communicationLog, contacts } from "../shared/schema";
import { eq, and, lte, isNotNull } from "drizzle-orm";
import { sendSms } from "./twilio-service";

interface BusinessHoursConfig {
  enabled: boolean;
  timezone: string;
  startTime: string;
  endTime: string;
  activeDays: string[];
  afterHoursMessage: string;
}

interface KeywordTriggerConfig {
  pattern: string;
  action: 'auto_reply' | 'resolve' | 'route' | 'tag';
  response: string;
  priority: number;
  caseSensitive: boolean;
}

interface InactivityRule {
  name: string;
  inactivityHours: number;
  message: string;
  maxFollowUps: number;
}

// Cache for config to avoid async issues in sync functions
let cachedConfig: any = null;
let lastConfigLoad = 0;
const CONFIG_CACHE_MS = 5000; // 5 second cache

// Get SMS automation config from app-config.yaml (async version)
async function getSmsAutomationConfigAsync() {
  const now = Date.now();
  if (!cachedConfig || (now - lastConfigLoad) > CONFIG_CACHE_MS) {
    cachedConfig = await configService.get();
    lastConfigLoad = now;
  }
  return (cachedConfig as any).smsAutomation || {
    businessHours: { enabled: false },
    keywordTriggers: { enabled: false, triggers: [] },
    inactivityFollowUp: { enabled: false, rules: [] }
  };
}

// Get SMS automation config (sync version using cache)
function getSmsAutomationConfig() {
  // Use cached config if available
  if (cachedConfig) {
    return (cachedConfig as any).smsAutomation || {
      businessHours: { enabled: false },
      keywordTriggers: { enabled: false, triggers: [] },
      inactivityFollowUp: { enabled: false, rules: [] }
    };
  }
  // Return default if no cache yet
  return {
    businessHours: { enabled: false },
    keywordTriggers: { enabled: false, triggers: [] },
    inactivityFollowUp: { enabled: false, rules: [] }
  };
}

// Initialize config cache on module load
configService.get().then(config => {
  cachedConfig = config;
  lastConfigLoad = Date.now();
}).catch(err => {
  console.error("Failed to load SMS automation config:", err);
});

// Check if current time is within business hours
export function isWithinBusinessHours(): boolean {
  const config = getSmsAutomationConfig();
  const businessHours: BusinessHoursConfig = config.businessHours;
  
  if (!businessHours.enabled) {
    return true; // If not enabled, treat as always within business hours
  }
  
  try {
    const now = new Date();
    
    // Get current time in the configured timezone
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: businessHours.timezone || 'America/New_York',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
      weekday: 'long'
    });
    
    const parts = formatter.formatToParts(now);
    const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0');
    const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0');
    const weekday = parts.find(p => p.type === 'weekday')?.value?.toLowerCase() || '';
    
    // Check if today is an active day
    const activeDays = businessHours.activeDays.map(d => d.toLowerCase());
    if (!activeDays.includes(weekday)) {
      return false;
    }
    
    // Parse start and end times
    const [startHour, startMinute] = businessHours.startTime.split(':').map(Number);
    const [endHour, endMinute] = businessHours.endTime.split(':').map(Number);
    
    const currentMinutes = hour * 60 + minute;
    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;
    
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  } catch (error) {
    console.error("Error checking business hours:", error);
    return true; // Default to within business hours on error
  }
}

export function getAfterHoursMessage(): string {
  const config = getSmsAutomationConfig();
  return config.businessHours?.afterHoursMessage || 
    "Thanks for reaching out! We're currently outside business hours. We'll respond when we're back.";
}

// Check message against keyword triggers and return matching action
export async function checkKeywordTriggers(message: string): Promise<{
  matched: boolean;
  action?: 'auto_reply' | 'resolve' | 'route' | 'tag';
  response?: string;
}> {
  const config = getSmsAutomationConfig();
  
  if (!config.keywordTriggers?.enabled) {
    return { matched: false };
  }
  
  // Get triggers from both config and database, prioritize database
  const dbTriggers = await db.select().from(keywordTriggers).where(eq(keywordTriggers.isActive, true));
  const configTriggers: KeywordTriggerConfig[] = config.keywordTriggers.triggers || [];
  
  // Combine and sort by priority (lower = higher priority)
  const allTriggers = [
    ...dbTriggers.map(t => ({
      pattern: t.pattern,
      action: t.action as 'auto_reply' | 'resolve' | 'route' | 'tag',
      response: t.response || '',
      priority: t.priority || 10,
      caseSensitive: t.caseSensitive || false
    })),
    ...configTriggers
  ].sort((a, b) => a.priority - b.priority);
  
  for (const trigger of allTriggers) {
    const messageToCheck = trigger.caseSensitive ? message : message.toUpperCase();
    const patternToCheck = trigger.caseSensitive ? trigger.pattern : trigger.pattern.toUpperCase();
    
    // Check for exact match or word boundary match
    const words = messageToCheck.trim().split(/\s+/);
    if (words.includes(patternToCheck) || messageToCheck.trim() === patternToCheck) {
      return {
        matched: true,
        action: trigger.action,
        response: trigger.response
      };
    }
  }
  
  return { matched: false };
}

// Schedule an inactivity follow-up for a contact
export async function scheduleInactivityFollowUp(
  contactId: string,
  communicationLogId: string,
  phoneNumber: string
): Promise<void> {
  const config = getSmsAutomationConfig();
  
  if (!config.inactivityFollowUp?.enabled) {
    return;
  }
  
  const rules: InactivityRule[] = config.inactivityFollowUp.rules || [];
  
  if (rules.length === 0) {
    return;
  }
  
  // Get existing pending follow-ups for this contact
  const existingFollowUps = await db.select()
    .from(scheduledFollowUps)
    .where(and(
      eq(scheduledFollowUps.contactId, contactId),
      eq(scheduledFollowUps.status, 'pending')
    ));
  
  // Cancel existing follow-ups since we got a new message
  if (existingFollowUps.length > 0) {
    await db.update(scheduledFollowUps)
      .set({ status: 'cancelled' })
      .where(and(
        eq(scheduledFollowUps.contactId, contactId),
        eq(scheduledFollowUps.status, 'pending')
      ));
  }
  
  // Schedule new follow-ups based on rules
  for (const rule of rules) {
    const scheduledFor = new Date();
    scheduledFor.setHours(scheduledFor.getHours() + rule.inactivityHours);
    
    await db.insert(scheduledFollowUps).values({
      contactId,
      communicationLogId,
      ruleName: rule.name,
      scheduledFor,
      message: rule.message,
      status: 'pending',
      followUpCount: 1,
      maxFollowUps: rule.maxFollowUps
    });
    
    console.log(`Scheduled follow-up "${rule.name}" for contact ${contactId} at ${scheduledFor.toISOString()}`);
  }
}

// Process and send pending follow-ups
export async function processPendingFollowUps(): Promise<number> {
  const now = new Date();
  
  // Get all pending follow-ups that are due
  const dueFollowUps = await db.select({
    followUp: scheduledFollowUps,
    contact: contacts
  })
  .from(scheduledFollowUps)
  .innerJoin(contacts, eq(scheduledFollowUps.contactId, contacts.id))
  .where(and(
    eq(scheduledFollowUps.status, 'pending'),
    lte(scheduledFollowUps.scheduledFor, now)
  ));
  
  let sentCount = 0;
  
  for (const { followUp, contact } of dueFollowUps) {
    if (!contact.phone) {
      // Mark as cancelled if no phone number
      await db.update(scheduledFollowUps)
        .set({ status: 'cancelled' })
        .where(eq(scheduledFollowUps.id, followUp.id));
      continue;
    }
    
    // Check if there's been any outbound activity since this was scheduled
    const recentOutbound = await db.select()
      .from(communicationLog)
      .where(and(
        eq(communicationLog.contactId, contact.id),
        eq(communicationLog.type, 'sms'),
        eq(communicationLog.direction, 'outbound')
      ))
      .limit(1);
    
    // If we've already replied, cancel the follow-up
    if (recentOutbound.length > 0) {
      const lastOutboundTime = new Date(recentOutbound[0].createdAt || 0);
      if (lastOutboundTime > new Date(followUp.createdAt || 0)) {
        await db.update(scheduledFollowUps)
          .set({ status: 'cancelled' })
          .where(eq(scheduledFollowUps.id, followUp.id));
        continue;
      }
    }
    
    // Send the follow-up SMS
    try {
      const result = await sendSms({
        to: contact.phone,
        body: followUp.message
      });
      
      if (result.success) {
        // Log the sent message
        await db.insert(communicationLog).values({
          contactId: contact.id,
          organizationId: contact.organizationId,
          type: 'sms',
          direction: 'outbound',
          content: followUp.message,
          messageSid: result.messageSid,
          deliveryStatus: 'sent',
          toPhoneNumber: contact.phone
        });
        
        // Update follow-up status
        await db.update(scheduledFollowUps)
          .set({ status: 'sent', sentAt: new Date() })
          .where(eq(scheduledFollowUps.id, followUp.id));
        
        sentCount++;
        console.log(`Sent follow-up to ${contact.firstName} ${contact.lastName}: ${followUp.ruleName}`);
      } else {
        console.error(`Failed to send follow-up: ${result.error}`);
      }
    } catch (error) {
      console.error(`Error sending follow-up:`, error);
    }
  }
  
  return sentCount;
}

// Cancel pending follow-ups when we send a reply
export async function cancelPendingFollowUpsForContact(contactId: string): Promise<void> {
  await db.update(scheduledFollowUps)
    .set({ status: 'cancelled' })
    .where(and(
      eq(scheduledFollowUps.contactId, contactId),
      eq(scheduledFollowUps.status, 'pending')
    ));
}
