import { useState, useMemo, useEffect } from "react";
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
import { Mail, MessageSquare, FileText, Send, Eye, Edit3, User, Building2 } from "lucide-react";
import { mergeTemplate } from "@/lib/communicationTemplates";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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

  useEffect(() => {
    if (open) {
      setSelectedCampaignId(preselectedCampaignId || "");
      
      if (preselectedContactId) {
        setSelectedContactId(preselectedContactId);
        setRecipientType("contact");
      } else if (preselectedCampaignId && campaigns) {
        const campaign = campaigns.find(c => c.id === preselectedCampaignId);
        if (campaign?.contactId) {
          setSelectedContactId(campaign.contactId);
          setRecipientType("contact");
        }
      } else if (preselectedOrganizationId) {
        setSelectedOrganizationId(preselectedOrganizationId);
        setRecipientType("organization");
      } else {
        setSelectedContactId("");
        setSelectedOrganizationId("");
      }
    } else {
      resetForm();
    }
  }, [open, preselectedContactId, preselectedOrganizationId, preselectedCampaignId, campaigns]);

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
    const data: Record<string, string | undefined> = {
      senderInitials: senderInitials || "PR",
    };

    if (selectedContact) {
      data.contactFirstName = selectedContact.firstName;
      data.contactLastName = selectedContact.lastName;
      data.contactEmail = selectedContact.email;
      data.contactPhone = selectedContact.phone || "";
    }

    if (selectedOrganization) {
      data.organizationName = selectedOrganization.name;
      data.organizationAddress = selectedOrganization.address || "";
      data.organizationCity = selectedOrganization.city || "";
      data.organizationState = selectedOrganization.state || "";
    }

    if (selectedCampaign) {
      data.campaignName = selectedCampaign.name;
      data.goalAmount = selectedCampaign.goalAmount ? `$${parseFloat(selectedCampaign.goalAmount).toLocaleString()}` : "";
      data.orderTotal = selectedCampaign.orderTotal ? `$${parseFloat(selectedCampaign.orderTotal).toLocaleString()}` : "$0";
      data.endDate = selectedCampaign.endDate ? new Date(selectedCampaign.endDate).toLocaleDateString() : "";
      data.deliveryDate = selectedCampaign.expectedDeliveryDate ? new Date(selectedCampaign.expectedDeliveryDate).toLocaleDateString() : "";
    }

    return data;
  }, [selectedContact, selectedOrganization, selectedCampaign, senderInitials]);

  const mergedContent = useMemo(() => {
    if (!selectedTemplate) return { subject: "", content: "" };
    // Convert database template to the format expected by mergeTemplate
    const templateForMerge = {
      id: selectedTemplate.id,
      name: selectedTemplate.name,
      type: selectedTemplate.type as "email" | "letter" | "sms",
      subject: selectedTemplate.subject || "",
      content: selectedTemplate.content,
      description: selectedTemplate.category,
    };
    return mergeTemplate(templateForMerge, mergeData);
  }, [selectedTemplate, mergeData]);

  useEffect(() => {
    if (selectedTemplate && mode === "preview") {
      setEditedSubject(mergedContent.subject);
      setEditedContent(mergedContent.content);
    }
  }, [mergedContent, selectedTemplate, mode]);

  const sendMutation = useMutation({
    mutationFn: async () => {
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
      };
      
      const response = await apiRequest("POST", "/api/communications", payload);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Communication Sent",
        description: `${selectedTemplate?.type?.toUpperCase() || "Message"} logged successfully with initials "${senderInitials}" at ${new Date().toLocaleString()}`,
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
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send communication. Please try again.",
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
  };

  const canSend = () => {
    return (
      selectedTemplate &&
      senderInitials.trim().length >= 2 &&
      (selectedContact || selectedOrganization) &&
      editedContent.trim().length > 0
    );
  };

  const TypeIcon = selectedTemplate ? typeIcons[selectedTemplate.type] : Mail;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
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
              {selectedTemplate && (
                <p className="text-xs text-muted-foreground">{selectedTemplate.category.replace(/_/g, ' ')}</p>
              )}
            </div>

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
                    {contacts?.map((contact) => (
                      <SelectItem key={contact.id} value={contact.id}>
                        {contact.firstName} {contact.lastName} ({contact.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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

            <div className="space-y-2">
              <Label htmlFor="initials">Your Initials</Label>
              <Input
                id="initials"
                placeholder="e.g., JD"
                value={senderInitials}
                onChange={(e) => setSenderInitials(e.target.value.toUpperCase().slice(0, 4))}
                className="w-24"
                data-testid="input-initials"
              />
              <p className="text-xs text-muted-foreground">
                Your initials will be recorded with this communication.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Message Preview</Label>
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
              </div>
            </div>

            {selectedTemplate ? (
              <Card>
                <CardContent className="p-4 space-y-3">
                  {mode === "edit" ? (
                    <>
                      <div className="space-y-1">
                        <Label className="text-xs">Subject</Label>
                        <Input
                          value={editedSubject}
                          onChange={(e) => setEditedSubject(e.target.value)}
                          data-testid="input-subject"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Content</Label>
                        <Textarea
                          value={editedContent}
                          onChange={(e) => setEditedContent(e.target.value)}
                          className="min-h-[300px] font-mono text-sm"
                          data-testid="textarea-content"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <p className="text-xs text-muted-foreground">Subject:</p>
                        <p className="font-medium">{editedSubject || mergedContent.subject}</p>
                      </div>
                      <Separator />
                      <div className="whitespace-pre-wrap text-sm leading-relaxed">
                        {editedContent || mergedContent.content}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  <Mail className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>Select a template to see the preview</p>
                </CardContent>
              </Card>
            )}

            {(selectedContact || selectedOrganization) && (
              <div className="text-xs text-muted-foreground space-y-1">
                <p className="font-medium">Recipient Details:</p>
                {selectedContact && (
                  <p>Contact: {selectedContact.firstName} {selectedContact.lastName} ({selectedContact.email})</p>
                )}
                {selectedOrganization && (
                  <p>Organization: {selectedOrganization.name}</p>
                )}
                {selectedCampaign && (
                  <p>Campaign: {selectedCampaign.name}</p>
                )}
              </div>
            )}
          </div>
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            This will be logged to the communication repository with your initials and timestamp.
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-compose">
              Cancel
            </Button>
            <Button
              onClick={() => sendMutation.mutate()}
              disabled={!canSend() || sendMutation.isPending}
              className="gap-2"
              data-testid="button-send-communication"
            >
              <Send className="w-4 h-4" />
              {sendMutation.isPending ? "Sending..." : "Send & Log"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
