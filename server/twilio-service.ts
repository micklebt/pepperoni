// Twilio SMS Service - Supports mock mode, direct env vars, and Replit Integration
import twilio from 'twilio';

let connectionSettings: any;

// Check if mock mode is enabled
function isMockMode(): boolean {
  return process.env.MOCK_SERVICES === 'true';
}

async function getCredentials() {
  // Mock mode - return fake credentials
  if (isMockMode()) {
    return {
      accountSid: 'mock-account-sid',
      apiKey: 'mock-api-key',
      apiKeySecret: 'mock-api-secret',
      phoneNumber: '+10000000000',
      useAuthToken: true,
      mockMode: true
    };
  }

  // First, check for direct environment variables (local development)
  console.log('[twilio] Checking env vars:', {
    hasAccountSid: !!process.env.TWILIO_ACCOUNT_SID,
    hasAuthToken: !!process.env.TWILIO_AUTH_TOKEN,
    hasPhoneNumber: !!process.env.TWILIO_PHONE_NUMBER,
    accountSidPrefix: process.env.TWILIO_ACCOUNT_SID?.substring(0, 4),
  });

  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
    console.log('[twilio] Using direct environment variables');
    return {
      accountSid: process.env.TWILIO_ACCOUNT_SID,
      apiKey: process.env.TWILIO_ACCOUNT_SID, // Use account SID as api key for auth token auth
      apiKeySecret: process.env.TWILIO_AUTH_TOKEN,
      phoneNumber: process.env.TWILIO_PHONE_NUMBER,
      useAuthToken: true,
      mockMode: false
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
    throw new Error('Twilio not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER, or enable MOCK_SERVICES=true for testing.');
  }

  const response = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=twilio',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  );
  const data = await response.json();
  connectionSettings = data.items?.[0];

  console.log('Twilio connector response:', {
    hasItems: !!data.items,
    itemsCount: data.items?.length,
    hasSettings: !!connectionSettings?.settings,
    settingsKeys: connectionSettings?.settings ? Object.keys(connectionSettings.settings) : []
  });

  if (!connectionSettings || (!connectionSettings.settings.account_sid || !connectionSettings.settings.api_key || !connectionSettings.settings.api_key_secret)) {
    throw new Error('Twilio not connected');
  }
  return {
    accountSid: connectionSettings.settings.account_sid,
    apiKey: connectionSettings.settings.api_key,
    apiKeySecret: connectionSettings.settings.api_key_secret,
    phoneNumber: connectionSettings.settings.phone_number,
    useAuthToken: false,
    mockMode: false
  };
}

export async function getTwilioClient() {
  const creds = await getCredentials();
  if (creds.useAuthToken) {
    // Direct auth token authentication
    return twilio(creds.accountSid, creds.apiKeySecret);
  }
  // API key authentication (Replit connector)
  return twilio(creds.apiKey, creds.apiKeySecret, {
    accountSid: creds.accountSid
  });
}

export async function getTwilioFromPhoneNumber() {
  const { phoneNumber } = await getCredentials();
  return phoneNumber;
}

export async function checkTwilioConnection(): Promise<boolean> {
  try {
    const creds = await getCredentials();
    if (creds.mockMode) {
      console.log('[twilio] Running in MOCK MODE - SMS will be logged but not sent');
    }
    return true;
  } catch {
    return false;
  }
}

export interface SendSmsParams {
  to: string;
  body: string;
}

export interface SendSmsResult {
  success: boolean;
  messageSid?: string;
  error?: string;
}

export async function sendSms({ to, body }: SendSmsParams): Promise<SendSmsResult> {
  try {
    // Format phone number if needed (ensure it starts with +1 for US)
    let formattedTo = to.replace(/[^\d+]/g, '');
    if (!formattedTo.startsWith('+')) {
      if (formattedTo.length === 10) {
        formattedTo = '+1' + formattedTo;
      } else if (formattedTo.length === 11 && formattedTo.startsWith('1')) {
        formattedTo = '+' + formattedTo;
      }
    }

    // Get credentials first to check what we have
    const creds = await getCredentials();

    // Mock mode - log SMS instead of sending
    if (creds.mockMode) {
      const mockSid = `MOCK_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      console.log('[twilio] MOCK MODE - SMS logged (not sent):');
      console.log('  To:', formattedTo);
      console.log('  From:', creds.phoneNumber);
      console.log('  Body:', body);
      console.log('  Mock SID:', mockSid);

      return { success: true, messageSid: mockSid };
    }

    console.log('Twilio credentials loaded:', {
      hasAccountSid: !!creds.accountSid,
      hasApiKey: !!creds.apiKey,
      hasApiKeySecret: !!creds.apiKeySecret,
      hasPhoneNumber: !!creds.phoneNumber,
      accountSidPrefix: creds.accountSid?.substring(0, 4),
      apiKeyPrefix: creds.apiKey?.substring(0, 4)
    });

    const client = await getTwilioClient();
    const fromNumber = await getTwilioFromPhoneNumber();

    if (!fromNumber) {
      return { success: false, error: 'No Twilio phone number configured' };
    }

    console.log('Sending SMS from', fromNumber, 'to', formattedTo);

    const message = await client.messages.create({
      body,
      from: fromNumber,
      to: formattedTo
    });

    return { success: true, messageSid: message.sid };
  } catch (error: any) {
    console.error('Twilio SMS error:', error);
    return { success: false, error: error.message || 'Failed to send SMS' };
  }
}
