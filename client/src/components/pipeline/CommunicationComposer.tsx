import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Mail, MessageSquare, FileText, Send, Eye, Edit3, User, Building2, Phone, MapPin, ExternalLink, AlertCircle, Info, Calendar, DollarSign, Target, Truck, Paperclip, X, File, Image, Music, Video, Loader2, Plus, Save, ChevronDown, ChevronUp } from "lucide-react";
import { mergeTemplate } from "@/lib/communicationTemplates";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { RichTextEditor } from "@/components/RichTextEditor";
import {
  Alert,
  AlertDescription,
} from "@/components/ui/alert";
import { useUpload } from "@/hooks/use-upload";

interface Attachment {
  name: string;
  path: string;
  size: number;
  contentType: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

// Convert plain text to HTML for rich text editor
function textToHtml(text: string): string {
  if (!text) return "";
  // Check if content already contains HTML tags
  if (/<[^>]+>/.test(text)) {
    return text; // Already HTML
  }
  // Convert plain text to HTML paragraphs
  return text
    .split(/\n\n+/) // Split by double line breaks (paragraphs)
    .map(paragraph => {
      // Convert single line breaks within paragraphs to <br>
      const withBreaks = paragraph.trim().replace(/\n/g, '<br>');
      return `<p>${withBreaks}</p>`;
    })
    .join('');
}

function getFileIcon(contentType: string) {
  if (contentType.startsWith("image/")) return Image;
  if (contentType.startsWith("audio/")) return Music;
  if (contentType.startsWith("video/")) return Video;
  return File;
}

interface Template {
  id: string;
  name: string;
  category: string;
  type: "email" | "sms";
  subject: string | null;
  content: string;
  variables: string[] | null;
  isActive: boolean;
}

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  organizationId: string | null;
}

interface Organization {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
}

interface Campaign {
  id: string;
  name: string;
  organizationId: string | null;
  contactId: string | null;
  goalAmount: string | null;
  orderTotal?: string | null;
  endDate: string | null;
  expectedDeliveryDate: string | null;
}

interface CommunicationComposerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedContactId?: string | null;
  preselectedOrganizationId?: string | null;
  preselectedCampaignId?: string | null;
  preselectedTemplateName?: string | null;
}

const typeIcons: Record<string, typeof Mail> = {
  email: Mail,
  sms: MessageSquare,
  letter: FileText,
};

const typeColors: Record<string, string> = {
  email: "bg-blue-500",
  sms: "bg-green-500",
  letter: "bg-amber-500",
};

