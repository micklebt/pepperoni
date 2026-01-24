/**
 * SendGrid Email Service
 * Handles outbound email sending and provides utilities for email operations
 * Supports mock mode, direct env vars, and Replit's SendGrid connector integration
 */

import sgMail from '@sendgrid/mail';

let connectionSettings: any;

// Check if mock mode is enabled
function isMockMode(): boolean {
  return process.env.MOCK_SERVICES === 'true';
}

async function getCredentials(): Promise<{ apiKey: string; email: string }> {
  // Mock mode - return fake credentials
  if (isMockMode()) {
    return {
      apiKey: 'mock-api-key',
      email: 'mock@pepperonirollers.local'
    };
  }

  // First, check for direct environment variables (local development)
  if (process.env.SENDGRID_API_KEY && process.env.SENDGRID_FROM_EMAIL) {
    return {
      apiKey: process.env.SENDGRID_API_KEY,
      email: process.env.SENDGRID_FROM_EMAIL
    };
  }

  // Fall back to Replit connector integration
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
    ? 'depl ' + process.env.WEB_REPL_RENEWAL
    : null;

  if (!xReplitToken) {
    throw new Error('SendGrid not configured. Set SENDGRID_API_KEY and SENDGRID_FROM_EMAIL, or enable MOCK_SERVICES=true for testing.');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=sendgrid',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key || !connectionSettings.settings.from_email)) {
    throw new Error('SendGrid not connected');
  }
  return { apiKey: connectionSettings.settings.api_key, email: connectionSettings.settings.from_email };
}

// Get a fresh SendGrid client (never cache due to token expiration)
export async function getUncachableSendGridClient() {
  const { apiKey, email } = await getCredentials();
  sgMail.setApiKey(apiKey);
  return {
    client: sgMail,
    fromEmail: email
  };
}

// Check SendGrid connection status
export async function checkSendGridStatus(): Promise<{ connected: boolean; fromEmail?: string; error?: string; mockMode?: boolean }> {
  try {
    if (isMockMode()) {
      console.log('[sendgrid] Running in MOCK MODE - emails will be logged but not sent');
      return { connected: true, fromEmail: 'mock@pepperonirollers.local', mockMode: true };
    }
    const { apiKey, email } = await getCredentials();
    console.log('[sendgrid] Status check - fromEmail:', email, 'apiKey prefix:', apiKey?.substring(0, 10) + '...');
    return { connected: true, fromEmail: email };
  } catch (error: any) {
    console.log('[sendgrid] Status check failed:', error.message);
    return { connected: false, error: error.message };
  }
}

// Email payload interface
export interface SendEmailPayload {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
  attachments?: Array<{
    content: string; // base64 encoded
    filename: string;
    type: string;
    disposition?: 'attachment' | 'inline';
  }>;
  customArgs?: Record<string, string>;
  categories?: string[];
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  statusCode?: number;
}

// Generate a unique RFC-compliant Message-ID for email threading
export function generateRfcMessageId(domain?: string): string {
  const uniqueId = `${Date.now().toString(36)}.${Math.random().toString(36).substr(2, 9)}`;
  const emailDomain = domain || 'pepperonirollers.app';
  return `<${uniqueId}@${emailDomain}>`;
}

