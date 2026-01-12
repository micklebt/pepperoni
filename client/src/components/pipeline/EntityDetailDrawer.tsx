import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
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
  MoreVertical, Ban, Archive, RotateCcw
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface EntityDetailDrawerProps {
  entityType: "lead" | "campaign" | "organization";
  entityId: string | null;
  open: boolean;
  onClose: () => void;
  onEdit?: (entityType: string, entityId: string) => void;
  onAddContact?: (organizationId: string) => void;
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

export function EntityDetailDrawer({ 
  entityType, 
  entityId, 
  open, 
  onClose,
  onEdit,
  onAddContact
}: EntityDetailDrawerProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState("overview");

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

  const isLoading = contactLoading || campaignLoading || orgLoading;

  const formatDate = (date: string | null) => {
    if (!date) return "Not set";
    return new Date(date).toLocaleDateString();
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

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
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
                  {contact.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="w-4 h-4 text-muted-foreground" />
                      <a 
                        href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} 
                        className="text-primary hover:underline"
                        data-testid="link-contact-phone"
                      >
                        {contact.phone}
                      </a>
                    </div>
                  )}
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

            <TabsContent value="communications" className="space-y-3 mt-0">
              {communications.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No communication history
                </div>
              ) : (
                communications.map((comm: any) => (
                  <Card key={comm.id} className="hover-elevate">
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-muted-foreground" />
                          <span className="text-sm font-medium">{comm.subject || "No subject"}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {comm.type}
                        </Badge>
                      </div>
                      {comm.content && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{comm.content}</p>
                      )}
                      <div className="text-xs text-muted-foreground mt-2">
                        {formatDate(comm.createdAt)}
                      </div>
                    </CardContent>
                  </Card>
                ))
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
          <div className="flex items-start justify-between gap-4">
            <div>
              <SheetTitle className="text-xl">{campaign.name}</SheetTitle>
              <SheetDescription className="mt-1">
                Campaign Details
              </SheetDescription>
            </div>
            <Badge 
              variant="secondary" 
              className={`text-white ${campaignStatusColors[campaign.status] || 'bg-gray-500'}`}
            >
              {campaign.status || "pending"}
            </Badge>
          </div>
        </SheetHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="delivery">Delivery</TabsTrigger>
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
                      <span className="text-muted-foreground">Goal:</span>
                      <div className="font-medium">{formatCurrency(campaign.goalAmount)}</div>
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
              {campaignOrders.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No orders yet
                </div>
              ) : (
                campaignOrders.map((order: any) => (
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
                ))
              )}
            </TabsContent>

            <TabsContent value="delivery" className="space-y-4 mt-0">
              <div className="text-center py-8 text-muted-foreground text-sm">
                Delivery information will appear here
              </div>
            </TabsContent>

            <TabsContent value="communications" className="space-y-3 mt-0">
              {campaignCommunications.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No communication history
                </div>
              ) : (
                campaignCommunications.map((comm: any) => (
                  <Card key={comm.id} className="hover-elevate">
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-muted-foreground" />
                          <span className="text-sm font-medium">{comm.subject || "No subject"}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {comm.type}
                        </Badge>
                      </div>
                      {comm.content && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{comm.content}</p>
                      )}
                      <div className="text-xs text-muted-foreground mt-2">
                        {formatDate(comm.createdAt)}
                      </div>
                    </CardContent>
                  </Card>
                ))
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
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-lg flex flex-col" data-testid="entity-detail-drawer">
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
          <Button 
            variant="outline" 
            className="flex-1 gap-2"
            onClick={() => onEdit?.(entityType, entityId!)}
            data-testid="button-edit-entity"
          >
            <Edit className="w-4 h-4" />
            Edit
          </Button>
          <Button variant="ghost" onClick={onClose} data-testid="button-close-drawer">
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
