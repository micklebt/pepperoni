import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { 
  Send, 
  Mail, 
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2,
  RefreshCw,
  Reply,
  X,
  Users,
  Plus,
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import type { Contact, Organization, Campaign } from "@shared/schema";

interface EmailTemplate {
  id: string;
  name: string;
  type: string;
  subject: string | null;
  content: string;
  variables: string | null;
  isHtml?: boolean;
}

interface EmailThread {
  threadId: string;
  subject: string;
  latestDate: string;
  messageCount: number;
  hasUnread: boolean;
  snippet: string;
  participants: string[];
}

interface EmailMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  fromEmail: string;
  to: string[];
  cc: string[];
  date: string;
  snippet: string;
  body: string;
  bodyHtml: string;
  isUnread: boolean;
  labels: string[];
  direction?: 'inbound' | 'outbound';
}

interface EmailConversationProps {
  contactId?: string | null;
  campaignId?: string | null;
  organizationId?: string | null;
  contactEmail?: string | null;
  contactName?: string;
  compact?: boolean;
}

export function EmailConversation({
  contactId,
  campaignId,
  organizationId,
  contactEmail,
  contactName = "Contact",
  compact = false,
}: EmailConversationProps) {
  const { toast } = useToast();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [isHtmlTemplate, setIsHtmlTemplate] = useState(false);
  const [senderInitials, setSenderInitials] = useState("");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [ccRecipients, setCcRecipients] = useState<string[]>([]);
  const [bccRecipients, setBccRecipients] = useState<string[]>([]);
  const [newCc, setNewCc] = useState("");
  const [newBcc, setNewBcc] = useState("");
  const [expandedMessages, setExpandedMessages] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: emailStatus } = useQuery<{ connected: boolean }>({
    queryKey: ["/api/sendgrid/status"],
  });

  const { data: templates = [] } = useQuery<EmailTemplate[]>({
    queryKey: ["/api/templates"],
  });

  const { data: contact } = useQuery<Contact>({
    queryKey: ["/api/contacts", contactId],
    queryFn: async () => {
      const res = await fetch(`/api/contacts/${contactId}`);
      if (!res.ok) throw new Error("Failed to fetch contact");
      return res.json();
    },
    enabled: !!contactId,
  });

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

  const { data: campaign } = useQuery<Campaign>({
    queryKey: ["/api/campaigns", campaignId],
    queryFn: async () => {
      const res = await fetch(`/api/campaigns/${campaignId}`);
      if (!res.ok) throw new Error("Failed to fetch campaign");
      return res.json();
    },
    enabled: !!campaignId,
  });

  const { data: appConfig } = useQuery<{ branding: { supportPhone: string; supportEmail: string } }>({
    queryKey: ["/api/config"],
  });

  const autoResizeTextarea = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.max(100, Math.min(300, textarea.scrollHeight))}px`;
    }
  }, []);

  useEffect(() => {
    autoResizeTextarea();
  }, [body, autoResizeTextarea]);

  const performMailMerge = useCallback((templateContent: string): string => {
    let merged = templateContent;
    
    const firstName = contact?.firstName || contactName?.split(" ")[0] || "";
    const lastName = contact?.lastName || contactName?.split(" ").slice(1).join(" ") || "";
    const fullName = contact ? `${contact.firstName} ${contact.lastName}`.trim() : contactName;
    const orgName = organization?.name || "";
    const campaignName = campaign?.name || "";
    const cutoffDate = campaign?.cutoffDate 
      ? format(new Date(campaign.cutoffDate), "MMMM d, yyyy")
      : "";
    const deliveryDate = campaign?.expectedDeliveryDate
      ? format(new Date(campaign.expectedDeliveryDate), "MMMM d, yyyy")
      : "";
    const supportPhone = appConfig?.branding?.supportPhone || "(304) 555-0100";
    const supportEmail = appConfig?.branding?.supportEmail || "";
    const productionUrl = "https://pepperoni-rollers.replit.app";
    const intakeFormLink = `${productionUrl}/intake`;
    const shortUrl = `${productionUrl}/s/go`;
    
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
      "{{email}}": contactEmail || "",
      "{{Email}}": contactEmail || "",
      "{{supportPhone}}": supportPhone,
      "{{SupportPhone}}": supportPhone,
      "{{supportEmail}}": supportEmail,
      "{{SupportEmail}}": supportEmail,
      "{{intakeFormLink}}": intakeFormLink,
      "{{IntakeFormLink}}": intakeFormLink,
      "{{shortUrl}}": shortUrl,
      "{{ShortUrl}}": shortUrl,
    };
    
    for (const [key, value] of Object.entries(replacements)) {
      merged = merged.split(key).join(value);
    }
    
    return merged;
  }, [contact, contactName, organization, campaign, contactEmail, appConfig]);

  const emailTemplates = templates.filter(t => t.type === "email");

  const { 
    data: contactEmails, 
    isLoading: emailsLoading, 
    isFetching, 
    refetch 
  } = useQuery<{ messages: EmailMessage[]; threads: EmailThread[]; contactEmail: string }>({
    queryKey: ["/api/gmail/contact", contactId],
    enabled: !!contactId && !!emailStatus?.connected,
    staleTime: 30000,
  });


  const sendEmailMutation = useMutation({
    mutationFn: async (data: {
      to: string[];
      cc?: string[];
      bcc?: string[];
      subject: string;
      text?: string;
      html?: string;
      threadId?: string;
      inReplyTo?: string;
      references?: string;
      contactId?: string | null;
      campaignId?: string | null;
      organizationId?: string | null;
      senderInitials?: string;
      templateUsed?: string;
    }) => {
      return apiRequest("POST", "/api/sendgrid/send-email", data);
    },
    onSuccess: () => {
      toast({
        title: "Email Sent",
        description: `Email sent to ${contactName}`,
      });
      setSubject("");
      setBody("");
      setSelectedTemplateId("");
      setIsHtmlTemplate(false);
      setCcRecipients([]);
      setBccRecipients([]);
      setShowCcBcc(false);
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/contact", contactId] });
      queryClient.invalidateQueries({ queryKey: ["/api/communications/contact", contactId] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send email",
        description: error.message || "An error occurred while sending the email",
        variant: "destructive",
      });
    },
  });

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (templateId === "none") {
      setSubject("");
      setBody("");
      setIsHtmlTemplate(false);
      return;
    }
    const template = emailTemplates.find(t => t.id === templateId);
    if (template) {
      const mergedSubject = template.subject ? performMailMerge(template.subject) : "";
      const mergedBody = performMailMerge(template.content);
      setSubject(mergedSubject);
      setBody(mergedBody);
      setIsHtmlTemplate(template.isHtml ?? false);
    }
  };


  const handleSend = () => {
    if (!contactEmail || !subject.trim() || !body.trim()) {
      toast({
        title: "Cannot send email",
        description: !contactEmail ? "No email address available" : !subject.trim() ? "Please enter a subject" : "Please enter a message",
        variant: "destructive",
      });
      return;
    }

    const templateName = selectedTemplateId 
      ? emailTemplates.find(t => t.id === selectedTemplateId)?.name 
      : undefined;

    sendEmailMutation.mutate({
      to: [contactEmail],
      cc: ccRecipients.length > 0 ? ccRecipients : undefined,
      bcc: bccRecipients.length > 0 ? bccRecipients : undefined,
      subject: subject.trim(),
      text: isHtmlTemplate ? undefined : body.trim(),
      html: isHtmlTemplate ? body.trim() : undefined,
      contactId,
      campaignId,
      organizationId,
      senderInitials: senderInitials || undefined,
      templateUsed: templateName,
    });
  };

  const addCcRecipient = () => {
    if (newCc.trim() && !ccRecipients.includes(newCc.trim())) {
      setCcRecipients([...ccRecipients, newCc.trim()]);
      setNewCc("");
    }
  };

  const addBccRecipient = () => {
    if (newBcc.trim() && !bccRecipients.includes(newBcc.trim())) {
      setBccRecipients([...bccRecipients, newBcc.trim()]);
      setNewBcc("");
    }
  };

  const removeCcRecipient = (email: string) => {
    setCcRecipients(ccRecipients.filter(e => e !== email));
  };

  const removeBccRecipient = (email: string) => {
    setBccRecipients(bccRecipients.filter(e => e !== email));
  };

  const toggleMessageExpanded = (messageId: string) => {
    setExpandedMessages(prev => {
      const next = new Set(prev);
      if (next.has(messageId)) {
        next.delete(messageId);
      } else {
        next.add(messageId);
      }
      return next;
    });
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [contactEmails?.messages?.length]);

  const canSend = emailStatus?.connected && contactEmail && subject.trim() && body.trim();

  if (!emailStatus?.connected) {
    return (
      <div className="p-4 bg-muted/50 rounded-lg text-center">
        <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">
          Email service is not connected. Email messaging is unavailable.
        </p>
      </div>
    );
  }

  if (!contactEmail) {
    return (
      <div className="p-4 bg-muted/50 rounded-lg text-center">
        <Mail className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">
          No email address available for this contact.
        </p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${compact ? "h-[400px]" : "h-[500px]"}`} style={{ width: '100%', maxWidth: '100%', overflow: 'hidden', boxSizing: 'border-box' }}>
      <div className="flex items-center justify-between px-3 py-2 border-b bg-muted/30">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">Email with {contactName}</span>
          {isFetching && !emailsLoading && (
            <RefreshCw className="w-3 h-3 animate-spin text-muted-foreground" />
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh emails"
            data-testid="button-refresh-email"
          >
            <RefreshCw className={`w-3 h-3 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
          <Badge variant="outline" className="text-xs max-w-[200px] truncate">
            {contactEmail}
          </Badge>
        </div>
      </div>

      <ScrollArea className="flex-1 p-3 w-full max-w-full" ref={scrollRef}>
        <div className="space-y-2">
          {emailsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : !contactEmails?.messages || contactEmails.messages.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No email conversations found. Compose a new email to start.
            </div>
          ) : (
            contactEmails.messages.map((msg, index) => {
              const isExpanded = expandedMessages.has(msg.id);
              const isFromMe = msg.direction === 'outbound';
              const isLatest = index === contactEmails.messages.length - 1;
              
              return (
                <div
                  key={msg.id}
                  className={`rounded-lg border ${isFromMe ? 'bg-primary/5 border-primary/20' : 'bg-muted/50'}`}
                  data-testid={`email-message-${msg.id}`}
                >
                  <Collapsible open={isExpanded || isLatest}>
                    <CollapsibleTrigger
                      className="w-full p-3 text-left hover:bg-muted/30 transition-colors"
                      onClick={() => toggleMessageExpanded(msg.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm truncate">
                              {isFromMe ? 'Me' : msg.from}
                            </span>
                            {msg.isUnread && (
                              <Badge variant="default" className="text-xs">New</Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {msg.subject}
                          </div>
                          {!isExpanded && !isLatest && (
                            <p className="text-xs text-muted-foreground truncate mt-1">
                              {msg.snippet}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(msg.date), "MMM d, h:mm a")}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSubject(msg.subject.startsWith("Re:") ? msg.subject : `Re: ${msg.subject}`);
                              setBody("");
                              setSelectedTemplateId("");
                            }}
                            data-testid={`button-reply-${msg.id}`}
                          >
                            <Reply className="w-3 h-3" />
                          </Button>
                          {isExpanded || isLatest ? (
                            <ChevronUp className="w-4 h-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                      </div>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="px-3 pb-3 pt-0">
                        <div className="text-xs text-muted-foreground mb-2">
                          <div>To: {Array.isArray(msg.to) ? msg.to.join(", ") : msg.to}</div>
                          {msg.cc && msg.cc.length > 0 && <div>Cc: {msg.cc.join(", ")}</div>}
                        </div>
                        {msg.bodyHtml ? (
                          <div 
                            className="prose prose-sm max-w-none dark:prose-invert text-sm"
                            dangerouslySetInnerHTML={{ __html: msg.bodyHtml }}
                          />
                        ) : (
                          <p className="text-sm whitespace-pre-wrap">{msg.body}</p>
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      <div className="border-t p-2 bg-background flex-shrink-0 w-full overflow-hidden">
        <div className="space-y-2 w-full">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedTemplateId} onValueChange={handleTemplateSelect}>
              <SelectTrigger className="w-[180px]" data-testid="select-email-template">
                <SelectValue placeholder="Template (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No template</SelectItem>
                {emailTemplates.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant={showCcBcc ? "secondary" : "outline"}
              size="sm"
              onClick={() => setShowCcBcc(!showCcBcc)}
              data-testid="button-toggle-cc-bcc"
            >
              <Users className="w-4 h-4 mr-1" />
              CC / BCC
              {(ccRecipients.length > 0 || bccRecipients.length > 0) && (
                <Badge variant="default" className="ml-1">
                  {ccRecipients.length + bccRecipients.length}
                </Badge>
              )}
            </Button>
          </div>

          {showCcBcc && (
            <div className="space-y-2 p-2 bg-muted/30 rounded">
              <div className="space-y-1">
                <label className="text-xs font-medium">Cc:</label>
                <div className="flex flex-wrap gap-1">
                  {ccRecipients.map((email) => (
                    <Badge key={email} variant="secondary" className="text-xs">
                      {email}
                      <button
                        onClick={() => removeCcRecipient(email)}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="w-2 h-2" />
                      </button>
                    </Badge>
                  ))}
                  <div className="flex items-center gap-1">
                    <Input
                      value={newCc}
                      onChange={(e) => setNewCc(e.target.value)}
                      placeholder="Add email"
                      className="h-6 text-xs w-32"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCcRecipient();
                        }
                      }}
                      data-testid="input-add-cc"
                    />
                    <Button variant="ghost" size="icon" className="h-5 w-5" onClick={addCcRecipient}>
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Bcc:</label>
                <div className="flex flex-wrap gap-1">
                  {bccRecipients.map((email) => (
                    <Badge key={email} variant="secondary" className="text-xs">
                      {email}
                      <button
                        onClick={() => removeBccRecipient(email)}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="w-2 h-2" />
                      </button>
                    </Badge>
                  ))}
                  <div className="flex items-center gap-1">
                    <Input
                      value={newBcc}
                      onChange={(e) => setNewBcc(e.target.value)}
                      placeholder="Add email"
                      className="h-6 text-xs w-32"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addBccRecipient();
                        }
                      }}
                      data-testid="input-add-bcc"
                    />
                    <Button variant="ghost" size="icon" className="h-5 w-5" onClick={addBccRecipient}>
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <Input
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="text-sm w-full"
            data-testid="input-email-subject"
          />
          
          <Textarea
            ref={textareaRef}
            placeholder="Compose your email..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full min-h-[80px] max-h-[120px] text-sm resize-none"
            data-testid="textarea-email-body"
          />
          
          <div className="flex items-center justify-end gap-2">
            <Input
              type="text"
              placeholder="Initials"
              value={senderInitials}
              onChange={(e) => setSenderInitials(e.target.value.toUpperCase())}
              className="w-14 h-8 px-1 text-center text-sm"
              maxLength={3}
              data-testid="input-email-sender-initials"
            />
            <Button 
              size="sm"
              onClick={handleSend}
              disabled={!canSend || sendEmailMutation.isPending}
              data-testid="button-send-email"
            >
              {sendEmailMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-1" />
              ) : (
                <Send className="w-4 h-4 mr-1" />
              )}
              Send
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
