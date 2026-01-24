import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Building2, User, Target, Package, Truck, MessageSquare,
  Mail, Phone, Calendar, DollarSign, Edit, Trash2, Plus,
  CheckCircle2, Clock, AlertCircle, X, MapPin, ExternalLink, History,
  MoreVertical, Ban, Archive, RotateCcw, Copy, Link, FileDown, FileText,
  Image, Music, Video, Paperclip, Download, Upload, File, Loader2, Send, Check
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { SmsConversation } from "./SmsConversation";
import { EmailConversation } from "./EmailConversation";
import { useUpload } from "@/hooks/use-upload";

interface EntityDetailDrawerProps {
  entityType: "lead" | "campaign" | "organization";
  entityId: string | null;
  open: boolean;
  onClose: () => void;
  onEdit?: (entityType: string, entityId: string) => void;
  onAddContact?: (organizationId: string) => void;
  onOpenComposer?: (contactId?: string | null, campaignId?: string | null, organizationId?: string | null) => void;
  initialTab?: string;
}

const leadStatusColors: Record<string, string> = {
  new: "bg-blue-500",
  contacted: "bg-amber-500",
  qualified: "bg-purple-500",
  converted: "bg-green-500",
  lost: "bg-gray-500",
};

const campaignStatusColors: Record<string, string> = {
  pending: "bg-gray-400",
  active: "bg-blue-500",
  collecting: "bg-indigo-500",
  submitted: "bg-amber-500",
  production: "bg-orange-500",
  scheduled: "bg-purple-500",
  delivered: "bg-teal-500",
  completed: "bg-green-500",
};

interface Attachment {
  name: string;
  path: string;
  size: number;
  contentType: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function getFileIcon(contentType: string) {
  if (contentType.startsWith('image/')) return Image;
  if (contentType.startsWith('audio/')) return Music;
  if (contentType.startsWith('video/')) return Video;
  return FileText;
}

function parseAttachments(attachmentsData: string | null | undefined): Attachment[] {
  if (!attachmentsData) return [];
  try {
    const parsed = JSON.parse(attachmentsData);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function EntityDetailDrawer({ 
  entityType, 
  entityId, 
  open, 
  onClose,
  onEdit,
  onAddContact,
  onOpenComposer,
  initialTab
}: EntityDetailDrawerProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedCommunication, setSelectedCommunication] = useState<any>(null);
  
  // Artifact upload state
  const [showArtifactUpload, setShowArtifactUpload] = useState(false);
  const [artifactName, setArtifactName] = useState("");
  const [artifactDescription, setArtifactDescription] = useState("");
  const [artifactFiles, setArtifactFiles] = useState<Attachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Contact email inline edit state
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [editEmailValue, setEditEmailValue] = useState("");
  const [editCcValue, setEditCcValue] = useState("");
  const [editBccValue, setEditBccValue] = useState("");

  // Contact phone inline edit state
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [editPhoneValue, setEditPhoneValue] = useState("");
  
  const { uploadFile, isUploading } = useUpload({
    onSuccess: (response) => {
      if (response.objectPath && response.metadata) {
        const newAttachment: Attachment = {
          name: response.metadata.name,
          path: response.objectPath,
          size: response.metadata.size,
          contentType: response.metadata.contentType,
        };
        setArtifactFiles(prev => [...prev, newAttachment]);
        toast({
          title: "File Uploaded",
          description: `${response.metadata.name} ready to attach`,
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
  
  const handleArtifactFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadFile(file);
      e.target.value = '';
    }
  };
  
  const removeArtifactFile = (index: number) => {
    setArtifactFiles(prev => prev.filter((_, i) => i !== index));
  };
  
  const resetArtifactForm = () => {
    setShowArtifactUpload(false);
    setArtifactName("");
    setArtifactDescription("");
    setArtifactFiles([]);
  };

  // Reset to appropriate tab when entity changes or drawer opens
  useEffect(() => {
    if (open && entityId) {
      // Use initialTab if provided, otherwise default to "overview"
      const defaultTab = initialTab || "overview";
      // Ensure the tab is valid for the entity type
      const validLeadTabs = ["overview", "sms", "activity", "campaigns"];
      const validCampaignTabs = ["overview", "orders", "delivery", "sms", "activity", "history"];
      
      if (entityType === "lead" && validLeadTabs.includes(defaultTab)) {
        setActiveTab(defaultTab);
      } else if (entityType === "campaign" && validCampaignTabs.includes(defaultTab)) {
        setActiveTab(defaultTab);
      } else {
        setActiveTab("overview");
      }
    }
  }, [open, entityId, entityType, initialTab]);

  const { data: contact, isLoading: contactLoading } = useQuery({
    queryKey: ["/api/contacts", entityId],
    queryFn: () => fetch(`/api/contacts/${entityId}`).then(r => r.json()),
    enabled: entityType === "lead" && !!entityId,
  });

  const { data: campaign, isLoading: campaignLoading } = useQuery({
    queryKey: ["/api/campaigns", entityId],
    queryFn: () => fetch(`/api/campaigns/${entityId}`).then(r => r.json()),
    enabled: entityType === "campaign" && !!entityId,
  });

  const organizationId = entityType === "lead" 
    ? contact?.organizationId 
    : entityType === "campaign" 
      ? campaign?.organizationId 
      : entityId;
  const { data: organization, isLoading: orgLoading } = useQuery({
    queryKey: ["/api/organizations", organizationId],
    queryFn: () => fetch(`/api/organizations/${organizationId}`).then(r => r.json()),
    enabled: (entityType === "organization" && !!entityId) || 
             (entityType === "lead" && !!contact?.organizationId) ||
             (entityType === "campaign" && !!campaign?.organizationId),
  });

  const { data: communications = [] } = useQuery({
    queryKey: ["/api/communications/contact", entityType === "lead" ? entityId : null],
    queryFn: () => fetch(`/api/communications/contact/${entityId}`).then(r => r.json()),
    enabled: entityType === "lead" && !!entityId,
  });

  const { data: campaignOrders = [] } = useQuery({
    queryKey: ["/api/orders/campaign", entityType === "campaign" ? entityId : null],
    queryFn: () => fetch(`/api/orders/campaign/${entityId}`).then(r => r.json()),
    enabled: entityType === "campaign" && !!entityId,
  });

  const { data: campaignCommunications = [] } = useQuery({
    queryKey: ["/api/communications/campaign", entityType === "campaign" ? entityId : null],
    queryFn: () => fetch(`/api/communications/campaign/${entityId}`).then(r => r.json()),
    enabled: entityType === "campaign" && !!entityId,
  });

  const { data: previousCampaigns = [] } = useQuery({
    queryKey: ["/api/campaigns/organization", campaign?.organizationId, entityId],
    queryFn: () => fetch(`/api/campaigns/organization/${campaign?.organizationId}`).then(r => r.json()),
    enabled: entityType === "campaign" && !!campaign?.organizationId,
    select: (campaigns: any[]) => campaigns.filter((c: any) => c.id !== entityId),
  });

  // Fetch the order link for this campaign
  const { data: orderLinkData } = useQuery<{ shortCode: string; orderLink: string; campaignName: string }>({
    queryKey: ["/api/campaigns", entityId, "order-link"],
    queryFn: () => fetch(`/api/campaigns/${entityId}/order-link`).then(r => r.json()),
    enabled: entityType === "campaign" && !!entityId,
  });

  // Fetch all contacts for the organization (to show primary and alternate POCs)
  const { data: organizationContacts = [] } = useQuery({
    queryKey: ["/api/contacts/organization", organizationId],
    queryFn: () => fetch(`/api/contacts/organization/${organizationId}`).then(r => r.json()),
    enabled: !!organizationId,
  });

  // Separate primary and alternate contacts
  const primaryContacts = organizationContacts.filter((c: any) => c.isPrimary && c.isActive);
  const alternateContacts = organizationContacts.filter((c: any) => !c.isPrimary && c.isActive);

  // Order action mutations
  const cancelOrderMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const response = await apiRequest("PUT", `/api/orders/${orderId}/cancel`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders/campaign", entityId] });
      toast({ title: "Order cancelled successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to cancel order", description: error.message, variant: "destructive" });
    },
  });

  const archiveOrderMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const response = await apiRequest("PUT", `/api/orders/${orderId}/archive`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders/campaign", entityId] });
      toast({ title: "Order archived successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to archive order", description: error.message, variant: "destructive" });
    },
  });

  const restoreOrderMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const response = await apiRequest("PUT", `/api/orders/${orderId}/restore`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders/campaign", entityId] });
      toast({ title: "Order restored successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to restore order", description: error.message, variant: "destructive" });
    },
  });