export function CommunicationComposer({
  open,
  onOpenChange,
  preselectedContactId,
  preselectedOrganizationId,
  preselectedCampaignId,
  preselectedTemplateName,
}: CommunicationComposerProps) {
  const { toast } = useToast();
  
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [recipientType, setRecipientType] = useState<"contact" | "organization">("contact");
  const [selectedContactId, setSelectedContactId] = useState<string>("");
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string>("");
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
  const [senderInitials, setSenderInitials] = useState<string>("");
  const [editedSubject, setEditedSubject] = useState<string>("");
  const [editedContent, setEditedContent] = useState<string>("");
  const [mode, setMode] = useState<"preview" | "edit">("preview");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [bccEmails, setBccEmails] = useState<string[]>([]);
  const [newCcEmail, setNewCcEmail] = useState<string>("");
  const [newBccEmail, setNewBccEmail] = useState<string>("");
  const [showCcBcc, setShowCcBcc] = useState<boolean>(false);
  
  // Track initialization to prevent re-running useEffect when data arrays change
  const isInitializedRef = useRef(false);
  const prevOpenRef = useRef(open);
  const lastTemplateIdRef = useRef<string | null>(null);

  const { uploadFile, isUploading } = useUpload({
    onSuccess: (response) => {
      if (response.objectPath && response.metadata) {
        const newAttachment: Attachment = {
          name: response.metadata.name,
          path: response.objectPath,
          size: response.metadata.size,
          contentType: response.metadata.contentType,
        };
        setAttachments(prev => [...prev, newAttachment]);
        toast({
          title: "File Uploaded",
          description: `${response.metadata.name} attached successfully`,
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadFile(file);
      e.target.value = ""; // Reset input
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const { data: contacts } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
  });

  const { data: organizations } = useQuery<Organization[]>({
    queryKey: ["/api/organizations"],
  });

  const { data: campaigns } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
  });

  const { data: templates = [] } = useQuery<Template[]>({
    queryKey: ["/api/templates"],
  });

  const { data: twilioStatus } = useQuery<{ connected: boolean }>({
    queryKey: ["/api/twilio/status"],
    staleTime: 60000,
  });

  const { data: sendgridStatus } = useQuery<{ connected: boolean; fromEmail?: string }>({
    queryKey: ["/api/sendgrid/status"],
    staleTime: 60000,
  });

  // Initialize form when dialog opens - only run once per open event
  // Use stable primitive dependencies to prevent infinite loops
  const templatesLength = templates.length;
  const campaignsLength = campaigns?.length ?? 0;
  const contactsLength = contacts?.length ?? 0;
  
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    
    // Only initialize on transition from closed to open
    if (open && !wasOpen) {
      isInitializedRef.current = false; // Reset for fresh initialization
    }
    
    if (!open) {
      isInitializedRef.current = false;
      resetForm();
      return;
    }
    
    // Skip if already initialized for this open session
    if (isInitializedRef.current) return;
    
    // Wait for data to be available before initializing
    const hasRequiredData = templatesLength > 0 || (!preselectedTemplateName);
    if (!hasRequiredData && preselectedTemplateName) return;
    
    isInitializedRef.current = true;
    
    setSelectedCampaignId(preselectedCampaignId || "");
    
    // Preselect template by name if provided
    if (preselectedTemplateName && templatesLength > 0) {
      const template = templates.find(t => t.name === preselectedTemplateName);
      if (template) {
        setSelectedTemplateId(template.id);
      }
    }
    
    if (preselectedContactId) {
      setSelectedContactId(preselectedContactId);
      setRecipientType("contact");
      // Also set organization if contact has one
      const contact = contacts?.find(c => c.id === preselectedContactId);
      if (contact?.organizationId) {
        setSelectedOrganizationId(contact.organizationId);
      }
    } else if (preselectedCampaignId && campaignsLength > 0) {
      const campaign = campaigns?.find(c => c.id === preselectedCampaignId);
      if (campaign) {
        // Auto-populate both contact and organization from campaign
        if (campaign.contactId) {
          setSelectedContactId(campaign.contactId);
          setRecipientType("contact");
        }
        if (campaign.organizationId) {
          setSelectedOrganizationId(campaign.organizationId);
          // If no contact, fall back to organization as recipient
          if (!campaign.contactId) {
            setRecipientType("organization");
          }
        }
      }
    } else if (preselectedOrganizationId) {
      setSelectedOrganizationId(preselectedOrganizationId);
      setRecipientType("organization");
    } else {
      setSelectedContactId("");
      setSelectedOrganizationId("");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preselectedContactId, preselectedOrganizationId, preselectedCampaignId, preselectedTemplateName, templatesLength, campaignsLength, contactsLength]);

  const selectedTemplate = useMemo(() => {
    return templates.find(t => t.id === selectedTemplateId);
  }, [templates, selectedTemplateId]);

  const selectedContact = useMemo(() => {
    return contacts?.find(c => c.id === selectedContactId);
  }, [contacts, selectedContactId]);

  const selectedOrganization = useMemo(() => {
    if (recipientType === "organization") {
      return organizations?.find(o => o.id === selectedOrganizationId);
    }
    if (selectedContact?.organizationId) {
      return organizations?.find(o => o.id === selectedContact.organizationId);
    }
    return null;
  }, [organizations, selectedOrganizationId, selectedContact, recipientType]);

  const selectedCampaign = useMemo(() => {
    return campaigns?.find(c => c.id === selectedCampaignId);
  }, [campaigns, selectedCampaignId]);

  const relevantCampaigns = useMemo(() => {
    if (!campaigns) return [];
    const orgId = selectedOrganization?.id;
    const contactId = selectedContact?.id;
    
    return campaigns.filter(c => {
      if (orgId && c.organizationId === orgId) return true;
      if (contactId && c.contactId === contactId) return true;
      return false;
    });
  }, [campaigns, selectedOrganization, selectedContact]);

  const mergeData = useMemo(() => {
    // Build the intake form link using the current origin
    const baseUrl = window.location.origin;
    const intakeFormLink = `${baseUrl}/intake`;
    
    // Short URL for intake form using app's built-in shortener
    // Use production URL for SMS (goes to real customers)
    const productionUrl = "https://pepperoni-rollers.replit.app";
    const shortUrl = `${productionUrl}/s/go`;
    
    const data: Record<string, string | undefined> = {
      senderInitials: senderInitials || "PR",
      intakeFormLink: intakeFormLink,
      shortUrl: shortUrl,
      supportPhone: "(304) 555-0100",
      supportEmail: "support@pepperonirollers.com",
    };

    if (selectedContact) {
      // Primary names
      data.contactFirstName = selectedContact.firstName;
      data.contactLastName = selectedContact.lastName;
      data.contactEmail = selectedContact.email;
      data.contactPhone = selectedContact.phone || "";
      // Aliases for common template variable names
      data.firstName = selectedContact.firstName;
      data.lastName = selectedContact.lastName;
      data.email = selectedContact.email;
      data.phone = selectedContact.phone || "";
      data.contactName = `${selectedContact.firstName} ${selectedContact.lastName}`;
      data.name = `${selectedContact.firstName} ${selectedContact.lastName}`;
    }

    if (selectedOrganization) {
      data.organizationName = selectedOrganization.name;
      data.organizationAddress = selectedOrganization.address || "";
      data.organizationCity = selectedOrganization.city || "";
      data.organizationState = selectedOrganization.state || "";
      // Aliases
      data.orgName = selectedOrganization.name;
      data.organization = selectedOrganization.name;
      data.address = selectedOrganization.address || "";
      data.city = selectedOrganization.city || "";
      data.state = selectedOrganization.state || "";
    }

    if (selectedCampaign) {
      // Primary campaign fields
      data.campaignName = selectedCampaign.name;
      data.goalAmount = selectedCampaign.goalAmount ? `$${parseFloat(selectedCampaign.goalAmount).toLocaleString()}` : "";
      data.orderTotal = selectedCampaign.orderTotal ? `$${parseFloat(selectedCampaign.orderTotal).toLocaleString()}` : "$0";
      data.startDate = selectedCampaign.startDate ? new Date(selectedCampaign.startDate).toLocaleDateString() : "";
      data.endDate = selectedCampaign.endDate ? new Date(selectedCampaign.endDate).toLocaleDateString() : "";
      data.deliveryDate = selectedCampaign.expectedDeliveryDate ? new Date(selectedCampaign.expectedDeliveryDate).toLocaleDateString() : "";
      data.participantCount = selectedCampaign.participantCount?.toString() || "";
      
      // cutoffDate: use campaign's cutoffDate if available, otherwise fall back to endDate
      const cutoffDateValue = selectedCampaign.cutoffDate 
        ? new Date(selectedCampaign.cutoffDate).toLocaleDateString() 
        : (selectedCampaign.endDate ? new Date(selectedCampaign.endDate).toLocaleDateString() : "");
      data.cutoffDate = cutoffDateValue;
      
      // Time window for delivery - use campaign's deliveryTimeWindow if available, otherwise default
      const timeWindowValue = (selectedCampaign as any).deliveryTimeWindow || "9:00 AM - 5:00 PM";
      data.timeWindow = timeWindowValue;
      data.deliveryTimeWindow = timeWindowValue;
      
      // Aliases for common template variable names
      data.campaign = selectedCampaign.name;
      data.goal = selectedCampaign.goalAmount ? `$${parseFloat(selectedCampaign.goalAmount).toLocaleString()}` : "";
      data.total = selectedCampaign.orderTotal ? `$${parseFloat(selectedCampaign.orderTotal).toLocaleString()}` : "$0";
      data.deadline = cutoffDateValue;
      data.orderDeadline = cutoffDateValue;
      data.ordersDueDate = cutoffDateValue;
      data.finalNumbersDueDate = cutoffDateValue;
      data.delivery = selectedCampaign.expectedDeliveryDate ? new Date(selectedCampaign.expectedDeliveryDate).toLocaleDateString() : "";
    }
    
    // Add default timeWindow if no campaign selected (for templates that need it regardless)
    if (!data.timeWindow) {
      data.timeWindow = "9:00 AM - 5:00 PM";
      data.deliveryTimeWindow = "9:00 AM - 5:00 PM";
    }
    
    // Build composite address for deliveryAddress
    if (selectedOrganization) {
      const addressParts = [
        selectedOrganization.address,
        selectedOrganization.city,
        selectedOrganization.state,
        selectedOrganization.zipCode
      ].filter(Boolean);
      data.deliveryAddress = addressParts.join(", ");
    }

    return data;
  }, [selectedContact, selectedOrganization, selectedCampaign, senderInitials]);

  // Extract primitive values to avoid object reference issues in useMemo
  const templateId = selectedTemplate?.id;
  const templateName = selectedTemplate?.name;
  const templateType = selectedTemplate?.type;
  const templateSubject = selectedTemplate?.subject || "";
  const templateContent = selectedTemplate?.content || "";
  const templateCategory = selectedTemplate?.category;
  
  const mergedContent = useMemo(() => {
    if (!templateId) return { subject: "", content: "" };
    const templateForMerge = {
      id: templateId,
      name: templateName || "",
      type: templateType as "email" | "letter" | "sms",
      subject: templateSubject,
      content: templateContent,
      description: templateCategory,
    };
    const merged = mergeTemplate(templateForMerge, mergeData);
    // Convert plain text to HTML for email templates
    if (templateType === "email") {
      return {
        ...merged,
        content: textToHtml(merged.content),
      };
    }
    return merged;
  }, [templateId, templateName, templateType, templateSubject, templateContent, templateCategory, mergeData]);

  // Update edited content when merged content changes
  // Using string values as dependencies to avoid infinite loops from object reference changes
  const mergedSubject = mergedContent.subject;
  const mergedContentText = mergedContent.content;
  
  useEffect(() => {
    // Always update when template changes (even in edit mode)
    if (templateId && templateId !== lastTemplateIdRef.current) {
      lastTemplateIdRef.current = templateId;
      setEditedSubject(mergedSubject);
      setEditedContent(mergedContentText);
    }
    // Also update when in preview mode and merge data changes
    // Only run this if the template hasn't changed to avoid double-setting
    else if (templateId && mode === "preview") {
      setEditedSubject(mergedSubject);
      setEditedContent(mergedContentText);
    }
  }, [mergedSubject, mergedContentText, templateId, mode]);

  const sendMutation = useMutation({
    mutationFn: async () => {
      const isSms = selectedTemplate?.type === "sms";
      const isEmail = selectedTemplate?.type === "email";
      
      if (isSms && selectedContact?.phone) {
        const smsResponse = await apiRequest("POST", "/api/twilio/send-sms", {
          to: selectedContact.phone,
          body: editedContent,
          contactId: selectedContact?.id,
          campaignId: selectedCampaign?.id,
          organizationId: selectedOrganization?.id,
          senderInitials: senderInitials,
          templateUsed: selectedTemplate?.name,
        });
        const smsResult = await smsResponse.json();
        if (!smsResult.success) {
          throw new Error(smsResult.error || "Failed to send SMS");
        }
        return smsResult; // SMS is logged by the backend, no need to call /api/communications
      }
      
      // Send email via SendGrid if email template and contact has email
      if (isEmail && selectedContact?.email && sendgridStatus?.connected) {
        const emailResponse = await apiRequest("POST", "/api/sendgrid/send-email", {
          to: selectedContact.email,
          cc: ccEmails.length > 0 ? ccEmails : undefined,
          bcc: bccEmails.length > 0 ? bccEmails : undefined,
          subject: editedSubject,
          text: editedContent.replace(/<[^>]*>/g, ''), // Strip HTML for plain text
          html: editedContent,
          contactId: selectedContact?.id,
          campaignId: selectedCampaign?.id,
          organizationId: selectedOrganization?.id,
          senderInitials: senderInitials,
          templateUsed: selectedTemplate?.name,
        });
        const emailResult = await emailResponse.json();
        if (!emailResult.success) {
          throw new Error(emailResult.error || "Failed to send email");
        }
        return emailResult; // Email is logged by the backend
      }
      
      // Fallback: just log to communications (for when no provider is connected)
      const payload = {
        contactId: selectedContact?.id || null,
        organizationId: selectedOrganization?.id || null,
        campaignId: selectedCampaign?.id || null,
        type: selectedTemplate?.type || "email",
        direction: "outbound",
        subject: editedSubject,
        content: editedContent,
        templateUsed: selectedTemplate?.name || null,
        senderInitials: senderInitials,
        sentBy: null,
        attachments: attachments.length > 0 ? JSON.stringify(attachments) : null,
      };
      
      const response = await apiRequest("POST", "/api/communications", payload);
      return response.json();
    },
    onSuccess: () => {
      const isSms = selectedTemplate?.type === "sms";
      const isEmail = selectedTemplate?.type === "email";
      const sentViaProvider = (isSms && twilioStatus?.connected) || (isEmail && sendgridStatus?.connected);
      
      toast({
        title: sentViaProvider 
          ? (isSms ? "SMS Sent" : "Email Sent")
          : "Communication Logged",
        description: sentViaProvider
          ? (isSms 
              ? `SMS sent to ${selectedContact?.phone} and logged with initials "${senderInitials}"`
              : `Email sent to ${selectedContact?.email} and logged with initials "${senderInitials}"`)
          : `${selectedTemplate?.type?.toUpperCase() || "Message"} logged successfully with initials "${senderInitials}" at ${new Date().toLocaleString()}`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/communications"] });
      if (selectedContact?.id) {
        queryClient.invalidateQueries({ queryKey: ["/api/communications/contact", selectedContact.id] });
      }
      if (selectedCampaign?.id) {
        queryClient.invalidateQueries({ queryKey: ["/api/communications/campaign", selectedCampaign.id] });
      }
      resetForm();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send communication. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Save template mutation
  const saveTemplateMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTemplate) throw new Error("No template selected");
      
      const response = await apiRequest("PUT", `/api/templates/${selectedTemplate.id}`, {
        name: selectedTemplate.name,
        type: selectedTemplate.type,
        category: selectedTemplate.category,
        subject: editedSubject,
        content: editedContent,
      });
      
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Failed to save template");
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Template Saved",
        description: `Template "${selectedTemplate?.name}" has been updated.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error Saving Template",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setSelectedTemplateId("");
    setSelectedContactId("");
    setSelectedOrganizationId("");
    setSelectedCampaignId("");
    setSenderInitials("");
    setEditedSubject("");
    setEditedContent("");
    setMode("preview");
    setAttachments([]);
    setCcEmails([]);
    setBccEmails([]);
    setNewCcEmail("");
    setNewBccEmail("");
    setShowCcBcc(false);
    lastTemplateIdRef.current = null;
  };

  const addCcEmail = () => {
    const email = newCcEmail.trim();
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !ccEmails.includes(email)) {
      setCcEmails(prev => [...prev, email]);
      setNewCcEmail("");
    }
  };

  const removeCcEmail = (email: string) => {
    setCcEmails(prev => prev.filter(e => e !== email));
  };

  const addBccEmail = () => {
    const email = newBccEmail.trim();
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !bccEmails.includes(email)) {
      setBccEmails(prev => [...prev, email]);
      setNewBccEmail("");
    }
  };

  const removeBccEmail = (email: string) => {
    setBccEmails(prev => prev.filter(e => e !== email));
  };

  const canSend = () => {
    const isSms = selectedTemplate?.type === "sms";
    
    if (isSms) {
      return (
        selectedTemplate &&
        senderInitials.trim().length >= 2 &&
        selectedContact?.phone &&
        editedContent.trim().length > 0 &&
        twilioStatus?.connected
      );
    }
    
    return (
      selectedTemplate &&
      senderInitials.trim().length >= 2 &&
      (selectedContact || selectedOrganization) &&
      editedContent.trim().length > 0
    );
  };

  const openGmailCompose = () => {
    if (!selectedContact?.email) return;
    const subject = encodeURIComponent(editedSubject);
    const body = encodeURIComponent(editedContent.replace(/<[^>]*>/g, ''));
    window.open(`https://mail.google.com/mail/?view=cm&to=${selectedContact.email}&su=${subject}&body=${body}`, '_blank');
  };

  const TypeIcon = selectedTemplate ? typeIcons[selectedTemplate.type] : Mail;

  const getContactWithOrg = (contact: Contact) => {
    const org = organizations?.find(o => o.id === contact.organizationId);
    return { ...contact, organizationName: org?.name };
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            Compose Communication
          </DialogTitle>
          <DialogDescription>
            Select a template and recipient, then preview and edit before sending.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Select Template</Label>
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger data-testid="select-template">
                  <SelectValue placeholder="Choose a template..." />
                </SelectTrigger>
                <SelectContent>
                  {templates.filter(t => t.isActive).map((template) => {
                    const Icon = typeIcons[template.type] || Mail;
                    return (
                      <SelectItem key={template.id} value={template.id}>
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4" />
                          <span>{template.name}</span>
                          <Badge variant="outline" className="text-xs ml-2">
                            {template.type}
                          </Badge>
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {selectedTemplate && selectedTemplate.category && (
                <p className="text-xs text-muted-foreground">{selectedTemplate.category.replace(/_/g, ' ')}</p>
              )}
            </div>

            {selectedTemplate?.type === "sms" && !twilioStatus?.connected && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Twilio is not connected. SMS messages cannot be sent until Twilio is configured.
                </AlertDescription>
              </Alert>
            )}

            {selectedTemplate?.type === "email" && sendgridStatus?.connected && (
              <Alert>
                <Mail className="h-4 w-4" />
                <AlertDescription>
                  Email will be sent via SendGrid from: {sendgridStatus.fromEmail}
                </AlertDescription>
              </Alert>
            )}

            {selectedTemplate?.type === "email" && !sendgridStatus?.connected && (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  SendGrid is not connected. Please connect SendGrid to enable email sending.
                </AlertDescription>
              </Alert>
            )}

            <Separator />

            <div className="space-y-2">
              <Label>Recipient Type</Label>
              <Tabs value={recipientType} onValueChange={(v) => setRecipientType(v as "contact" | "organization")}>
                <TabsList className="grid w-full grid-cols-2" data-testid="tabs-recipient-type">
                  <TabsTrigger value="contact" className="gap-1" data-testid="tab-contact">
                    <User className="w-3 h-3" />
                    Contact
                  </TabsTrigger>
                  <TabsTrigger value="organization" className="gap-1" data-testid="tab-organization">
                    <Building2 className="w-3 h-3" />
                    Organization
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {recipientType === "contact" ? (
              <div className="space-y-2">
                <Label>Select Contact</Label>
                <Select value={selectedContactId} onValueChange={setSelectedContactId}>
                  <SelectTrigger data-testid="select-contact">
                    <SelectValue placeholder="Choose a contact..." />
                  </SelectTrigger>
                  <SelectContent>
                    {contacts?.map((contact) => {
                      const contactWithOrg = getContactWithOrg(contact);
                      return (
                        <SelectItem key={contact.id} value={contact.id}>
                          <div className="flex flex-col">
                            <span className="font-medium">{contact.firstName} {contact.lastName}</span>
                            <span className="text-xs text-muted-foreground">
                              {contactWithOrg.organizationName && `${contactWithOrg.organizationName} • `}
                              {contact.email}
                            </span>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                
                {selectedContact && (
                  <Card className="mt-2">
                    <CardContent className="p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{selectedContact.firstName} {selectedContact.lastName}</span>
                        {selectedOrganization && (
                          <Badge variant="secondary" className="text-xs">
                            {selectedOrganization.name}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        {selectedContact.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            {selectedContact.email}
                          </span>
                        )}
                        {selectedContact.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {selectedContact.phone}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Select Organization</Label>
                <Select value={selectedOrganizationId} onValueChange={setSelectedOrganizationId}>
                  <SelectTrigger data-testid="select-organization">
                    <SelectValue placeholder="Choose an organization..." />
                  </SelectTrigger>
                  <SelectContent>
                    {organizations?.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        <div className="flex flex-col">
                          <span className="font-medium">{org.name}</span>
                          {org.city && org.state && (
                            <span className="text-xs text-muted-foreground">
                              {org.city}, {org.state}
                            </span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                {selectedOrganization && (
                  <Card className="mt-2">
                    <CardContent className="p-3 space-y-1">
                      <span className="font-medium">{selectedOrganization.name}</span>
                      <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        {selectedOrganization.address && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {selectedOrganization.address}, {selectedOrganization.city}, {selectedOrganization.state}
                          </span>
                        )}
                        {selectedOrganization.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            {selectedOrganization.email}
                          </span>
                        )}
                        {selectedOrganization.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {selectedOrganization.phone}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* CC/BCC Recipients - Only for email templates */}
            {selectedTemplate?.type === "email" && (
              <div className="space-y-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCcBcc(!showCcBcc)}
                  className="gap-1 text-xs text-muted-foreground hover:text-foreground p-0 h-auto"
                  data-testid="button-toggle-cc-bcc"
                >
                  {showCcBcc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  {showCcBcc ? "Hide" : "Add"} CC/BCC Recipients
                </Button>
                
                {showCcBcc && (
                  <div className="space-y-3 pl-2 border-l-2 border-muted">
                    {/* CC Field */}
                    <div className="space-y-1">
                      <Label className="text-xs">CC (Carbon Copy)</Label>
                      <div className="flex gap-2">
                        <Input
                          type="email"
                          placeholder="Enter email address..."
                          value={newCcEmail}
                          onChange={(e) => setNewCcEmail(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCcEmail(); }}}
                          className="text-sm"
                          data-testid="input-cc-email"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={addCcEmail}
                          disabled={!newCcEmail.trim()}
                          data-testid="button-add-cc"
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                      {ccEmails.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {ccEmails.map((email) => (
                            <Badge key={email} variant="secondary" className="text-xs gap-1">
                              {email}
                              <button
                                type="button"
                                onClick={() => removeCcEmail(email)}
                                className="ml-1 hover:text-destructive"
                                data-testid={`button-remove-cc-${email}`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* BCC Field */}
                    <div className="space-y-1">
                      <Label className="text-xs">BCC (Blind Carbon Copy)</Label>
                      <div className="flex gap-2">
                        <Input
                          type="email"
                          placeholder="Enter email address..."
                          value={newBccEmail}
                          onChange={(e) => setNewBccEmail(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addBccEmail(); }}}
                          className="text-sm"
                          data-testid="input-bcc-email"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={addBccEmail}
                          disabled={!newBccEmail.trim()}
                          data-testid="button-add-bcc"
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                      {bccEmails.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {bccEmails.map((email) => (
                            <Badge key={email} variant="secondary" className="text-xs gap-1">
                              {email}
                              <button
                                type="button"
                                onClick={() => removeBccEmail(email)}
                                className="ml-1 hover:text-destructive"
                                data-testid={`button-remove-bcc-${email}`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {relevantCampaigns.length > 0 && (
              <div className="space-y-2">
                <Label>Link to Campaign (Optional)</Label>
                <Select value={selectedCampaignId} onValueChange={setSelectedCampaignId}>
                  <SelectTrigger data-testid="select-campaign">
                    <SelectValue placeholder="Select a campaign..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No campaign</SelectItem>
                    {relevantCampaigns.map((campaign) => (
                      <SelectItem key={campaign.id} value={campaign.id}>
                        {campaign.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Data Context - Shows what data will populate template variables */}
            {(selectedContact || selectedOrganization || selectedCampaign) && (
              <Card className="border-primary/20 bg-primary/5">
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <Info className="w-4 h-4" />
                    Data for Template Variables
                  </div>
                  <p className="text-xs text-muted-foreground">
                    These values will automatically replace template variables like {`{{contactFirstName}}`}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {selectedContact && (
                      <>
                        <div className="flex items-center gap-1">
                          <User className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Contact:</span>
                        </div>
                        <span className="font-medium truncate">{selectedContact.firstName} {selectedContact.lastName}</span>
                        
                        <div className="flex items-center gap-1">
                          <Mail className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Email:</span>
                        </div>
                        <span className="font-medium truncate">{selectedContact.email}</span>
                        
                        {selectedContact.phone && (
                          <>
                            <div className="flex items-center gap-1">
                              <Phone className="w-3 h-3 text-muted-foreground" />
                              <span className="text-muted-foreground">Phone:</span>
                            </div>
                            <span className="font-medium">{selectedContact.phone}</span>
                          </>
                        )}
                      </>
                    )}
                    
                    {selectedOrganization && (
                      <>
                        <div className="flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Organization:</span>
                        </div>
                        <span className="font-medium truncate">{selectedOrganization.name}</span>
                        
                        {selectedOrganization.city && selectedOrganization.state && (
                          <>
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-muted-foreground" />
                              <span className="text-muted-foreground">Location:</span>
                            </div>
                            <span className="font-medium">{selectedOrganization.city}, {selectedOrganization.state}</span>
                          </>
                        )}
                      </>
                    )}
                    
                    {selectedCampaign && (
                      <>
                        <div className="flex items-center gap-1">
                          <Target className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Campaign:</span>
                        </div>
                        <span className="font-medium truncate">{selectedCampaign.name}</span>
                        
                        {selectedCampaign.goalAmount && (
                          <>
                            <div className="flex items-center gap-1">
                              <DollarSign className="w-3 h-3 text-muted-foreground" />
                              <span className="text-muted-foreground">Goal:</span>
                            </div>
                            <span className="font-medium">${parseFloat(selectedCampaign.goalAmount).toLocaleString()}</span>
                          </>
                        )}
                        
                        {selectedCampaign.expectedDeliveryDate && (
                          <>
                            <div className="flex items-center gap-1">
                              <Truck className="w-3 h-3 text-muted-foreground" />
                              <span className="text-muted-foreground">Delivery:</span>
                            </div>
                            <span className="font-medium">{new Date(selectedCampaign.expectedDeliveryDate).toLocaleDateString()}</span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label>Message {mode === "edit" ? "Editor" : "Preview"}</Label>
              <div className="flex items-center gap-2">
                {selectedTemplate && (
                  <Badge className={`${typeColors[selectedTemplate.type]} text-white`}>
                    <TypeIcon className="w-3 h-3 mr-1" />
                    {selectedTemplate.type.toUpperCase()}
                  </Badge>
                )}
                <Button
                  size="sm"
                  variant={mode === "preview" ? "outline" : "secondary"}
                  onClick={() => setMode(mode === "preview" ? "edit" : "preview")}
                  className="gap-1"
                  data-testid="button-toggle-edit"
                >
                  {mode === "preview" ? (
                    <>
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3" />
                      Preview
                    </>
                  )}
                </Button>
                {mode === "edit" && selectedTemplate && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => saveTemplateMutation.mutate()}
                    disabled={saveTemplateMutation.isPending}
                    className="gap-1"
                    data-testid="button-save-template"
                  >
                    <Save className="w-3 h-3" />
                    {saveTemplateMutation.isPending ? "Saving..." : "Save Template"}
                  </Button>
                )}
              </div>
            </div>

            {selectedTemplate ? (
              <div className="space-y-3">
                {mode === "edit" && (
                  <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-md">
                    <span className="text-xs text-muted-foreground">Quick Insert:</span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs gap-1"
                      onClick={() => {
                        const intakeLink = `${window.location.origin}/intake`;
                        if (selectedTemplate.type === "email") {
                          setEditedContent(prev => prev + `<p><a href="${intakeLink}">${intakeLink}</a></p>`);
                        } else {
                          setEditedContent(prev => prev + ` ${intakeLink}`);
                        }
                      }}
                      data-testid="button-insert-intake-link"
                    >
                      <FileText className="w-3 h-3" />
                      Intake Form Link
                    </Button>
                  </div>
                )}
                {mode === "edit" ? (
                  <>
                    {selectedTemplate.type === "email" && (
                      <div className="space-y-1">
                        <Label className="text-xs">Subject</Label>
                        <Input
                          value={editedSubject}
                          onChange={(e) => setEditedSubject(e.target.value)}
                          data-testid="input-subject"
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <Label className="text-xs">Content</Label>
                      {selectedTemplate.type === "email" ? (
                        <RichTextEditor
                          content={editedContent}
                          onChange={setEditedContent}
                          placeholder="Compose your email..."
                        />
                      ) : (
                        <Textarea
                          value={editedContent}
                          onChange={(e) => setEditedContent(e.target.value)}
                          className="min-h-[200px] text-sm"
                          placeholder={selectedTemplate.type === "sms" ? "Type your SMS message..." : "Type your message..."}
                          data-testid="textarea-content"
                        />
                      )}
                      {selectedTemplate.type === "sms" && (
                        <p className="text-xs text-muted-foreground">
                          {editedContent.length}/160 characters (standard SMS length)
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <Card>
                    <CardContent className="p-4 space-y-3">
                      {selectedTemplate.type === "email" && (
                        <>
                          <div>
                            <p className="text-xs text-muted-foreground">Subject:</p>
                            <p className="font-medium">{editedSubject || mergedContent.subject}</p>
                          </div>
                          <Separator />
                        </>
                      )}
                      {selectedTemplate.type === "email" ? (
                        <div 
                          className="prose prose-sm dark:prose-invert max-w-none"
                          dangerouslySetInnerHTML={{ __html: editedContent || mergedContent.content }}
                        />
                      ) : (
                        <div className="whitespace-pre-wrap text-sm leading-relaxed">
                          {editedContent || mergedContent.content}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  <Mail className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>Select a template to see the preview</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Attachments Section */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Attachments</Label>
            <label className="cursor-pointer">
              <input
                type="file"
                className="hidden"
                onChange={handleFileSelect}
                disabled={isUploading}
                data-testid="input-attachment"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                asChild
              >
                <span className="gap-1">
                  {isUploading ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Paperclip className="w-3 h-3" />
                      Attach File
                    </>
                  )}
                </span>
              </Button>
            </label>
            <span className="text-xs text-muted-foreground">
              PDF, images, audio files (max 10MB)
            </span>
          </div>
          
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att, index) => {
                const FileIcon = getFileIcon(att.contentType);
                return (
                  <div
                    key={`${att.path}-${index}`}
                    className="flex items-center gap-2 bg-muted/50 border rounded-md px-2 py-1"
                    data-testid={`attachment-item-${index}`}
                  >
                    <FileIcon className="w-4 h-4 text-muted-foreground" />
                    <div className="flex flex-col">
                      <span className="text-xs font-medium truncate max-w-[150px]">{att.name}</span>
                      <span className="text-[10px] text-muted-foreground">{formatFileSize(att.size)}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-5 w-5 p-0"
                      onClick={() => removeAttachment(index)}
                      data-testid={`button-remove-attachment-${index}`}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <Separator />

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <p className="text-xs text-muted-foreground">
            {selectedTemplate?.type === "sms" 
              ? "SMS will be sent via Twilio and logged to the communication repository."
              : "This will be logged to the communication repository with your initials and timestamp."
            }
            {attachments.length > 0 && ` ${attachments.length} file(s) will be attached.`}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-compose">
              Cancel
            </Button>
            {selectedTemplate?.type === "email" && selectedContact?.email && (
              <Button
                variant="outline"
                onClick={openGmailCompose}
                className="gap-2"
                data-testid="button-open-gmail"
              >
                <ExternalLink className="w-4 h-4" />
                Open in Gmail
              </Button>
            )}
            <Input
              placeholder="Initials"
              value={senderInitials}
              onChange={(e) => setSenderInitials(e.target.value.toUpperCase().slice(0, 4))}
              className="w-20 text-center"
              data-testid="input-initials"
            />
            <Button
              onClick={() => sendMutation.mutate()}
              disabled={!canSend() || sendMutation.isPending}
              className="gap-2"
              data-testid="button-send-communication"
            >
              <Send className="w-4 h-4" />
              {sendMutation.isPending 
                ? "Sending..." 
                : selectedTemplate?.type === "sms" 
                  ? "Send SMS" 
                  : selectedTemplate?.type === "email" && sendgridStatus?.connected
                    ? "Send Email"
                    : "Send & Log"
              }
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
