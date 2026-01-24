import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Send, 
  MessageSquare, 
  CheckCheck, 
  Clock, 
  AlertCircle,
  Phone,
  Loader2,
  RefreshCw,
  CheckCircle2
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import type { Contact, Organization, Campaign } from "@shared/schema";

interface SmsTemplate {
  id: string;
  name: string;
  type: string;
  content: string;
  variables: string | null;
}

interface SmsMessage {
  id: string;
  type: string;
  direction: string;
  content: string;
  deliveryStatus: string | null;
  fromPhoneNumber: string | null;
  toPhoneNumber: string | null;
  createdAt: string;
  senderInitials: string | null;
  isResolved?: boolean | null;
}

interface SmsConversationProps {
  contactId?: string | null;
  campaignId?: string | null;
  organizationId?: string | null;
  contactPhone?: string | null;
  contactName?: string;
  compact?: boolean;
}

export function SmsConversation({
  contactId,
  campaignId,
  organizationId,
  contactPhone,
  contactName = "Contact",
  compact = false,
}: SmsConversationProps) {
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [senderInitials, setSenderInitials] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: twilioStatus } = useQuery<{ connected: boolean }>({
    queryKey: ["/api/twilio/status"],
  });

  const { data: templates = [] } = useQuery<SmsTemplate[]>({
    queryKey: ["/api/templates"],
  });

  // Fetch contact details for mail merge
  const { data: contact } = useQuery<Contact>({
    queryKey: ["/api/contacts", contactId],
    queryFn: async () => {
      const res = await fetch(`/api/contacts/${contactId}`);
      if (!res.ok) throw new Error("Failed to fetch contact");
      return res.json();
    },
    enabled: !!contactId,
  });

  // Fetch organization details for mail merge
  const { data: organization } = useQuery<Organization>({
    queryKey: ["/api/organizations", organizationId || contact?.organizationId],
    queryFn: async () => {
      const orgId = organizationId || contact?.organizationId;
      const res = await fetch(`/api/organizations/${orgId}`);
      if (!res.ok) throw new Error("Failed to fetch organization");
      return res.json();
    },
    enabled: !!(organizationId || contact?.organizationId),
  });

  // Fetch campaign details for mail merge
  const { data: campaign } = useQuery<Campaign>({
    queryKey: ["/api/campaigns", campaignId],
    queryFn: async () => {
      const res = await fetch(`/api/campaigns/${campaignId}`);
      if (!res.ok) throw new Error("Failed to fetch campaign");
      return res.json();
    },
    enabled: !!campaignId,
  });

  // Auto-resize textarea based on content
  const autoResizeTextarea = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.max(60, Math.min(300, textarea.scrollHeight))}px`;
    }
  }, []);

  useEffect(() => {
    autoResizeTextarea();
  }, [message, autoResizeTextarea]);

  // Fetch app config for support phone and other settings
  const { data: appConfig } = useQuery<{ branding: { supportPhone: string; supportEmail: string } }>({
    queryKey: ["/api/config"],
  });

  // Mail merge function to replace template variables with actual values
  const performMailMerge = useCallback((templateContent: string): string => {
    let merged = templateContent;
    
    // Contact-related fields
    const firstName = contact?.firstName || contactName?.split(" ")[0] || "";
    const lastName = contact?.lastName || contactName?.split(" ").slice(1).join(" ") || "";
    const fullName = contact ? `${contact.firstName} ${contact.lastName}`.trim() : contactName;
    
    // Organization-related fields
    const orgName = organization?.name || "";
    
    // Campaign-related fields
    const campaignName = campaign?.name || "";
    const cutoffDate = campaign?.cutoffDate 
      ? format(new Date(campaign.cutoffDate), "MMMM d, yyyy")
      : "";
    const deliveryDate = campaign?.expectedDeliveryDate
      ? format(new Date(campaign.expectedDeliveryDate), "MMMM d, yyyy")
      : "";
    
    // System/config fields
    const supportPhone = appConfig?.branding?.supportPhone || "(304) 555-0100";
    
    // Generate intake form link (uses current origin)
    const intakeFormLink = typeof window !== "undefined" 
      ? `${window.location.origin}/intake` 
      : "/intake";
    
    // Short URL for intake form using app's built-in shortener
    // Use production URL for SMS (goes to real customers)
    const productionUrl = "https://pepperoni-rollers.replit.app";
    const shortUrl = `${productionUrl}/s/go`;
    
    // Time window - use campaign delivery window or default
    const timeWindow = (campaign as any)?.deliveryTimeWindow || "9:00 AM - 5:00 PM";
    
    // Perform replacements (case-insensitive for common variations)
    const replacements: Record<string, string> = {
      "{{firstName}}": firstName,
      "{{FirstName}}": firstName,
      "{{lastname}}": lastName,
      "{{lastName}}": lastName,
      "{{LastName}}": lastName,
      "{{fullName}}": fullName,
      "{{FullName}}": fullName,
      "{{contactName}}": fullName,
      "{{ContactName}}": fullName,
      "{{organizationName}}": orgName,
      "{{OrganizationName}}": orgName,
      "{{organization}}": orgName,
      "{{Organization}}": orgName,
      "{{campaignName}}": campaignName,
      "{{CampaignName}}": campaignName,
      "{{campaign}}": campaignName,
      "{{Campaign}}": campaignName,
      "{{cutoffDate}}": cutoffDate,
      "{{CutoffDate}}": cutoffDate,
      "{{orderDeadline}}": cutoffDate,
      "{{OrderDeadline}}": cutoffDate,
      "{{deliveryDate}}": deliveryDate,
      "{{DeliveryDate}}": deliveryDate,
      "{{phone}}": contactPhone || "",
      "{{Phone}}": contactPhone || "",
      "{{email}}": contact?.email || "",
      "{{Email}}": contact?.email || "",
      "{{supportPhone}}": supportPhone,
      "{{SupportPhone}}": supportPhone,
      "{{intakeFormLink}}": intakeFormLink,
      "{{IntakeFormLink}}": intakeFormLink,
      "{{shortUrl}}": shortUrl,
      "{{ShortUrl}}": shortUrl,
      "{{timeWindow}}": timeWindow,
      "{{TimeWindow}}": timeWindow,
      "{{deliveryTimeWindow}}": timeWindow,
      "{{DeliveryTimeWindow}}": timeWindow,
    };
    
    for (const [key, value] of Object.entries(replacements)) {
      merged = merged.split(key).join(value);
    }
    
    return merged;
  }, [contact, contactName, organization, campaign, contactPhone, appConfig]);

  const smsTemplates = templates.filter(t => t.type === "sms");

  const { data: communications = [], isLoading: communicationsLoading, isFetching, refetch } = useQuery<SmsMessage[]>({
    queryKey: contactId 
      ? ["/api/communications/contact", contactId]
      : campaignId 
        ? ["/api/communications/campaign", campaignId]
        : ["/api/communications/none"],
    queryFn: async () => {
      if (contactId) {
        const res = await fetch(`/api/communications/contact/${contactId}`);
        return res.json();
      }
      if (campaignId) {
        const res = await fetch(`/api/communications/campaign/${campaignId}`);
        return res.json();
      }
      return [];
    },
    enabled: !!(contactId || campaignId),
    staleTime: 0, // Always consider data stale to ensure fresh fetch
    refetchInterval: 5000, // Poll every 5 seconds for new messages
    refetchIntervalInBackground: false, // Only poll when tab is visible
  });

  const smsMessages = communications
    .filter((c: SmsMessage) => c.type === "sms")
    .sort((a: SmsMessage, b: SmsMessage) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  // Find unresolved inbound messages
  const unresolvedInboundMessages = communications.filter(
    (c: SmsMessage) => c.type === "sms" && c.direction === "inbound" && !c.isResolved
  );

  const resolveMessagesMutation = useMutation({
    mutationFn: async (messageIds: string[]) => {
      const results = await Promise.all(
        messageIds.map(id => 
          apiRequest("PATCH", `/api/sms-inbox/${id}/resolve`, { isResolved: true })
        )
      );
      return results;
    },
    onSuccess: () => {
      toast({
        title: "Messages resolved",
        description: "All inbound messages have been marked as resolved",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/communications/contact", contactId] });
      queryClient.invalidateQueries({ queryKey: ["/api/communications/campaign", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-inbox"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to resolve messages",
        description: error.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  const handleResolveAll = () => {
    const messageIds = unresolvedInboundMessages.map((m: SmsMessage) => m.id);
    if (messageIds.length > 0) {
      resolveMessagesMutation.mutate(messageIds);
    }
  };

  const sendSmsMutation = useMutation({
    mutationFn: async (data: { to: string; body: string; contactId?: string | null; campaignId?: string | null; organizationId?: string | null; senderInitials?: string; templateUsed?: string }) => {
      return apiRequest("POST", "/api/twilio/send-sms", data);
    },
    onSuccess: () => {
      toast({
        title: "SMS Sent",
        description: `Message sent to ${contactName}`,
      });
      setMessage("");
      setSelectedTemplateId("");
      queryClient.invalidateQueries({ queryKey: ["/api/communications/contact", contactId] });
      queryClient.invalidateQueries({ queryKey: ["/api/communications/campaign", campaignId] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send SMS",
        description: error.message || "An error occurred while sending the SMS",
        variant: "destructive",
      });
    },
  });

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (templateId === "none") {
      setMessage("");
      return;
    }
    const template = smsTemplates.find(t => t.id === templateId);
    if (template) {
      // Perform mail merge to replace variables with actual values
      const mergedContent = performMailMerge(template.content);
      setMessage(mergedContent);
    }
  };

  const handleSend = () => {
    if (!contactPhone || !message.trim()) {
      toast({
        title: "Cannot send SMS",
        description: !contactPhone ? "No phone number available" : "Please enter a message",
        variant: "destructive",
      });
      return;
    }

    const templateName = selectedTemplateId 
      ? smsTemplates.find(t => t.id === selectedTemplateId)?.name 
      : undefined;

    sendSmsMutation.mutate({
      to: contactPhone,
      body: message.trim(),
      contactId,
      campaignId,
      organizationId,
      senderInitials: senderInitials || undefined,
      templateUsed: templateName,
    });
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [smsMessages.length]);

  // Manual polling interval as backup for auto-refresh
  useEffect(() => {
    if (!contactId && !campaignId) return;
    
    const intervalId = setInterval(() => {
      refetch();
    }, 5000);

    return () => clearInterval(intervalId);
  }, [contactId, campaignId, refetch]);

  const getDeliveryStatusIcon = (status: string | null) => {
    switch (status) {
      case "delivered":
        return <CheckCheck className="w-3 h-3 text-green-500" />;
      case "sent":
        return <CheckCheck className="w-3 h-3 text-muted-foreground" />;
      case "failed":
      case "undelivered":
        return <AlertCircle className="w-3 h-3 text-red-500" />;
      case "pending":
      default:
        return <Clock className="w-3 h-3 text-muted-foreground" />;
    }
  };

  const canSend = twilioStatus?.connected && contactPhone && message.trim();

  if (!twilioStatus?.connected) {
    return (
      <div className="p-4 bg-muted/50 rounded-lg text-center">
        <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">
          Twilio is not connected. SMS messaging is unavailable.
        </p>
      </div>
    );
  }

  if (!contactPhone) {
    return (
      <div className="p-4 bg-muted/50 rounded-lg text-center">
        <Phone className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">
          No phone number available for this contact.
        </p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${compact ? "h-[400px]" : "h-[500px]"}`}>
      <div className="flex items-center justify-between px-3 py-2 border-b bg-muted/30">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">SMS with {contactName}</span>
          {isFetching && !communicationsLoading && (
            <RefreshCw className="w-3 h-3 animate-spin text-muted-foreground" />
          )}
        </div>
        <div className="flex items-center gap-2">
          {unresolvedInboundMessages.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-6 gap-1 text-xs"
              onClick={handleResolveAll}
              disabled={resolveMessagesMutation.isPending}
              title="Mark all inbound messages as resolved"
              data-testid="button-resolve-all-sms"
            >
              <CheckCircle2 className="w-3 h-3" />
              {resolveMessagesMutation.isPending ? "Resolving..." : `Mark Resolved (${unresolvedInboundMessages.length})`}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh messages"
            data-testid="button-refresh-sms"
          >
            <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
          <Badge variant="outline" className="text-xs">
            {contactPhone}
          </Badge>
        </div>
      </div>

      <ScrollArea className="flex-1 p-3" ref={scrollRef}>
        <div className="space-y-3">
          {communicationsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : smsMessages.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No SMS messages yet. Send a message to start the conversation.
            </div>
          ) : (
            smsMessages.map((msg: SmsMessage) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.direction === "outbound" ? "items-end" : "items-start"}`}
              >
                {/* Sender/Receiver Name Label */}
                <span className="text-xs text-muted-foreground mb-1 px-1">
                  {msg.direction === "outbound" 
                    ? (msg.senderInitials ? `Pepperoni Rollers (${msg.senderInitials})` : "Pepperoni Rollers")
                    : contactName
                  }
                </span>
                <div
                  className={`max-w-[80%] rounded-lg px-3 py-2 ${
                    msg.direction === "outbound"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                  <div className={`flex items-center justify-end gap-1.5 mt-1 ${
                    msg.direction === "outbound" ? "text-primary-foreground/70" : "text-muted-foreground"
                  }`}>
                    <span className="text-xs">
                      {format(new Date(msg.createdAt), "MMM d, h:mm a")}
                    </span>
                    {msg.direction === "outbound" && getDeliveryStatusIcon(msg.deliveryStatus)}
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      <div className="border-t p-3 space-y-2 bg-background">
        <div className="flex items-center gap-2">
          <Select value={selectedTemplateId} onValueChange={handleTemplateSelect}>
            <SelectTrigger className="flex-1" data-testid="select-sms-template">
              <SelectValue placeholder="Select a template (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No template</SelectItem>
              {smsTemplates.map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  {template.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <div className="relative z-10">
          <textarea
            ref={textareaRef}
            placeholder="Type your message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full min-h-[60px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none overflow-hidden"
            style={{ height: "auto" }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && canSend) {
                e.preventDefault();
                handleSend();
              }
            }}
            data-testid="textarea-sms-message"
          />
        </div>
        
        <div className="flex items-center justify-end gap-2">
          <input
            type="text"
            placeholder="Initials"
            value={senderInitials}
            onChange={(e) => setSenderInitials(e.target.value.toUpperCase())}
            className="w-16 h-9 px-2 text-center text-sm border rounded-md bg-background"
            maxLength={3}
            data-testid="input-sender-initials"
          />
          <Button 
            onClick={handleSend}
            disabled={!canSend || sendSmsMutation.isPending}
            data-testid="button-send-sms"
          >
            {sendSmsMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
        
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{message.length}/160 characters</span>
          {message.length > 160 && (
            <span className="text-amber-500">
              Message will be split into {Math.ceil(message.length / 160)} parts
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