// Send an email via SendGrid (or mock in test mode)
export async function sendEmail(payload: SendEmailPayload): Promise<SendEmailResult> {
  try {
    const fromDomain = 'pepperonirollers.app';
    const customMessageId = generateRfcMessageId(fromDomain);
    const messageId = customMessageId.replace(/[<>]/g, '');

    // Mock mode - log email instead of sending
    if (isMockMode()) {
      console.log('[sendgrid] MOCK MODE - Email logged (not sent):');
      console.log('  To:', payload.to);
      console.log('  CC:', payload.cc || '(none)');
      console.log('  BCC:', payload.bcc || '(none)');
      console.log('  Subject:', payload.subject);
      console.log('  Body Preview:', (payload.text || payload.html || '').substring(0, 200) + '...');
      console.log('  Message ID:', messageId);

      return {
        success: true,
        messageId,
        statusCode: 202
      };
    }

    const { client, fromEmail } = await getUncachableSendGridClient();

    const msg: any = {
      to: payload.to,
      from: fromEmail,
      subject: payload.subject,
      text: payload.text || '',
      html: payload.html || payload.text || '',
      headers: {
        'Message-ID': customMessageId,
      },
    };

    if (payload.cc) {
      msg.cc = payload.cc;
    }

    if (payload.bcc) {
      msg.bcc = payload.bcc;
    }

    if (payload.replyTo) {
      msg.replyTo = payload.replyTo;
    }

    if (payload.attachments && payload.attachments.length > 0) {
      msg.attachments = payload.attachments;
    }

    if (payload.customArgs) {
      msg.customArgs = payload.customArgs;
    }

    if (payload.categories) {
      msg.categories = payload.categories;
    }

    const response = await client.send(msg);

    console.log('[sendgrid] Email sent successfully:', {
      to: payload.to,
      subject: payload.subject,
      messageId,
      customMessageId
    });

    return {
      success: true,
      messageId,
      statusCode: response[0]?.statusCode
    };
  } catch (error: any) {
    // Log full error details for debugging
    console.error('[sendgrid] Error sending email:', error.message);
    if (error.response) {
      console.error('[sendgrid] Error response body:', JSON.stringify(error.response.body));
      console.error('[sendgrid] Error response status:', error.response.statusCode);
    }

    // Extract detailed error message if available
    let errorMessage = error.message;
    if (error.response?.body?.errors) {
      errorMessage = error.response.body.errors.map((e: any) => e.message).join(', ');
    }

    return {
      success: false,
      error: errorMessage,
      statusCode: error.code || error.response?.statusCode
    };
  }
}

// Generate a thread ID from email headers or subject
export function generateThreadId(
  inReplyTo?: string,
  references?: string,
  subject?: string,
  participants?: string[]
): string {
  // Prefer In-Reply-To header
  if (inReplyTo) {
    return inReplyTo.replace(/[<>]/g, '');
  }

  // Use References header
  if (references) {
    const refs = references.split(/\s+/);
    if (refs.length > 0) {
      return refs[0].replace(/[<>]/g, '');
    }
  }

  // Fallback: normalize subject + participant set
  if (subject) {
    const normalizedSubject = subject
      .replace(/^(Re:|Fwd:|Fw:)\s*/gi, '')
      .trim()
      .toLowerCase();
    
    const sortedParticipants = (participants || []).sort().join(',');
    
    // Create a simple hash
    const combined = `${normalizedSubject}|${sortedParticipants}`;
    let hash = 0;
    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `thread-${Math.abs(hash).toString(36)}`;
  }

  // Generate random if no context
  return `thread-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`;
}

// Normalize email status from SendGrid events
export function normalizeEmailStatus(sendGridEvent: string): string {
  const statusMap: Record<string, string> = {
    'processed': 'queued',
    'dropped': 'failed',
    'deferred': 'queued',
    'delivered': 'delivered',
    'bounce': 'bounced',
    'blocked': 'blocked',
    'spam_report': 'spam',
    'unsubscribe': 'unsubscribed',
    'open': 'delivered', // Keep delivered, open is tracked separately
    'click': 'delivered', // Keep delivered, click is tracked separately
  };
  
  return statusMap[sendGridEvent] || 'unknown';
}

// Parse inbound email headers
export function parseEmailHeaders(headersRaw: string): Record<string, string> {
  const headers: Record<string, string> = {};
  const lines = headersRaw.split(/\r?\n/);
  let currentKey = '';
  let currentValue = '';

  for (const line of lines) {
    if (line.startsWith(' ') || line.startsWith('\t')) {
      // Continuation of previous header
      currentValue += ' ' + line.trim();
    } else {
      // Save previous header if exists
      if (currentKey) {
        headers[currentKey.toLowerCase()] = currentValue;
      }
      // Parse new header
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        currentKey = line.substring(0, colonIndex).trim();
        currentValue = line.substring(colonIndex + 1).trim();
      }
    }
  }
  
  // Save last header
  if (currentKey) {
    headers[currentKey.toLowerCase()] = currentValue;
  }

  return headers;
}

// Extract snippet from email body
export function extractSnippet(text: string, maxLength: number = 160): string {
  if (!text) return '';
  
  // Remove extra whitespace and newlines
  const cleaned = text
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  
  if (cleaned.length <= maxLength) {
    return cleaned;
  }
  
  return cleaned.substring(0, maxLength - 3) + '...';
}