  const deleteOrderMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const response = await apiRequest("DELETE", `/api/orders/${orderId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders/campaign", entityId] });
      toast({ title: "Order deleted successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to delete order", description: error.message, variant: "destructive" });
    },
  });

  const saveArtifactMutation = useMutation({
    mutationFn: async (data: { contactId?: string; campaignId?: string; organizationId?: string; name: string; description: string; attachments: Attachment[] }) => {
      const response = await apiRequest("POST", "/api/artifacts", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communications/contact", entityId] });
      queryClient.invalidateQueries({ queryKey: ["/api/communications/campaign", entityId] });
      toast({ title: "Artifact saved", description: "Files have been added to the activity log" });
      resetArtifactForm();
    },
    onError: (error: any) => {
      toast({ title: "Failed to save artifact", description: error.message, variant: "destructive" });
    },
  });

  const handleSaveArtifact = () => {
    if (artifactFiles.length === 0) {
      toast({ title: "No files attached", description: "Please upload at least one file", variant: "destructive" });
      return;
    }
    
    saveArtifactMutation.mutate({
      contactId: entityType === "lead" ? entityId || undefined : undefined,
      campaignId: entityType === "campaign" ? entityId || undefined : undefined,
      organizationId: entityType === "organization" ? entityId || undefined : undefined,
      name: artifactName || `File Upload (${artifactFiles.length} file${artifactFiles.length > 1 ? 's' : ''})`,
      description: artifactDescription,
      attachments: artifactFiles,
    });
  };

  const updateContactEmailMutation = useMutation({
    mutationFn: async ({ contactId, email }: { contactId: string; email: string }) => {
      const response = await apiRequest("PUT", `/api/contacts/${contactId}`, { email });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts", entityId] });
      toast({ title: "Email updated", description: "Contact email has been updated" });
      setIsEditingEmail(false);
    },
    onError: (error: any) => {
      toast({ title: "Failed to update email", description: error.message, variant: "destructive" });
    },
  });

  const handleSaveContactEmail = () => {
    if (!entityId || !editEmailValue.trim()) return;
    updateContactEmailMutation.mutate({ contactId: entityId, email: editEmailValue.trim() });
  };

  const handleStartEditEmail = (currentEmail: string) => {
    setEditEmailValue(currentEmail || "");
    setIsEditingEmail(true);
  };

  const handleCancelEditEmail = () => {
    setIsEditingEmail(false);
    setEditEmailValue("");
    setEditCcValue("");
    setEditBccValue("");
  };

  // Phone editing mutation and handlers
  const updateContactPhoneMutation = useMutation({
    mutationFn: async ({ contactId, phone }: { contactId: string; phone: string }) => {
      const response = await apiRequest("PUT", `/api/contacts/${contactId}`, { phone });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts", entityId] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
      toast({ title: "Phone updated", description: "Contact phone has been updated" });
      setIsEditingPhone(false);
    },
    onError: (error: any) => {
      toast({ title: "Failed to update phone", description: error.message, variant: "destructive" });
    },
  });

  const handleSaveContactPhone = () => {
    if (!entityId || !editPhoneValue.trim()) return;
    updateContactPhoneMutation.mutate({ contactId: entityId, phone: editPhoneValue.trim() });
  };

  const handleStartEditPhone = (currentPhone: string) => {
    setEditPhoneValue(currentPhone || "");
    setIsEditingPhone(true);
  };

  const handleCancelEditPhone = () => {
    setIsEditingPhone(false);
    setEditPhoneValue("");
  };

  const isLoading = contactLoading || campaignLoading || orgLoading;

  const formatDate = (date: string | null) => {
    if (!date) return "Not set";
    return new Date(date).toLocaleDateString();
  };

  const formatDateTime = (date: string | null) => {
    if (!date) return "Not set";
    const d = new Date(date);
    return d.toLocaleDateString() + " at " + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };

  const formatCurrency = (amount: string | null) => {
    if (!amount) return "$0.00";
    return `$${parseFloat(amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
  };

  const getGoogleMapsUrl = (org: any) => {
    if (!org) return null;
    const addressParts = [org.address, org.city, org.state, org.zipCode].filter(Boolean);
    if (addressParts.length === 0) return null;
    const query = encodeURIComponent(addressParts.join(", "));
    return `https://www.google.com/maps/search/?api=1&query=${query}`;
  };

  const renderLeadDetail = () => {
    if (!contact) return null;
    
    return (
      <>
        <SheetHeader className="pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <SheetTitle className="text-xl">
                {contact.firstName} {contact.lastName}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 mt-1">
                <Building2 className="w-4 h-4" />
                {organization?.name || "Unknown Organization"}
              </SheetDescription>
            </div>
            <Badge 
              variant="secondary" 
              className={`text-white ${leadStatusColors[contact.leadStatus] || 'bg-gray-500'}`}
            >
              {contact.leadStatus || "new"}
            </Badge>
          </div>
        </SheetHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 overflow-x-hidden">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="sms" data-testid="tab-sms">SMS</TabsTrigger>
            <TabsTrigger value="email" data-testid="tab-email">Email</TabsTrigger>
            <TabsTrigger value="communications">Activity</TabsTrigger>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1 mt-4">
            <TabsContent value="overview" className="space-y-4 mt-0">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Contact Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <a 
                      href={`mailto:${contact.email}`} 
                      className="text-primary hover:underline"
                      data-testid="link-contact-email"
                    >
                      {contact.email}
                    </a>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="w-4 h-4 text-muted-foreground" />
                    {isEditingPhone ? (
                      <div className="flex items-center gap-2 flex-1">
                        <Input
                          value={editPhoneValue}
                          onChange={(e) => setEditPhoneValue(e.target.value)}
                          placeholder="Phone number"
                          className="h-7 text-xs w-36"
                          data-testid="input-edit-contact-phone"
                          onKeyDown={(e) => {
                            if (e.key === "Escape") handleCancelEditPhone();
                            if (e.key === "Enter") handleSaveContactPhone();
                          }}
                          autoFocus
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2"
                          onClick={handleCancelEditPhone}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          className="h-7 px-2"
                          onClick={handleSaveContactPhone}
                          disabled={updateContactPhoneMutation.isPending}
                        >
                          {updateContactPhoneMutation.isPending ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                        </Button>
                      </div>
                    ) : (
                      <>
                        {contact.phone ? (
                          <a
                            href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
                            className="text-primary hover:underline"
                            data-testid="link-contact-phone"
                          >
                            {contact.phone}
                          </a>
                        ) : (
                          <span className="text-muted-foreground">No phone set</span>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 ml-auto"
                          onClick={() => handleStartEditPhone(contact.phone || "")}
                          data-testid="button-edit-contact-phone"
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                      </>
                    )}
                  </div>
                  {contact.role && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Role:</span> {contact.role}
                    </div>
                  )}
                  {contact.leadSource && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Source:</span> {contact.leadSource}
                    </div>
                  )}
                </CardContent>
              </Card>

              {organization && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Building2 className="w-4 h-4" />
                      Organization
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="font-medium">{organization.name}</div>
                    {organization.type && (
                      <Badge variant="outline">{organization.type}</Badge>
                    )}
                    {organization.address && (
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                        <div>
                          <div className="text-muted-foreground">
                            {organization.address}
                          </div>
                          <div className="text-muted-foreground">
                            {organization.city}, {organization.state} {organization.zipCode}
                          </div>
                          {getGoogleMapsUrl(organization) && (
                            <a
                              href={getGoogleMapsUrl(organization)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline mt-1"
                              data-testid="link-google-maps"
                            >
                              <ExternalLink className="w-3 h-3" />
                              View on Google Maps
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Alternate POC Section */}
              {alternateContacts.length > 0 && (
                <Card data-testid="alternate-contacts-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <User className="w-4 h-4" />
                      Alternate Contacts
                      <Badge variant="outline" className="text-xs">{alternateContacts.length}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {alternateContacts.map((altContact: any) => (
                      <div 
                        key={altContact.id} 
                        className="p-3 border rounded-lg space-y-2"
                        data-testid={`alternate-contact-${altContact.id}`}
                      >
                        <div className="font-medium text-sm">
                          {altContact.firstName} {altContact.lastName}
                          {altContact.role && (
                            <span className="text-muted-foreground font-normal ml-2">
                              ({altContact.role})
                            </span>
                          )}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <Mail className="w-3 h-3 text-muted-foreground" />
                            <a 
                              href={`mailto:${altContact.email}`} 
                              className="text-primary hover:underline"
                            >
                              {altContact.email}
                            </a>
                          </div>
                          {altContact.phone && (
                            <div className="flex items-center gap-2 text-xs">
                              <Phone className="w-3 h-3 text-muted-foreground" />
                              <a 
                                href={`tel:${altContact.phone.replace(/[^\d+]/g, '')}`} 
                                className="text-primary hover:underline"
                              >
                                {altContact.phone}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {contact.notes && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Notes</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{contact.notes}</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="sms" className="mt-0" data-testid="tabcontent-sms">
              <SmsConversation
                contactId={contact.id}
                organizationId={contact.organizationId}
                contactPhone={contact.phone}
                contactName={`${contact.firstName} ${contact.lastName}`}
                compact
              />
            </TabsContent>

            <TabsContent value="email" className="mt-0 space-y-3 overflow-x-hidden" data-testid="tabcontent-email">
              {/* Inline Contact Email Edit */}
              <div className="p-2 bg-muted/50 rounded-md">
                {isEditingEmail ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Label className="w-8 text-xs text-muted-foreground shrink-0">To:</Label>
                      <Input
                        value={editEmailValue}
                        onChange={(e) => setEditEmailValue(e.target.value)}
                        placeholder="Email"
                        className="h-7 text-xs max-w-[200px]"
                        data-testid="input-edit-contact-email"
                        onKeyDown={(e) => {
                          if (e.key === "Escape") handleCancelEditEmail();
                        }}
                        autoFocus
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Label className="w-8 text-xs text-muted-foreground shrink-0">CC:</Label>
                      <Input
                        value={editCcValue}
                        onChange={(e) => setEditCcValue(e.target.value)}
                        placeholder="Comma separated"
                        className="h-7 text-xs max-w-[200px]"
                        data-testid="input-edit-cc-email"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Label className="w-8 text-xs text-muted-foreground shrink-0">BCC:</Label>
                      <Input
                        value={editBccValue}
                        onChange={(e) => setEditBccValue(e.target.value)}
                        placeholder="Comma separated"
                        className="h-7 text-xs max-w-[200px]"
                        data-testid="input-edit-bcc-email"
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={handleCancelEditEmail}
                        data-testid="button-cancel-contact-email"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveContactEmail}
                        disabled={updateContactEmailMutation.isPending}
                        data-testid="button-save-contact-email"
                      >
                        {updateContactEmailMutation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-1" />
                        ) : null}
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <span className="text-sm flex-1 truncate">{contact.email || "No email set"}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleStartEditEmail(contact.email)}
                      data-testid="button-edit-contact-email"
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>
              <EmailConversation
                contactId={contact.id}
                organizationId={contact.organizationId}
                contactEmail={contact.email}
                contactName={`${contact.firstName} ${contact.lastName}`}
                compact
              />
            </TabsContent>

            <TabsContent value="communications" className="space-y-0 mt-0">
              {/* Artifact Upload Section */}
              <div className="pb-3 mb-3 border-b">
                {!showArtifactUpload ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowArtifactUpload(true)}
                    className="w-full gap-2"
                    data-testid="button-upload-artifact"
                  >
                    <Upload className="w-4 h-4" />
                    Upload Artifact
                  </Button>
                ) : (
                  <Card className="p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">Upload Artifact</h4>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={resetArtifactForm}
                        data-testid="button-cancel-artifact"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="artifact-name" className="text-xs">Name (optional)</Label>
                        <Input
                          id="artifact-name"
                          placeholder="e.g., Signed Contract, Product Photo"
                          value={artifactName}
                          onChange={(e) => setArtifactName(e.target.value)}
                          data-testid="input-artifact-name"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="artifact-description" className="text-xs">Description (optional)</Label>
                        <Textarea
                          id="artifact-description"
                          placeholder="Add notes about this file..."
                          value={artifactDescription}
                          onChange={(e) => setArtifactDescription(e.target.value)}
                          className="min-h-[60px]"
                          data-testid="textarea-artifact-description"
                        />
                      </div>
                      
                      <div>
                        <Label className="text-xs">Attachments</Label>
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={handleArtifactFileSelect}
                          className="hidden"
                          accept="image/*,application/pdf,audio/*,video/*,.doc,.docx,.xls,.xlsx,.txt"
                          data-testid="input-artifact-file"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading}
                          className="w-full gap-2 mt-1"
                          data-testid="button-select-file"
                        >
                          {isUploading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Uploading...
                            </>
                          ) : (
                            <>
                              <Paperclip className="w-4 h-4" />
                              Select File
                            </>
                          )}
                        </Button>
                        
                        {artifactFiles.length > 0 && (
                          <div className="mt-2 space-y-2">
                            {artifactFiles.map((file, index) => {
                              const FileIcon = getFileIcon(file.contentType);
                              return (
                                <div
                                  key={`${file.path}-${index}`}
                                  className="flex items-center gap-2 p-2 bg-muted/50 rounded-md"
                                  data-testid={`artifact-file-${index}`}
                                >
                                  <FileIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm truncate">{file.name}</div>
                                    <div className="text-xs text-muted-foreground">{formatFileSize(file.size)}</div>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={() => removeArtifactFile(index)}
                                    data-testid={`button-remove-artifact-file-${index}`}
                                  >
                                    <X className="w-3 h-3" />
                                  </Button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={resetArtifactForm}
                        className="flex-1"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveArtifact}
                        disabled={artifactFiles.length === 0 || saveArtifactMutation.isPending}
                        className="flex-1"
                        data-testid="button-save-artifact"
                      >
                        {saveArtifactMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          "Save Artifact"
                        )}
                      </Button>
                    </div>
                  </Card>
                )}
              </div>

              {/* Communications List */}
              {communications.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No activity history
                </div>
              ) : (
                [...communications]
                  .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .map((comm: any, index: number, arr: any[]) => {
                    // Get appropriate icon based on type
                    const getTypeIcon = (type: string) => {
                      switch (type) {
                        case 'email': return Mail;
                        case 'sms': return MessageSquare;
                        case 'artifact': return FileText;
                        default: return MessageSquare;
                      }
                    };
                    const TypeIcon = getTypeIcon(comm.type);
                    
                    return (
                    <div key={comm.id}>
                      <div 
                        className="py-3 hover-elevate cursor-pointer rounded-md"
                        onClick={() => setSelectedCommunication(comm)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedCommunication(comm); }}}
                        role="button"
                        tabIndex={0}
                        data-testid={`communication-entry-${comm.id}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="text-xs font-medium text-muted-foreground">
                              {formatDateTime(comm.createdAt)}
                            </div>
                            {comm.direction && (
                              <Badge variant="secondary" className="text-xs">
                                {comm.direction === 'inbound' ? 'In' : comm.direction === 'outbound' ? 'Out' : ''}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {comm.deliveryStatus && comm.deliveryStatus !== 'sent' && (
                              <Badge 
                                variant="outline" 
                                className={`text-xs ${
                                  comm.deliveryStatus === 'delivered' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' :
                                  comm.deliveryStatus === 'failed' || comm.deliveryStatus === 'bounced' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' :
                                  ''
                                }`}
                              >
                                {comm.deliveryStatus}
                              </Badge>
                            )}
                            <Badge 
                              variant="outline" 
                              className={`text-xs ${
                                comm.type === 'artifact' ? 'bg-purple-100 dark:bg-purple-900/30 border-purple-300 dark:border-purple-700' : 
                                comm.type === 'email' ? 'bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700' :
                                comm.type === 'sms' ? 'bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700' :
                                ''
                              }`}
                            >
                              {comm.type === 'artifact' ? 'file' : comm.type}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <TypeIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm font-medium">{comm.subject || (comm.type === 'sms' ? 'SMS Message' : "No subject")}</span>
                        </div>
                        {comm.snippet && (
                          <p className="text-sm text-muted-foreground mt-2 ml-6 line-clamp-2">
                            {comm.snippet}
                          </p>
                        )}
                        {!comm.snippet && comm.content && (
                          <p className="text-sm text-muted-foreground mt-2 ml-6 line-clamp-2">
                            {comm.content}
                          </p>
                        )}
                        {parseAttachments(comm.attachments).length > 0 && (
                          <div className="flex items-center gap-1 mt-2 ml-6 text-xs text-muted-foreground">
                            <Paperclip className="w-3 h-3" />
                            {parseAttachments(comm.attachments).length} attachment(s)
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground mt-2 ml-6" data-testid={`communication-hint-${comm.id}`}>Click to view details</div>
                      </div>
                      {index < arr.length - 1 && <Separator />}
                    </div>
                  );
                  })
              )}
            </TabsContent>

            <TabsContent value="campaigns" className="space-y-3 mt-0">
              <div className="text-center py-8 text-muted-foreground text-sm">
                View campaigns associated with this contact
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </>
    );
  };

  const renderCampaignDetail = () => {
    if (!campaign) return null;

    return (
      <>
        <SheetHeader className="pb-4">
          <SheetTitle className="text-xl">{campaign.name}</SheetTitle>
          <SheetDescription className="mt-1">
            Campaign Details
          </SheetDescription>
        </SheetHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 overflow-x-hidden">
          <TabsList className="grid w-full grid-cols-7">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="delivery">Delivery</TabsTrigger>
            <TabsTrigger value="sms" data-testid="tab-campaign-sms">SMS</TabsTrigger>
            <TabsTrigger value="email" data-testid="tab-campaign-email">Email</TabsTrigger>
            <TabsTrigger value="communications">Activity</TabsTrigger>
            <TabsTrigger value="history" data-testid="tab-previous-campaigns">History</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1 mt-4">
            <TabsContent value="overview" className="space-y-4 mt-0">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Target className="w-4 h-4" />
                    Campaign Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Order Total Revenue:</span>
                      <div className="font-bold text-lg text-green-600">
                        ${campaignOrders.reduce((sum: number, order: any) => sum + parseFloat(order.total || '0'), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Participants:</span>
                      <div className="font-medium">{campaign.participantCount || 0}</div>
                    </div>
                  </div>
                  <Separator />
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Start Date:</span>
                      <div>{formatDate(campaign.startDate)}</div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">End Date:</span>
                      <div>{formatDate(campaign.endDate)}</div>
                    </div>
                  </div>
                  {campaign.expectedDeliveryDate && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Expected Delivery:</span>
                      <div>{formatDate(campaign.expectedDeliveryDate)}</div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Order Collection Link Card */}
              {orderLinkData && (
                <Card className="border-primary/20 bg-primary/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Link className="w-4 h-4" />
                      Order Collection Link
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Share this link with the fundraising coordinator to collect orders:
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-muted px-3 py-2 rounded text-sm font-mono break-all">
                        {orderLinkData.orderLink}
                      </code>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          navigator.clipboard.writeText(orderLinkData.orderLink);
                          toast({
                            title: "Link copied!",
                            description: "Order collection link copied to clipboard.",
                          });
                        }}
                        data-testid="button-copy-order-link"
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Short code: <span className="font-mono font-bold">{orderLinkData.shortCode}</span>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* PDF Documents Card */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Campaign Documents
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-xs text-muted-foreground mb-3">
                    Download printable PDF documents for this campaign:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="justify-start gap-2"
                      onClick={() => window.open(`/api/pdf/order-form/${entityId}`, '_blank')}
                      data-testid="button-download-order-form"
                    >
                      <FileDown className="w-4 h-4" />
                      Order Form
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="justify-start gap-2"
                      onClick={() => window.open(`/api/pdf/sales-flyer/${entityId}`, '_blank')}
                      data-testid="button-download-sales-flyer"
                    >
                      <FileDown className="w-4 h-4" />
                      Sales Flyer
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="justify-start gap-2"
                      onClick={() => window.open('/api/pdf/how-we-do-it', '_blank')}
                      data-testid="button-download-how-we-do-it"
                    >
                      <FileDown className="w-4 h-4" />
                      How We Do It
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="justify-start gap-2"
                      onClick={() => window.open(`/api/pdf/info-flow/${entityId}`, '_blank')}
                      data-testid="button-download-info-flow"
                    >
                      <FileDown className="w-4 h-4" />
                      Info Flow
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {organization && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Building2 className="w-4 h-4" />
                      Organization
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="font-medium">{organization.name}</div>
                    {organization.type && (
                      <Badge variant="outline">{organization.type}</Badge>
                    )}
                    {organization.address && (
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                        <div>
                          <div className="text-muted-foreground">
                            {organization.address}
                          </div>
                          <div className="text-muted-foreground">
                            {organization.city}, {organization.state} {organization.zipCode}
                          </div>
                          {getGoogleMapsUrl(organization) && (
                            <a
                              href={getGoogleMapsUrl(organization)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline mt-1"
                              data-testid="link-campaign-google-maps"
                            >
                              <ExternalLink className="w-3 h-3" />
                              View on Google Maps
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Organization Contacts for Campaign View */}
              {organizationId && (
                <Card data-testid="campaign-contacts-card">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <User className="w-4 h-4" />
                        Organization Contacts
                        <Badge variant="outline" className="text-xs">
                          {primaryContacts.length + alternateContacts.length}
                        </Badge>
                      </CardTitle>
                      {onAddContact && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1"
                          onClick={() => onAddContact(organizationId)}
                          data-testid="button-add-contact"
                        >
                          <Plus className="w-3 h-3" />
                          Add Contact
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {primaryContacts.length === 0 && alternateContacts.length === 0 && (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        No contacts yet. Click "Add Contact" to add one.
                      </div>
                    )}
                    {primaryContacts.map((poc: any) => (
                      <div 
                        key={poc.id} 
                        className="p-3 border rounded-lg space-y-2 bg-primary/5 border-primary/20"
                        data-testid={`primary-contact-${poc.id}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-medium text-sm">
                            {poc.firstName} {poc.lastName}
                          </div>
                          <Badge variant="default" className="text-xs">Primary</Badge>
                        </div>
                        {poc.role && (
                          <div className="text-xs text-muted-foreground">{poc.role}</div>
                        )}
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <Mail className="w-3 h-3 text-muted-foreground" />
                            <a href={`mailto:${poc.email}`} className="text-primary hover:underline">
                              {poc.email}
                            </a>
                          </div>
                          {poc.phone && (
                            <div className="flex items-center gap-2 text-xs">
                              <Phone className="w-3 h-3 text-muted-foreground" />
                              <a href={`tel:${poc.phone.replace(/[^\d+]/g, '')}`} className="text-primary hover:underline">
                                {poc.phone}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    {alternateContacts.map((altContact: any) => (
                      <div 
                        key={altContact.id} 
                        className="p-3 border rounded-lg space-y-2"
                        data-testid={`campaign-alternate-contact-${altContact.id}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-medium text-sm">
                            {altContact.firstName} {altContact.lastName}
                          </div>
                          <Badge variant="outline" className="text-xs">Alternate</Badge>
                        </div>
                        {altContact.role && (
                          <div className="text-xs text-muted-foreground">{altContact.role}</div>
                        )}
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <Mail className="w-3 h-3 text-muted-foreground" />
                            <a href={`mailto:${altContact.email}`} className="text-primary hover:underline">
                              {altContact.email}
                            </a>
                          </div>
                          {altContact.phone && (
                            <div className="flex items-center gap-2 text-xs">
                              <Phone className="w-3 h-3 text-muted-foreground" />
                              <a href={`tel:${altContact.phone.replace(/[^\d+]/g, '')}`} className="text-primary hover:underline">
                                {altContact.phone}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {campaign.notes && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Notes</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{campaign.notes}</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="orders" className="space-y-3 mt-0">
              {/* Order Totals - matches Pipeline view */}
              {(() => {
                // Calculate totals from orders (single source of truth)
                const totalItems = campaignOrders.reduce((sum: number, order: any) => {
                  const items = order.lineItems || [];
                  return sum + items.reduce((lineSum: number, item: any) => lineSum + (item.quantity || 0), 0);
                }, 0);
                const totalRevenue = campaignOrders.reduce((sum: number, order: any) => {
                  return sum + parseFloat(order.total || '0');
                }, 0);
                
                if (campaignOrders.length > 0) {
                  return (
                    <Card className="border-green-500/30 bg-green-500/5" data-testid="order-totals">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                          <Package className="w-4 h-4" />
                          Order Totals
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Orders:</span>
                            <div className="font-bold text-lg">{campaignOrders.length}</div>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Total Items:</span>
                            <div className="font-bold text-lg">{totalItems.toLocaleString()}</div>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Total Revenue:</span>
                            <div className="font-bold text-lg text-green-600">
                              ${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                }
                return null;
              })()}

              {/* Link to create order if no orders yet */}
              {campaignOrders.length === 0 && (
                <Card className="border-dashed" data-testid="no-orders-card">
                  <CardContent className="py-6 text-center">
                    <Package className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground mb-3">No orders yet for this campaign</p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onClose();
                        window.open(`/order-collection/${entityId}`, '_blank');
                      }}
                      data-testid="button-start-collection"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Start Order Collection
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Individual Orders (from orders table) */}
              {campaignOrders.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs text-muted-foreground font-medium">Individual Orders:</div>
                  {campaignOrders.map((order: any) => (
                  <Card 
                    key={order.id} 
                    className={`hover-elevate ${order.status === 'archived' || order.status === 'cancelled' ? 'opacity-60' : ''}`}
                    data-testid={`order-card-${order.id}`}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div 
                          className="flex-1 cursor-pointer"
                          onClick={() => {
                            if (order.status !== 'archived' && order.status !== 'cancelled') {
                              onClose();
                              setLocation(`/forms?tab=order&campaignId=${entityId}&orderId=${order.id}`);
                            }
                          }}
                        >
                          <div className={`font-medium text-sm ${order.status === 'archived' || order.status === 'cancelled' ? 'line-through' : ''}`}>
                            {order.orderNumber}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatCurrency(order.total)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${
                              order.status === 'cancelled' ? 'border-red-500 text-red-500' : 
                              order.status === 'archived' ? 'border-gray-400 text-gray-400' : ''
                            }`}
                          >
                            {order.status}
                          </Badge>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-6 w-6" data-testid={`order-menu-${order.id}`}>
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {order.status !== 'archived' && order.status !== 'cancelled' && (
                                <>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      onClose();
                                      setLocation(`/forms?tab=order&campaignId=${entityId}&orderId=${order.id}`);
                                    }}
                                    data-testid={`order-edit-${order.id}`}
                                  >
                                    <Edit className="w-4 h-4 mr-2" />
                                    Edit Order
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => cancelOrderMutation.mutate(order.id)}
                                    className="text-orange-600"
                                    data-testid={`order-cancel-${order.id}`}
                                  >
                                    <Ban className="w-4 h-4 mr-2" />
                                    Cancel Order
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => archiveOrderMutation.mutate(order.id)}
                                    className="text-gray-600"
                                    data-testid={`order-archive-${order.id}`}
                                  >
                                    <Archive className="w-4 h-4 mr-2" />
                                    Archive Order
                                  </DropdownMenuItem>
                                </>
                              )}
                              {order.status === 'archived' && (
                                <DropdownMenuItem
                                  onClick={() => restoreOrderMutation.mutate(order.id)}
                                  className="text-green-600"
                                  data-testid={`order-restore-${order.id}`}
                                >
                                  <RotateCcw className="w-4 h-4 mr-2" />
                                  Restore Order
                                </DropdownMenuItem>
                              )}
                              {(order.status === 'draft' || order.status === 'cancelled') && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => {
                                      if (confirm('Are you sure you want to permanently delete this order?')) {
                                        deleteOrderMutation.mutate(order.id);
                                      }
                                    }}
                                    className="text-red-600"
                                    data-testid={`order-delete-${order.id}`}
                                  >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Delete Permanently
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                      {order.status !== 'archived' && order.status !== 'cancelled' && (
                        <div 
                          className="text-xs text-primary mt-2 flex items-center gap-1 cursor-pointer"
                          onClick={() => {
                            onClose();
                            setLocation(`/forms?tab=order&campaignId=${entityId}&orderId=${order.id}`);
                          }}
                        >
                          <ExternalLink className="w-3 h-3" />
                          Click to edit order
                        </div>
                      )}
                    </CardContent>
                  </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="delivery" className="space-y-4 mt-0">
              {/* Scheduled Delivery Date */}
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Calendar className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">Scheduled Delivery</span>
                  </div>
                  {campaign?.expectedDeliveryDate ? (
                    <div className="text-lg font-semibold">
                      {formatDate(campaign.expectedDeliveryDate)}
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">
                      No delivery date scheduled
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Delivery Location */}
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <MapPin className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">Delivery Location</span>
                  </div>
                  {organization?.address || organization?.city || organization?.state ? (
                    <div className="space-y-1">
                      {organization?.address && (
                        <div className="text-sm">{organization.address}</div>
                      )}
                      {(organization?.city || organization?.state || organization?.zipCode) && (
                        <div className="text-sm text-muted-foreground">
                          {[organization?.city, organization?.state, organization?.zipCode]
                            .filter(Boolean)
                            .join(", ")}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">
                      No delivery address on file
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Organization Contact */}
              {organization?.phone && (
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Phone className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium">Contact Phone</span>
                    </div>
                    <div className="text-sm">{organization.phone}</div>
                  </CardContent>
                </Card>
              )}

              {/* Delivery Notes */}
              {campaign?.notes && (
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Package className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium">Notes</span>
                    </div>
                    <div className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {campaign.notes}
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="sms" className="mt-0" data-testid="tabcontent-campaign-sms">
              {(() => {
                const primaryContact = primaryContacts.length > 0 ? primaryContacts[0] : null;
                return (
                  <SmsConversation
                    contactId={campaign?.contactId || primaryContact?.id}
                    campaignId={entityId}
                    organizationId={campaign?.organizationId}
                    contactPhone={primaryContact?.phone}
                    contactName={primaryContact ? `${primaryContact.firstName} ${primaryContact.lastName}` : "Contact"}
                    compact
                  />
                );
              })()}
            </TabsContent>

            <TabsContent value="email" className="mt-0 space-y-2 overflow-x-hidden" data-testid="tabcontent-campaign-email">
              {(() => {
                const primaryContact = primaryContacts.length > 0 ? primaryContacts[0] : null;
                return (
                  <>
                    {/* Inline Contact Email Edit for Campaign */}
                    {primaryContact && (
                      <div className="p-2 bg-muted/50 rounded-md">
                        {isEditingEmail ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Label className="w-8 text-xs text-muted-foreground shrink-0">To:</Label>
                              <Input
                                value={editEmailValue}
                                onChange={(e) => setEditEmailValue(e.target.value)}
                                placeholder="Email"
                                className="h-7 text-xs max-w-[180px]"
                                data-testid="input-edit-campaign-contact-email"
                                onKeyDown={(e) => {
                                  if (e.key === "Escape") handleCancelEditEmail();
                                }}
                                autoFocus
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <Label className="w-8 text-xs text-muted-foreground shrink-0">CC:</Label>
                              <Input
                                value={editCcValue}
                                onChange={(e) => setEditCcValue(e.target.value)}
                                placeholder="Comma separated"
                                className="h-7 text-xs max-w-[180px]"
                                data-testid="input-edit-campaign-cc-email"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <Label className="w-8 text-xs text-muted-foreground shrink-0">BCC:</Label>
                              <Input
                                value={editBccValue}
                                onChange={(e) => setEditBccValue(e.target.value)}
                                placeholder="Comma separated"
                                className="h-7 text-xs max-w-[180px]"
                                data-testid="input-edit-campaign-bcc-email"
                              />
                            </div>
                            <div className="flex gap-2 pt-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={handleCancelEditEmail}
                                data-testid="button-cancel-campaign-contact-email"
                              >
                                Cancel
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  if (primaryContact?.id) {
                                    updateContactEmailMutation.mutate({ contactId: primaryContact.id, email: editEmailValue.trim() });
                                  }
                                }}
                                disabled={updateContactEmailMutation.isPending}
                                data-testid="button-save-campaign-contact-email"
                              >
                                {updateContactEmailMutation.isPending ? (
                                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                                ) : null}
                                Save
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                            <span className="text-sm flex-1 truncate">{primaryContact.email || "No email set"}</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleStartEditEmail(primaryContact.email)}
                              data-testid="button-edit-campaign-contact-email"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                    <EmailConversation
                      contactId={campaign?.contactId || primaryContact?.id}
                      campaignId={entityId}
                      organizationId={campaign?.organizationId}
                      contactEmail={primaryContact?.email}
                      contactName={primaryContact ? `${primaryContact.firstName} ${primaryContact.lastName}` : "Contact"}
                      compact
                    />
                  </>
                );
              })()}
            </TabsContent>

            <TabsContent value="communications" className="space-y-0 mt-0">
              {/* Artifact Upload Section */}
              <div className="pb-3 mb-3 border-b">
                {!showArtifactUpload ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowArtifactUpload(true)}
                    className="w-full gap-2"
                    data-testid="button-upload-artifact-campaign"
                  >
                    <Upload className="w-4 h-4" />
                    Upload Artifact
                  </Button>
                ) : (
                  <Card className="p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">Upload Artifact</h4>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={resetArtifactForm}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="artifact-name-campaign" className="text-xs">Name (optional)</Label>
                        <Input
                          id="artifact-name-campaign"
                          placeholder="e.g., Signed Contract, Product Photo"
                          value={artifactName}
                          onChange={(e) => setArtifactName(e.target.value)}
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="artifact-description-campaign" className="text-xs">Description (optional)</Label>
                        <Textarea
                          id="artifact-description-campaign"
                          placeholder="Add notes about this file..."
                          value={artifactDescription}
                          onChange={(e) => setArtifactDescription(e.target.value)}
                          className="min-h-[60px]"
                        />
                      </div>
                      
                      <div>
                        <Label className="text-xs">Attachments</Label>
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={handleArtifactFileSelect}
                          className="hidden"
                          accept="image/*,application/pdf,audio/*,video/*,.doc,.docx,.xls,.xlsx,.txt"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading}
                          className="w-full gap-2 mt-1"
                        >
                          {isUploading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Uploading...
                            </>
                          ) : (
                            <>
                              <Paperclip className="w-4 h-4" />
                              Select File
                            </>
                          )}
                        </Button>
                        
                        {artifactFiles.length > 0 && (
                          <div className="mt-2 space-y-2">
                            {artifactFiles.map((file, index) => {
                              const FileIcon = getFileIcon(file.contentType);
                              return (
                                <div
                                  key={`${file.path}-${index}`}
                                  className="flex items-center gap-2 p-2 bg-muted/50 rounded-md"
                                >
                                  <FileIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm truncate">{file.name}</div>
                                    <div className="text-xs text-muted-foreground">{formatFileSize(file.size)}</div>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={() => removeArtifactFile(index)}
                                  >
                                    <X className="w-3 h-3" />
                                  </Button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={resetArtifactForm}
                        className="flex-1"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveArtifact}
                        disabled={artifactFiles.length === 0 || saveArtifactMutation.isPending}
                        className="flex-1"
                      >
                        {saveArtifactMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          "Save Artifact"
                        )}
                      </Button>
                    </div>
                  </Card>
                )}
              </div>

              {/* Communications List */}
              {campaignCommunications.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No activity history
                </div>
              ) : (
                [...campaignCommunications]
                  .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .map((comm: any, index: number, arr: any[]) => {
                    const getTypeIcon = (type: string) => {
                      switch (type) {
                        case 'email': return Mail;
                        case 'sms': return MessageSquare;
                        case 'artifact': return FileText;
                        default: return MessageSquare;
                      }
                    };
                    const TypeIcon = getTypeIcon(comm.type);
                    
                    return (
                    <div key={comm.id}>
                      <div 
                        className="py-3 hover-elevate cursor-pointer rounded-md"
                        onClick={() => setSelectedCommunication(comm)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedCommunication(comm); }}}
                        role="button"
                        tabIndex={0}
                        data-testid={`communication-entry-${comm.id}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-medium text-muted-foreground">
                            {formatDateTime(comm.createdAt)}
                          </div>
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${comm.type === 'artifact' ? 'bg-purple-100 dark:bg-purple-900/30 border-purple-300 dark:border-purple-700' : ''}`}
                          >
                            {comm.type === 'artifact' ? 'file' : comm.type}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <TypeIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm font-medium">{comm.subject || "No subject"}</span>
                        </div>
                        {comm.content && (
                          <p className="text-sm text-muted-foreground mt-2 ml-6 line-clamp-2">
                            {comm.content}
                          </p>
                        )}
                        {parseAttachments(comm.attachments).length > 0 && (
                          <div className="flex items-center gap-1 mt-2 ml-6 text-xs text-muted-foreground">
                            <Paperclip className="w-3 h-3" />
                            {parseAttachments(comm.attachments).length} attachment(s)
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground mt-2 ml-6" data-testid={`communication-hint-${comm.id}`}>Click to view details</div>
                      </div>
                      {index < arr.length - 1 && <Separator />}
                    </div>
                  );
                  })
              )}
            </TabsContent>

            <TabsContent value="history" className="space-y-4 mt-0" data-testid="previous-campaigns-content">
              <div className="flex items-center gap-2 mb-2">
                <History className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">Previous Campaigns</span>
                <Badge variant="outline" className="text-xs">{previousCampaigns.length}</Badge>
              </div>
              {previousCampaigns.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No previous campaigns for this organization
                </div>
              ) : (
                previousCampaigns.map((prevCampaign: any) => (
                  <Card key={prevCampaign.id} className="hover-elevate" data-testid={`previous-campaign-${prevCampaign.id}`}>
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium text-sm">{prevCampaign.name}</div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {formatDate(prevCampaign.startDate)} - {formatDate(prevCampaign.endDate)}
                          </div>
                        </div>
                        <Badge 
                          variant="secondary" 
                          className={`text-white text-xs ${campaignStatusColors[prevCampaign.status] || 'bg-gray-500'}`}
                        >
                          {prevCampaign.status}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                        <div>
                          <span className="text-muted-foreground">Goal:</span>
                          <span className="ml-1 font-medium">{formatCurrency(prevCampaign.goalAmount)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Participants:</span>
                          <span className="ml-1 font-medium">{prevCampaign.participantCount || 0}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </>
    );
  };

  return (
    <>
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-2xl flex flex-col overflow-hidden p-4" style={{ overflowX: 'hidden' }} data-testid="entity-detail-drawer">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-muted-foreground">Loading...</div>
          </div>
        ) : entityType === "lead" ? (
          renderLeadDetail()
        ) : entityType === "campaign" ? (
          renderCampaignDetail()
        ) : null}

        <div className="flex items-center gap-2 pt-4 border-t mt-auto">
          {onOpenComposer && activeTab !== "sms" && activeTab !== "email" && (
            <Button 
              variant="default" 
              className="flex-1 gap-2"
              onClick={() => {
                if (entityType === "lead") {
                  onOpenComposer(entityId, null, null);
                } else if (entityType === "campaign") {
                  onOpenComposer(campaign?.contactId || null, entityId, campaign?.organizationId || null);
                } else {
                  onOpenComposer(null, null, entityId);
                }
              }}
              data-testid="button-compose-message"
            >
              <MessageSquare className="w-4 h-4" />
              Message
            </Button>
          )}
          <Button 
            variant="outline" 
            className="flex-1 gap-2"
            onClick={() => onEdit?.(entityType, entityId!)}
            data-testid="button-edit-entity"
          >
            <Edit className="w-4 h-4" />
            Edit
          </Button>
          {activeTab === "email" && (
            <Button 
              variant="default" 
              onClick={() => {
                toast({
                  title: "Use Email Compose",
                  description: "Fill in the email details above and click Send.",
                });
              }}
              data-testid="button-submit-drawer"
            >
              <Send className="w-4 h-4 mr-1" />
              Submit
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} data-testid="button-close-drawer">
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>

    {/* Communication Detail Dialog */}
    <Dialog open={!!selectedCommunication} onOpenChange={(open) => !open && setSelectedCommunication(null)}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto" data-testid="communication-detail-dialog">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              {selectedCommunication?.subject || "Communication Details"}
            </DialogTitle>
            <Badge variant="outline" className="text-xs">
              {selectedCommunication?.type}
            </Badge>
          </div>
          <DialogDescription>
            Sent {formatDateTime(selectedCommunication?.createdAt)}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 mt-4">
          {/* Metadata */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            {selectedCommunication?.direction && (
              <div>
                <span className="text-muted-foreground">Direction:</span>
                <div className="font-medium capitalize">{selectedCommunication.direction}</div>
              </div>
            )}
            {selectedCommunication?.senderInitials && (
              <div>
                <span className="text-muted-foreground">Sent by:</span>
                <div className="font-medium">{selectedCommunication.senderInitials}</div>
              </div>
            )}
            {selectedCommunication?.templateUsed && (
              <div className="col-span-2">
                <span className="text-muted-foreground">Template Used:</span>
                <div className="font-medium">{selectedCommunication.templateUsed}</div>
              </div>
            )}
          </div>

          {/* Subject (if different from title) */}
          {selectedCommunication?.subject && (
            <div>
              <span className="text-sm text-muted-foreground">Subject:</span>
              <div className="font-medium mt-1">{selectedCommunication.subject}</div>
            </div>
          )}

          {/* Full Content */}
          {selectedCommunication?.content && (
            <div>
              <span className="text-sm text-muted-foreground">Message:</span>
              <div className="mt-2 p-4 bg-muted/50 rounded-md text-sm whitespace-pre-wrap">
                {selectedCommunication.content}
              </div>
            </div>
          )}

          {/* Attachments */}
          {(() => {
            const attachments = parseAttachments(selectedCommunication?.attachments);
            if (attachments.length === 0) return null;
            return (
              <div>
                <span className="text-sm text-muted-foreground flex items-center gap-1">
                  <Paperclip className="w-3 h-3" />
                  Attachments ({attachments.length})
                </span>
                <div className="mt-2 space-y-2">
                  {attachments.map((att: Attachment, index: number) => {
                    const AttIcon = getFileIcon(att.contentType);
                    return (
                      <a
                        key={`${att.path}-${index}`}
                        href={`/objects/${att.path}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 bg-muted/50 rounded-md hover-elevate"
                        data-testid={`attachment-download-${index}`}
                      >
                        <AttIcon className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{att.name}</div>
                          <div className="text-xs text-muted-foreground">{formatFileSize(att.size)}</div>
                        </div>
                        <Download className="w-4 h-4 text-muted-foreground" />
                      </a>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        <div className="flex justify-end mt-4">
          <Button variant="outline" onClick={() => setSelectedCommunication(null)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
