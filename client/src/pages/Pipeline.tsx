import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Users, 
  Building2, 
  Target, 
  TrendingUp,
  Package,
  Truck,
  DollarSign,
  ArrowLeft,
  ChevronRight,
  Phone,
  Mail,
  Star,
  AlertCircle,
  Calendar,
  Plus,
  MapPin
} from "lucide-react";
import { EntityDetailDrawer } from "@/components/pipeline/EntityDetailDrawer";
import { EntityContextMenu } from "@/components/pipeline/EntityContextMenu";
import { EntityFormDialog } from "@/components/pipeline/EntityFormDialog";
import { DeleteConfirmDialog } from "@/components/pipeline/DeleteConfirmDialog";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface PipelineMetrics {
  totalOrganizations: number;
  totalContacts: number;
  activeCampaigns: number;
  totalRevenue: number;
  pendingOrders: number;
  scheduledDeliveries: number;
}

interface LeadPipelineItem {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  organizationName: string;
  organizationType: string | null;
  organizationCity: string | null;
  organizationState: string | null;
  leadStatus: string;
  leadSource: string | null;
  createdAt: string;
}

interface CampaignPipelineItem {
  id: string;
  name: string;
  organizationName: string;
  organizationCity: string | null;
  organizationState: string | null;
  contactName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  status: string;
  goalAmount: string | null;
  orderTotal: string | null;
  participantCount: number | null;
  startDate: string | null;
  endDate: string | null;
  expectedDeliveryDate: string | null;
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

const leadStatusLabels: Record<string, string> = {
  new: "New Lead",
  contacted: "Contacted",
  qualified: "Qualified",
  converted: "Converted",
  lost: "Lost",
};

const campaignStatusLabels: Record<string, string> = {
  pending: "Pending",
  active: "Active",
  collecting: "Collecting Orders",
  submitted: "Orders Submitted",
  production: "In Production",
  scheduled: "Delivery Scheduled",
  delivered: "Delivered",
  completed: "Completed",
};

function MetricCard({ 
  title, 
  value, 
  icon: Icon, 
  subtitle
}: { 
  title: string; 
  value: string | number; 
  icon: React.ElementType; 
  subtitle?: string;
}) {
  return (
    <Card className="hover-elevate" data-testid={`metric-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold text-foreground">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="p-2 rounded-lg bg-primary/10">
            <Icon className="w-5 h-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface LeadCardProps {
  lead: LeadPipelineItem;
  onViewDetails: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusAdvance: (newStatus: string) => void;
}

const leadStatusOrder = ["new", "contacted", "qualified", "converted"];

function LeadCard({ lead, onViewDetails, onEdit, onDelete, onStatusAdvance }: LeadCardProps) {
  const currentIndex = leadStatusOrder.indexOf(lead.leadStatus);
  const nextStatus = currentIndex >= 0 && currentIndex < leadStatusOrder.length - 1 
    ? leadStatusOrder[currentIndex + 1] 
    : null;

  const handleAdvance = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nextStatus) {
      onStatusAdvance(nextStatus);
    }
  };

  return (
    <EntityContextMenu
      entityType="lead"
      entityId={lead.id}
      entityData={{ leadStatus: lead.leadStatus }}
      onViewDetails={onViewDetails}
      onEdit={onEdit}
      onDelete={onDelete}
    >
      <Card 
        className="hover-elevate cursor-pointer" 
        data-testid={`lead-card-${lead.id}`}
        onClick={onViewDetails}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-base text-foreground truncate">{lead.organizationName}</h3>
              {(lead.organizationCity || lead.organizationState) && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                  <MapPin className="w-3 h-3" />
                  <span>{[lead.organizationCity, lead.organizationState].filter(Boolean).join(", ")}</span>
                </div>
              )}
            </div>
            <Badge 
              variant="secondary" 
              className={`text-xs text-white shrink-0 ${leadStatusColors[lead.leadStatus] || 'bg-gray-500'}`}
            >
              {leadStatusLabels[lead.leadStatus] || lead.leadStatus}
            </Badge>
          </div>
          
          <div className="pt-1 border-t">
            <p className="text-sm font-medium text-foreground">{lead.firstName} {lead.lastName}</p>
            <div className="space-y-1 text-xs text-muted-foreground mt-1">
              <div className="flex items-center gap-1">
                <Mail className="w-3 h-3" />
                <span className="truncate">{lead.email}</span>
              </div>
              {lead.phone && (
                <div className="flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  <span>{lead.phone}</span>
                </div>
              )}
            </div>
          </div>
          
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-muted-foreground">{lead.organizationType}</span>
            {nextStatus && (
              <Button 
                size="sm" 
                variant="outline" 
                className="h-7 text-xs gap-1"
                onClick={handleAdvance}
                data-testid={`button-advance-lead-${lead.id}`}
              >
                Advance
                <ChevronRight className="w-3 h-3" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </EntityContextMenu>
  );
}

interface CampaignCardProps {
  campaign: CampaignPipelineItem;
  onViewDetails: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusAdvance: (newStatus: string) => void;
}

const campaignStatusOrder = ["pending", "active", "collecting", "submitted", "production", "scheduled", "delivered", "completed"];

function CampaignCard({ campaign, onViewDetails, onEdit, onDelete, onStatusAdvance }: CampaignCardProps) {
  const goalAmount = parseFloat(campaign.goalAmount || "0");
  const orderTotal = parseFloat(campaign.orderTotal || "0");
  const progress = goalAmount > 0 ? Math.min((orderTotal / goalAmount) * 100, 100) : 0;
  
  const currentIndex = campaignStatusOrder.indexOf(campaign.status);
  const nextStatus = currentIndex >= 0 && currentIndex < campaignStatusOrder.length - 1 
    ? campaignStatusOrder[currentIndex + 1] 
    : null;

  const handleAdvance = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nextStatus) {
      onStatusAdvance(nextStatus);
    }
  };

  return (
    <EntityContextMenu
      entityType="campaign"
      entityId={campaign.id}
      entityData={{ status: campaign.status }}
      onViewDetails={onViewDetails}
      onEdit={onEdit}
      onDelete={onDelete}
    >
      <Card 
        className="hover-elevate cursor-pointer" 
        data-testid={`campaign-card-${campaign.id}`}
        onClick={onViewDetails}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-base text-foreground truncate">{campaign.organizationName}</h3>
              {(campaign.organizationCity || campaign.organizationState) && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                  <MapPin className="w-3 h-3" />
                  <span>{[campaign.organizationCity, campaign.organizationState].filter(Boolean).join(", ")}</span>
                </div>
              )}
            </div>
            <Badge 
              variant="secondary" 
              className={`text-xs text-white shrink-0 ${campaignStatusColors[campaign.status] || 'bg-gray-500'}`}
            >
              {campaignStatusLabels[campaign.status] || campaign.status}
            </Badge>
          </div>
          
          <div className="pt-1 border-t">
            <p className="text-sm font-medium text-foreground">{campaign.contactName}</p>
            <div className="space-y-1 text-xs text-muted-foreground mt-1">
              {campaign.contactEmail && (
                <div className="flex items-center gap-1">
                  <Mail className="w-3 h-3" />
                  <span className="truncate">{campaign.contactEmail}</span>
                </div>
              )}
              {campaign.contactPhone && (
                <div className="flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  <span>{campaign.contactPhone}</span>
                </div>
              )}
            </div>
          </div>
          
          <div className="text-xs text-muted-foreground italic">
            {campaign.name}
          </div>
          
          {goalAmount > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">${orderTotal.toFixed(0)} / ${goalAmount.toFixed(0)}</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}
          
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
            <div className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>{campaign.participantCount || 0} participants</span>
            </div>
            {nextStatus && (
              <Button 
                size="sm" 
                variant="outline" 
                className="h-7 text-xs gap-1"
                onClick={handleAdvance}
                data-testid={`button-advance-campaign-${campaign.id}`}
              >
                Advance
                <ChevronRight className="w-3 h-3" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </EntityContextMenu>
  );
}

export default function Pipeline() {
  const { toast } = useToast();
  
  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    entityType: "lead" | "campaign" | "organization";
    entityId: string | null;
  }>({ open: false, entityType: "lead", entityId: null });

  const [formState, setFormState] = useState<{
    open: boolean;
    entityType: "contact" | "campaign" | "organization";
    entityId: string | null;
  }>({ open: false, entityType: "contact", entityId: null });

  const [deleteState, setDeleteState] = useState<{
    open: boolean;
    entityType: "contact" | "campaign" | "organization";
    entityId: string | null;
    entityName?: string;
  }>({ open: false, entityType: "contact", entityId: null });

  const { data: metrics } = useQuery<PipelineMetrics>({
    queryKey: ["/api/pipeline/metrics"],
  });

  const advanceLeadMutation = useMutation({
    mutationFn: async ({ leadId, newStatus }: { leadId: string; newStatus: string }) => {
      const response = await apiRequest("PUT", `/api/contacts/${leadId}`, { leadStatus: newStatus });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Lead advanced", description: "Status updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/metrics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update status.", variant: "destructive" });
    },
  });

  const advanceCampaignMutation = useMutation({
    mutationFn: async ({ campaignId, newStatus }: { campaignId: string; newStatus: string }) => {
      const response = await apiRequest("PUT", `/api/campaigns/${campaignId}`, { status: newStatus });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Campaign advanced", description: "Status updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/metrics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/campaigns"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update status.", variant: "destructive" });
    },
  });

  const { data: leads, isLoading: leadsLoading } = useQuery<LeadPipelineItem[]>({
    queryKey: ["/api/pipeline/leads"],
  });

  const { data: campaigns, isLoading: campaignsLoading } = useQuery<CampaignPipelineItem[]>({
    queryKey: ["/api/pipeline/campaigns"],
  });

  const leadsByStatus = (leads || []).reduce((acc, lead) => {
    const status = lead.leadStatus || "new";
    if (!acc[status]) acc[status] = [];
    acc[status].push(lead);
    return acc;
  }, {} as Record<string, LeadPipelineItem[]>);

  const campaignsByStatus = (campaigns || []).reduce((acc, campaign) => {
    const status = campaign.status || "pending";
    if (!acc[status]) acc[status] = [];
    acc[status].push(campaign);
    return acc;
  }, {} as Record<string, CampaignPipelineItem[]>);

  const leadStatuses = ["new", "contacted", "qualified", "converted"];
  const campaignStatuses = ["pending", "active", "collecting", "submitted", "production", "scheduled", "delivered", "completed"];

  const openLeadDetails = (leadId: string) => {
    setDrawerState({ open: true, entityType: "lead", entityId: leadId });
  };

  const openCampaignDetails = (campaignId: string) => {
    setDrawerState({ open: true, entityType: "campaign", entityId: campaignId });
  };

  const openLeadEdit = (leadId: string) => {
    setFormState({ open: true, entityType: "contact", entityId: leadId });
  };

  const openCampaignEdit = (campaignId: string) => {
    setFormState({ open: true, entityType: "campaign", entityId: campaignId });
  };

  const openLeadDelete = (lead: LeadPipelineItem) => {
    setDeleteState({ 
      open: true, 
      entityType: "contact", 
      entityId: lead.id,
      entityName: `${lead.firstName} ${lead.lastName}`
    });
  };

  const openCampaignDelete = (campaign: CampaignPipelineItem) => {
    setDeleteState({ 
      open: true, 
      entityType: "campaign", 
      entityId: campaign.id,
      entityName: campaign.name
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            <div className="flex items-center gap-3">
              <Link href="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors" data-testid="link-back">
                <ArrowLeft className="w-4 h-4" />
                <span className="text-sm hidden sm:inline">Back to Workflow</span>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-lg">PR</span>
              </div>
              <div className="hidden sm:block">
                <h1 className="font-semibold text-foreground text-lg leading-tight">
                  Pepperoni Rollers
                </h1>
                <p className="text-xs text-muted-foreground">
                  Fundraiser Pipeline
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="gap-2"
                onClick={() => setFormState({ open: true, entityType: "contact", entityId: null })}
                data-testid="button-add-lead"
              >
                <Plus className="w-4 h-4" />
                Lead
              </Button>
              <Button 
                size="sm" 
                className="gap-2"
                onClick={() => setFormState({ open: true, entityType: "campaign", entityId: null })}
                data-testid="button-add-campaign"
              >
                <Plus className="w-4 h-4" />
                Campaign
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">Pipeline Dashboard</h2>
            <p className="text-muted-foreground">
              Track fundraisers across all stages. Click cards to view details, right-click for quick actions.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <MetricCard
              title="Organizations"
              value={metrics?.totalOrganizations || 0}
              icon={Building2}
              subtitle="Total partners"
            />
            <MetricCard
              title="Contacts"
              value={metrics?.totalContacts || 0}
              icon={Users}
              subtitle="All leads"
            />
            <MetricCard
              title="Active Campaigns"
              value={metrics?.activeCampaigns || 0}
              icon={Target}
              subtitle="In progress"
            />
            <MetricCard
              title="Revenue"
              value={`$${(metrics?.totalRevenue || 0).toLocaleString()}`}
              icon={DollarSign}
              subtitle="Total orders"
            />
            <MetricCard
              title="Pending Orders"
              value={metrics?.pendingOrders || 0}
              icon={Package}
              subtitle="Awaiting action"
            />
            <MetricCard
              title="Deliveries"
              value={metrics?.scheduledDeliveries || 0}
              icon={Truck}
              subtitle="Scheduled"
            />
          </div>

          <Tabs defaultValue="leads" className="w-full">
            <TabsList className="grid w-full grid-cols-2 md:w-auto md:inline-grid" data-testid="pipeline-tabs">
              <TabsTrigger value="leads" className="gap-2">
                <Users className="w-4 h-4" />
                Lead Pipeline
              </TabsTrigger>
              <TabsTrigger value="campaigns" className="gap-2">
                <Target className="w-4 h-4" />
                Campaign Pipeline
              </TabsTrigger>
            </TabsList>

            <TabsContent value="leads" className="mt-6">
              {leadsLoading ? (
                <div className="text-center py-12 text-muted-foreground">Loading leads...</div>
              ) : (
                <div className="grid md:grid-cols-4 gap-4" data-testid="leads-pipeline">
                  {leadStatuses.map((status) => (
                    <div key={status} className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${leadStatusColors[status]}`} />
                          <h3 className="font-medium text-sm">{leadStatusLabels[status]}</h3>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {(leadsByStatus[status] || []).length}
                        </Badge>
                      </div>
                      <div className="space-y-2 min-h-32">
                        {(leadsByStatus[status] || []).map((lead) => (
                          <LeadCard 
                            key={lead.id} 
                            lead={lead}
                            onViewDetails={() => openLeadDetails(lead.id)}
                            onEdit={() => openLeadEdit(lead.id)}
                            onDelete={() => openLeadDelete(lead)}
                            onStatusAdvance={(newStatus) => advanceLeadMutation.mutate({ leadId: lead.id, newStatus })}
                          />
                        ))}
                        {(leadsByStatus[status] || []).length === 0 && (
                          <div className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-lg">
                            No leads
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="campaigns" className="mt-6">
              {campaignsLoading ? (
                <div className="text-center py-12 text-muted-foreground">Loading campaigns...</div>
              ) : (
                <div className="overflow-x-auto">
                  <div className="inline-flex gap-4 min-w-full pb-4" data-testid="campaigns-pipeline">
                    {campaignStatuses.map((status) => (
                      <div key={status} className="w-64 flex-shrink-0 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full ${campaignStatusColors[status]}`} />
                            <h3 className="font-medium text-sm">{campaignStatusLabels[status]}</h3>
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {(campaignsByStatus[status] || []).length}
                          </Badge>
                        </div>
                        <div className="space-y-2 min-h-32">
                          {(campaignsByStatus[status] || []).map((campaign) => (
                            <CampaignCard 
                              key={campaign.id} 
                              campaign={campaign}
                              onViewDetails={() => openCampaignDetails(campaign.id)}
                              onEdit={() => openCampaignEdit(campaign.id)}
                              onDelete={() => openCampaignDelete(campaign)}
                              onStatusAdvance={(newStatus) => advanceCampaignMutation.mutate({ campaignId: campaign.id, newStatus })}
                            />
                          ))}
                          {(campaignsByStatus[status] || []).length === 0 && (
                            <div className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-lg">
                              No campaigns
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>

          <div className="grid md:grid-cols-3 gap-6" data-testid="quick-stats">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Star className="w-4 h-4 text-primary" />
                  Recent Feedback
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex">
                    {[1,2,3,4,5].map((s) => (
                      <Star key={s} className={`w-4 h-4 ${s <= 4 ? 'fill-primary text-primary' : 'text-muted'}`} />
                    ))}
                  </div>
                  <span className="text-sm font-medium">4.5 avg rating</span>
                </div>
                <p className="text-xs text-muted-foreground">Based on 4 feedback responses</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  Conversion Rate
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-2xl font-bold">43%</div>
                <p className="text-xs text-muted-foreground">3 of 7 leads converted to campaigns</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  Needs Attention
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-2xl font-bold">2</div>
                <p className="text-xs text-muted-foreground">1 new lead, 1 follow-up required</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <footer className="border-t border-border mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-sm text-muted-foreground">
            Pepperoni Rollers Fundraising Pipeline Dashboard
          </p>
        </div>
      </footer>

      <EntityDetailDrawer
        entityType={drawerState.entityType}
        entityId={drawerState.entityId}
        open={drawerState.open}
        onClose={() => setDrawerState({ ...drawerState, open: false })}
        onEdit={(type, id) => {
          setDrawerState({ ...drawerState, open: false });
          setFormState({ 
            open: true, 
            entityType: type === "lead" ? "contact" : type as any, 
            entityId: id 
          });
        }}
      />

      <EntityFormDialog
        entityType={formState.entityType}
        entityId={formState.entityId}
        open={formState.open}
        onClose={() => setFormState({ ...formState, open: false })}
      />

      <DeleteConfirmDialog
        entityType={deleteState.entityType}
        entityId={deleteState.entityId}
        entityName={deleteState.entityName}
        open={deleteState.open}
        onClose={() => setDeleteState({ ...deleteState, open: false })}
      />
    </div>
  );
}
