// Gmail integration using Replit's Google Mail connector
// Reference: connection:conn_google-mail_01KEQQ2NS1GXEADPEMRJ5NTZ5Q

import { google } from 'googleapis';

let connectionSettings: any;

async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-mail',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings) {
    throw new Error('Gmail not connected');
  }

  const accessToken = connectionSettings?.settings?.access_token || 
    connectionSettings?.settings?.oauth?.credentials?.access_token;

  if (!accessToken) {
    throw new Error('Gmail not connected');
  }
  return accessToken;
}

// WARNING: Never cache this client.
// Access tokens expire, so a new client must be created each time.
export async function getUncachableGmailClient() {
  const accessToken = await getAccessToken();

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({
    access_token: accessToken
  });

  return google.gmail({ version: 'v1', auth: oauth2Client });
}

export interface EmailMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  snippet: string;
  date: string;
  isUnread: boolean;
  labels: string[];
}

export async function getInboxMessages(maxResults: number = 20): Promise<EmailMessage[]> {
  const gmail = await getUncachableGmailClient();
  
  // Get list of messages from inbox
  const response = await gmail.users.messages.list({
    userId: 'me',
    maxResults,
    labelIds: ['INBOX'],
  });

  const messages = response.data.messages || [];
  
  // Fetch details for each message
  const emailPromises = messages.map(async (msg) => {
    const detail = await gmail.users.messages.get({
      userId: 'me',
      id: msg.id!,
      format: 'metadata',
      metadataHeaders: ['Subject', 'From', 'Date'],
    });

    const headers = detail.data.payload?.headers || [];
    const getHeader = (name: string) => 
      headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

    const labelIds = detail.data.labelIds || [];
    
    return {
      id: msg.id!,
      threadId: msg.threadId!,
      subject: getHeader('Subject') || '(No Subject)',
      from: getHeader('From'),
      snippet: detail.data.snippet || '',
      date: getHeader('Date'),
      isUnread: labelIds.includes('UNREAD'),
      labels: labelIds,
    };
  });

  return Promise.all(emailPromises);
}

export async function checkGmailConnection(): Promise<boolean> {
  try {
    const gmail = await getUncachableGmailClient();
    await gmail.users.getProfile({ userId: 'me' });
    return true;
  } catch {
    return false;
  }
}
