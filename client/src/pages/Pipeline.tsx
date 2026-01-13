import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  ChevronDown,
  ChevronUp,
  Phone,
  Mail,
  Star,
  Globe,
  AlertCircle,
  Calendar,
  Plus,
  MapPin,
  LayoutGrid,
  List,
  Search,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  MessageSquare,
  Archive,
  ArchiveRestore,
  History
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { EntityDetailDrawer } from "@/components/pipeline/EntityDetailDrawer";
import { EntityContextMenu } from "@/components/pipeline/EntityContextMenu";
import { EntityFormDialog } from "@/components/pipeline/EntityFormDialog";
import { DeleteConfirmDialog } from "@/components/pipeline/DeleteConfirmDialog";
import { StatusChangeConfirmDialog } from "@/components/pipeline/StatusChangeConfirmDialog";
import { CommunicationComposer } from "@/components/pipeline/CommunicationComposer";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { NavHeader } from "@/components/NavHeader";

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
  isActive: boolean;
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
  onSendMessage: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onViewCalendar?: () => void;
  onViewTimeline?: () => void;
}

const leadStatusOrder = ["new", "contacted", "qualified", "converted"];

function LeadCard({ lead, onViewDetails, onEdit, onDelete, onStatusAdvance, onSendMessage, onArchive, onRestore, onViewCalendar, onViewTimeline }: LeadCardProps) {
  const currentIndex = leadStatusOrder.indexOf(lead.leadStatus);
  const nextStatus = currentIndex >= 0 && currentIndex < leadStatusOrder.length - 1 
    ? leadStatusOrder[currentIndex + 1] 
    : null;
  const isInactive = lead.isActive === false;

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
      entityData={{ leadStatus: lead.leadStatus, isActive: lead.isActive }}
      onViewDetails={onViewDetails}
      onEdit={onEdit}
      onDelete={onDelete}
      onSendMessage={onSendMessage}
      onArchive={onArchive}
      onRestore={onRestore}
      onViewCalendar={onViewCalendar}
      onViewTimeline={onViewTimeline}
    >
      <Card 
        className={`hover-elevate cursor-pointer ${isInactive ? 'opacity-60 bg-muted/30' : ''}`}
        data-testid={`lead-card-${lead.id}`}
        onClick={onViewDetails}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className={`font-semibold text-base truncate ${isInactive ? 'text-muted-foreground' : 'text-foreground'}`}>{lead.organizationName}</h3>
                {isInactive && (
                  <Badge variant="outline" className="text-xs shrink-0 bg-muted text-muted-foreground">
                    Inactive
                  </Badge>
                )}
              </div>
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
            <p className={`text-sm font-medium ${isInactive ? 'text-muted-foreground' : 'text-foreground'}`}>{lead.firstName} {lead.lastName}</p>
            <div className="space-y-1 text-xs text-muted-foreground mt-1">
              <div className="flex items-center gap-1">
                <Mail className="w-3 h-3" />
                <a 
                  href={`mailto:${lead.email}`}
                  className="truncate text-primary hover:underline"
                  onClick={(e) => e.stopPropagation()}
                  data-testid={`link-lead-email-${lead.id}`}
                >
                  {lead.email}
                </a>
              </div>
              {lead.phone && (
                <div className="flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  <a 
                    href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}
                    className="text-primary hover:underline"
                    onClick={(e) => e.stopPropagation()}
                    data-testid={`link-lead-phone-${lead.id}`}
                  >
                    {lead.phone}
                  </a>
                </div>
              )}
            </div>
          </div>
          
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-muted-foreground">{lead.organizationType}</span>
            {nextStatus && !isInactive && (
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
  onSendMessage: () => void;
  onAddOrder?: () => void;
  onScheduleDelivery?: () => void;
  onViewCalendar?: () => void;
  onViewTimeline?: () => void;
}

const campaignStatusOrder = ["pending", "active", "collecting", "submitted", "production", "scheduled", "delivered", "completed"];

function CampaignCard({ campaign, onViewDetails, onEdit, onDelete, onStatusAdvance, onSendMessage, onAddOrder, onScheduleDelivery, onViewCalendar, onViewTimeline }: CampaignCardProps) {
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
      onSendMessage={onSendMessage}
      onAddOrder={onAddOrder}
      onScheduleDelivery={onScheduleDelivery}
      onViewCalendar={onViewCalendar}
      onViewTimeline={onViewTimeline}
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
                  <a 
                    href={`mailto:${campaign.contactEmail}`}
                    className="truncate text-primary hover:underline"
                    onClick={(e) => e.stopPropagation()}
                    data-testid={`link-campaign-email-${campaign.id}`}
                  >
                    {campaign.contactEmail}
                  </a>
                </div>
              )}
              {campaign.contactPhone && (
                <div className="flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  <a 
                    href={`tel:${campaign.contactPhone.replace(/[^\d+]/g, '')}`}
                    className="text-primary hover:underline"
                    onClick={(e) => e.stopPropagation()}
                    data-testid={`link-campaign-phone-${campaign.id}`}
                  >
                    {campaign.contactPhone}
                  </a>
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
  const [, setLocation] = useLocation();
  
  const handleAddOrder = (campaignId: string) => {
    setLocation(`/forms?tab=order&campaignId=${campaignId}`);
  };
  
  const handleScheduleDelivery = (campaignId: string) => {
    setLocation(`/forms?tab=delivery&campaignId=${campaignId}`);
  };
  
  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    entityType: "lead" | "campaign" | "organization";
    entityId: string | null;
  }>({ open: false, entityType: "lead", entityId: null });

  const [formState, setFormState] = useState<{
    open: boolean;
    entityType: "contact" | "campaign" | "organization";
    entityId: string | null;
    presetOrganizationId: string | null;
  }>({ open: false, entityType: "contact", entityId: null, presetOrganizationId: null });

  const [deleteState, setDeleteState] = useState<{
    open: boolean;
    entityType: "contact" | "campaign" | "organization";
    entityId: string | null;
    entityName?: string;
  }>({ open: false, entityType: "contact", entityId: null });

  // Use localStorage to persist view mode preference
  const [viewMode, setViewMode] = useState<"cards" | "table">(() => {
    const saved = localStorage.getItem("pipeline-view-mode");
    return (saved === "cards" || saved === "table") ? saved : "table";
  });
  
  // Use localStorage to persist pipeline tab preference
  const [activeTab, setActiveTab] = useState<string>(() => {
    const saved = localStorage.getItem("pipeline-active-tab");
    return (saved === "leads" || saved === "campaigns") ? saved : "leads";
  });
  const [leadFilters, setLeadFilters] = useState({
    search: "",
    status: "all",
    organizationType: "all",
    includeInactive: false,
  });
  const [campaignFilters, setCampaignFilters] = useState({
    search: "",
    selectedStatuses: ["pending", "active", "collecting", "submitted", "production", "scheduled", "delivered"] as string[],
  });

  // Sort state for leads table
  const [leadSort, setLeadSort] = useState<{
    column: "organization" | "location" | "contact" | "status" | "source";
    direction: "asc" | "desc";
  }>({ column: "organization", direction: "asc" });

  // Sort state for campaigns table
  const [campaignSort, setCampaignSort] = useState<{
    column: "campaign" | "organization" | "contact" | "status" | "progress";
    direction: "asc" | "desc";
  }>({ column: "campaign", direction: "asc" });

  const [statusChangeState, setStatusChangeState] = useState<{
    open: boolean;
    entityType: "lead" | "campaign";
    entityId: string | null;
    entityName: string;
    currentStatus: string;
    newStatus: string;
  }>({ 
    open: false, 
    entityType: "lead", 
    entityId: null, 
    entityName: "", 
    currentStatus: "", 
    newStatus: "" 
  });

  const [composerState, setComposerState] = useState<{
    open: boolean;
    contactId: string | null;
    organizationId: string | null;
    campaignId: string | null;
  }>({ open: false, contactId: null, organizationId: null, campaignId: null });

  // Default metrics and quick stats to collapsed
  const [showMetrics, setShowMetrics] = useState(false);
  const [showQuickStats, setShowQuickStats] = useState(false);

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
      setStatusChangeState(s => ({ ...s, open: false }));
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update status.", variant: "destructive" });
      setStatusChangeState(s => ({ ...s, open: false }));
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
      setStatusChangeState(s => ({ ...s, open: false }));
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update status.", variant: "destructive" });
      setStatusChangeState(s => ({ ...s, open: false }));
    },
  });

  const archiveContactMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const response = await apiRequest("PUT", `/api/contacts/${contactId}/archive`, {});
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Contact archived", description: "Contact has been archived." });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/metrics"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to archive contact.", variant: "destructive" });
    },
  });

  const restoreContactMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const response = await apiRequest("PUT", `/api/contacts/${contactId}/restore`, {});
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Contact restored", description: "Contact has been restored." });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/metrics"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to restore contact.", variant: "destructive" });
    },
  });

  const requestLeadStatusChange = (lead: LeadPipelineItem, newStatus: string) => {
    setStatusChangeState({
      open: true,
      entityType: "lead",
      entityId: lead.id,
      entityName: `${lead.firstName} ${lead.lastName} (${lead.organizationName})`,
      currentStatus: lead.leadStatus,
      newStatus,
    });
  };

  const requestCampaignStatusChange = (campaign: CampaignPipelineItem, newStatus: string) => {
    setStatusChangeState({
      open: true,
      entityType: "campaign",
      entityId: campaign.id,
      entityName: campaign.name,
      currentStatus: campaign.status,
      newStatus,
    });
  };

  const confirmStatusChange = () => {
    if (!statusChangeState.entityId) return;
    
    if (statusChangeState.entityType === "lead") {
      advanceLeadMutation.mutate({ 
        leadId: statusChangeState.entityId, 
        newStatus: statusChangeState.newStatus 
      });
    } else {
      advanceCampaignMutation.mutate({ 
        campaignId: statusChangeState.entityId, 
        newStatus: statusChangeState.newStatus 
      });
    }
  };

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

  const organizationTypes = useMemo(() => {
    const types = new Set<string>();
    (leads || []).forEach(lead => {
      if (lead.organizationType) types.add(lead.organizationType);
    });
    return Array.from(types).sort();
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const filtered = (leads || []).filter(lead => {
      const matchesSearch = leadFilters.search === "" || 
        lead.organizationName.toLowerCase().includes(leadFilters.search.toLowerCase()) ||
        lead.firstName.toLowerCase().includes(leadFilters.search.toLowerCase()) ||
        lead.lastName.toLowerCase().includes(leadFilters.search.toLowerCase()) ||
        lead.email.toLowerCase().includes(leadFilters.search.toLowerCase());
      const matchesStatus = leadFilters.status === "all" || lead.leadStatus === leadFilters.status;
      const matchesType = leadFilters.organizationType === "all" || lead.organizationType === leadFilters.organizationType;
      const matchesActive = leadFilters.includeInactive || lead.isActive !== false;
      return matchesSearch && matchesStatus && matchesType && matchesActive;
    });

    // Apply sorting
    return filtered.sort((a, b) => {
      let aVal: string | number = "";
      let bVal: string | number = "";
      
      switch (leadSort.column) {
        case "organization":
          aVal = a.organizationName.toLowerCase();
          bVal = b.organizationName.toLowerCase();
          break;
        case "location":
          aVal = `${a.organizationCity || ""} ${a.organizationState || ""}`.toLowerCase();
          bVal = `${b.organizationCity || ""} ${b.organizationState || ""}`.toLowerCase();
          break;
        case "contact":
          aVal = `${a.firstName} ${a.lastName}`.toLowerCase();
          bVal = `${b.firstName} ${b.lastName}`.toLowerCase();
          break;
        case "status":
          aVal = leadStatuses.indexOf(a.leadStatus);
          bVal = leadStatuses.indexOf(b.leadStatus);
          break;
        case "source":
          aVal = (a.leadSource || "").toLowerCase();
          bVal = (b.leadSource || "").toLowerCase();
          break;
      }
      
      if (typeof aVal === "number" && typeof bVal === "number") {
        return leadSort.direction === "asc" ? aVal - bVal : bVal - aVal;
      }
      
      if (leadSort.direction === "asc") {
        return String(aVal).localeCompare(String(bVal));
      } else {
        return String(bVal).localeCompare(String(aVal));
      }
    });
  }, [leads, leadFilters, leadSort]);

  const filteredCampaigns = useMemo(() => {
    const filtered = (campaigns || []).filter(campaign => {
      const matchesSearch = campaignFilters.search === "" ||
        campaign.name.toLowerCase().includes(campaignFilters.search.toLowerCase()) ||
        campaign.organizationName.toLowerCase().includes(campaignFilters.search.toLowerCase()) ||
        campaign.contactName.toLowerCase().includes(campaignFilters.search.toLowerCase());
      const matchesStatus = campaignFilters.selectedStatuses.length === 0 || 
        campaignFilters.selectedStatuses.includes(campaign.status);
      return matchesSearch && matchesStatus;
    });

    // Apply sorting
    return filtered.sort((a, b) => {
      let aVal: string | number = "";
      let bVal: string | number = "";
      
      switch (campaignSort.column) {
        case "campaign":
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
          break;
        case "organization":
          aVal = a.organizationName.toLowerCase();
          bVal = b.organizationName.toLowerCase();
          break;
        case "contact":
          aVal = a.contactName.toLowerCase();
          bVal = b.contactName.toLowerCase();
          break;
        case "status":
          aVal = campaignStatuses.indexOf(a.status);
          bVal = campaignStatuses.indexOf(b.status);
          break;
        case "progress":
          const aGoal = parseFloat(a.goalAmount || "0");
          const aTotal = parseFloat(a.orderTotal || "0");
          const bGoal = parseFloat(b.goalAmount || "0");
          const bTotal = parseFloat(b.orderTotal || "0");
          aVal = aGoal > 0 ? (aTotal / aGoal) * 100 : 0;
          bVal = bGoal > 0 ? (bTotal / bGoal) * 100 : 0;
          break;
      }
      
      if (typeof aVal === "number" && typeof bVal === "number") {
        return campaignSort.direction === "asc" ? aVal - bVal : bVal - aVal;
      }
      
      if (campaignSort.direction === "asc") {
        return String(aVal).localeCompare(String(bVal));
      } else {
        return String(bVal).localeCompare(String(aVal));
      }
    });
  }, [campaigns, campaignFilters, campaignSort]);

  const openLeadDetails = (leadId: string) => {
    setDrawerState({ open: true, entityType: "lead", entityId: leadId });
  };

  const openCampaignDetails = (campaignId: string) => {
    setDrawerState({ open: true, entityType: "campaign", entityId: campaignId });
  };

  const openLeadEdit = (leadId: string) => {
    setFormState({ open: true, entityType: "contact", entityId: leadId, presetOrganizationId: null });
  };

  const openCampaignEdit = (campaignId: string) => {
    setFormState({ open: true, entityType: "campaign", entityId: campaignId, presetOrganizationId: null });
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
      <NavHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold text-foreground">Fundraiser Pipeline</h2>
              <Badge className="bg-primary/10 text-primary border-primary/20">
                New Philadelphia, OH
              </Badge>
            </div>
            <p className="text-muted-foreground">
              Helping groups achieve their financial goals with delicious, simple fundraising. Track leads and campaigns across all stages.
            </p>
          </div>

          <div className="space-y-2">
            <button 
              onClick={() => setShowMetrics(!showMetrics)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              data-testid="button-toggle-metrics"
            >
              {showMetrics ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              <span>Key Metrics</span>
            </button>
            {showMetrics && (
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
            )}
          </div>

          <Tabs 
            value={activeTab} 
            onValueChange={(value) => {
              setActiveTab(value);
              localStorage.setItem("pipeline-active-tab", value);
            }} 
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-2 md:w-auto md:inline-grid" data-testid="pipeline-tabs">
              <TabsTrigger value="leads" className="gap-2" data-testid="tab-leads">
                <Users className="w-4 h-4" />
                Lead Pipeline
              </TabsTrigger>
              <TabsTrigger value="campaigns" className="gap-2" data-testid="tab-campaigns">
                <Target className="w-4 h-4" />
                Campaign Pipeline
              </TabsTrigger>
            </TabsList>

            <TabsContent value="leads" className="mt-6 space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <div className="flex flex-wrap gap-2 items-center">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search leads..."
                      value={leadFilters.search}
                      onChange={(e) => setLeadFilters(f => ({ ...f, search: e.target.value }))}
                      className="pl-8 w-48"
                      data-testid="input-lead-search"
                    />
                    {leadFilters.search && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1 h-6 w-6"
                        onClick={() => setLeadFilters(f => ({ ...f, search: "" }))}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                  <Select
                    value={leadFilters.status}
                    onValueChange={(value) => setLeadFilters(f => ({ ...f, status: value }))}
                  >
                    <SelectTrigger className="w-36" data-testid="select-lead-status-filter">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      {leadStatuses.map(s => (
                        <SelectItem key={s} value={s}>{leadStatusLabels[s]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={leadFilters.organizationType}
                    onValueChange={(value) => setLeadFilters(f => ({ ...f, organizationType: value }))}
                  >
                    <SelectTrigger className="w-40" data-testid="select-lead-type-filter">
                      <SelectValue placeholder="Org Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      {organizationTypes.map(t => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2 ml-2">
                    <Switch
                      id="include-inactive"
                      checked={leadFilters.includeInactive}
                      onCheckedChange={(checked) => setLeadFilters(f => ({ ...f, includeInactive: checked }))}
                      data-testid="switch-include-inactive"
                    />
                    <Label 
                      htmlFor="include-inactive" 
                      className="text-sm text-muted-foreground cursor-pointer whitespace-nowrap"
                    >
                      Include Inactive
                    </Label>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{filteredLeads.length} leads</span>
                  <div className="flex border rounded-md">
                    <Button
                      variant={viewMode === "cards" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-8 w-8 rounded-r-none"
                      onClick={() => {
                        setViewMode("cards");
                        localStorage.setItem("pipeline-view-mode", "cards");
                      }}
                      data-testid="button-view-cards"
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={viewMode === "table" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-8 w-8 rounded-l-none"
                      onClick={() => {
                        setViewMode("table");
                        localStorage.setItem("pipeline-view-mode", "table");
                      }}
                      data-testid="button-view-table"
                    >
                      <List className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              {leadsLoading ? (
                <div className="text-center py-12 text-muted-foreground">Loading leads...</div>
              ) : viewMode === "cards" ? (
                <div className="grid md:grid-cols-4 gap-4" data-testid="leads-pipeline">
                  {leadStatuses.map((status) => {
                    const statusLeads = leadFilters.status === "all" 
                      ? (leadsByStatus[status] || []).filter(l => filteredLeads.some(fl => fl.id === l.id))
                      : filteredLeads.filter(l => l.leadStatus === status);
                    return (
                      <div key={status} className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full ${leadStatusColors[status]}`} />
                            <h3 className="font-medium text-sm">{leadStatusLabels[status]}</h3>
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {statusLeads.length}
                          </Badge>
                        </div>
                        <div className="space-y-2 min-h-32">
                          {statusLeads.map((lead) => (
                            <LeadCard 
                              key={lead.id} 
                              lead={lead}
                              onViewDetails={() => openLeadDetails(lead.id)}
                              onEdit={() => openLeadEdit(lead.id)}
                              onDelete={() => openLeadDelete(lead)}
                              onStatusAdvance={(newStatus) => requestLeadStatusChange(lead, newStatus)}
                              onSendMessage={() => setComposerState({ open: true, contactId: lead.id, organizationId: null, campaignId: null })}
                              onArchive={() => archiveContactMutation.mutate(lead.id)}
                              onRestore={() => restoreContactMutation.mutate(lead.id)}
                              onViewCalendar={() => setLocation("/schedule?view=calendar")}
                              onViewTimeline={() => setLocation("/schedule?view=timeline")}
                            />
                          ))}
                          {statusLeads.length === 0 && (
                            <div className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-lg">
                              No leads
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Card>
                  <Table data-testid="leads-table">
                    <TableHeader>
                      <TableRow>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setLeadSort(prev => ({
                            column: "organization",
                            direction: prev.column === "organization" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-lead-organization"
                        >
                          <div className="flex items-center gap-1">
                            Organization
                            {leadSort.column === "organization" ? (
                              leadSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setLeadSort(prev => ({
                            column: "location",
                            direction: prev.column === "location" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-lead-location"
                        >
                          <div className="flex items-center gap-1">
                            Location
                            {leadSort.column === "location" ? (
                              leadSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setLeadSort(prev => ({
                            column: "contact",
                            direction: prev.column === "contact" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-lead-contact"
                        >
                          <div className="flex items-center gap-1">
                            Contact
                            {leadSort.column === "contact" ? (
                              leadSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setLeadSort(prev => ({
                            column: "status",
                            direction: prev.column === "status" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-lead-status"
                        >
                          <div className="flex items-center gap-1">
                            Status
                            {leadSort.column === "status" ? (
                              leadSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setLeadSort(prev => ({
                            column: "source",
                            direction: prev.column === "source" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-lead-source"
                        >
                          <div className="flex items-center gap-1">
                            Source
                            {leadSort.column === "source" ? (
                              leadSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="w-10 text-center text-xs">Send</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLeads.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                            No leads match your filters
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredLeads.map((lead) => {
                          const currentIndex = leadStatusOrder.indexOf(lead.leadStatus);
                          const nextStatus = currentIndex >= 0 && currentIndex < leadStatusOrder.length - 1 
                            ? leadStatusOrder[currentIndex + 1] 
                            : null;
                          const isInactive = lead.isActive === false;
                          return (
                            <EntityContextMenu
                              key={lead.id}
                              entityType="lead"
                              entityId={lead.id}
                              entityData={{ leadStatus: lead.leadStatus, isActive: lead.isActive }}
                              onViewDetails={() => openLeadDetails(lead.id)}
                              onEdit={() => openLeadEdit(lead.id)}
                              onDelete={() => openLeadDelete(lead)}
                              onSendMessage={() => setComposerState({ open: true, contactId: lead.id, organizationId: null, campaignId: null })}
                              onArchive={() => archiveContactMutation.mutate(lead.id)}
                              onRestore={() => restoreContactMutation.mutate(lead.id)}
                              onViewCalendar={() => setLocation("/schedule?view=calendar")}
                              onViewTimeline={() => setLocation("/schedule?view=timeline")}
                            >
                              <TableRow 
                                className={`cursor-pointer hover:bg-muted/50 ${isInactive ? 'opacity-60 bg-muted/20' : ''}`}
                                onClick={() => openLeadDetails(lead.id)}
                                data-testid={`lead-row-${lead.id}`}
                              >
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <div>
                                      <p className={`font-medium ${isInactive ? 'text-muted-foreground' : ''}`}>{lead.organizationName}</p>
                                      <p className="text-xs text-muted-foreground">{lead.organizationType}</p>
                                    </div>
                                    {isInactive && (
                                      <Badge variant="outline" className="text-xs bg-muted text-muted-foreground">
                                        Inactive
                                      </Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  {lead.organizationCity && lead.organizationState 
                                    ? `${lead.organizationCity}, ${lead.organizationState}` 
                                    : "-"}
                                </TableCell>
                                <TableCell onClick={(e) => e.stopPropagation()}>
                                  <div>
                                    <p className={`font-medium ${isInactive ? 'text-muted-foreground' : ''}`}>{lead.firstName} {lead.lastName}</p>
                                    <a 
                                      href={`mailto:${lead.email}`}
                                      className="text-xs text-primary hover:underline"
                                    >
                                      {lead.email}
                                    </a>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge className={`text-white ${leadStatusColors[lead.leadStatus]}`}>
                                    {leadStatusLabels[lead.leadStatus]}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-muted-foreground">{lead.leadSource || "-"}</TableCell>
                                <TableCell className="w-10 text-center" onClick={(e) => e.stopPropagation()}>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7"
                                    onClick={() => setComposerState({ 
                                      open: true, 
                                      contactId: lead.id, 
                                      organizationId: null, 
                                      campaignId: null 
                                    })}
                                    title="Send message"
                                    data-testid={`button-table-message-lead-${lead.id}`}
                                  >
                                    <MessageSquare className="h-3.5 w-3.5" />
                                  </Button>
                                </TableCell>
                                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                  <div className="flex justify-end gap-1">
                                    {nextStatus && !isInactive && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={() => requestLeadStatusChange(lead, nextStatus)}
                                        data-testid={`button-table-advance-lead-${lead.id}`}
                                      >
                                        Advance
                                      </Button>
                                    )}
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="h-7 w-7"
                                      onClick={() => openLeadEdit(lead.id)}
                                    >
                                      <ChevronRight className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            </EntityContextMenu>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="campaigns" className="mt-6 space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <div className="flex flex-wrap gap-2 items-center">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search campaigns..."
                      value={campaignFilters.search}
                      onChange={(e) => setCampaignFilters(f => ({ ...f, search: e.target.value }))}
                      className="pl-8 w-48"
                      data-testid="input-campaign-search"
                    />
                    {campaignFilters.search && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1 h-6 w-6"
                        onClick={() => setCampaignFilters(f => ({ ...f, search: "" }))}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button 
                        variant="outline" 
                        className="w-44 justify-between gap-2"
                        data-testid="button-campaign-status-filter"
                      >
                        <div className="flex items-center gap-2">
                          <Filter className="h-4 w-4" />
                          <span>
                            {campaignFilters.selectedStatuses.length === campaignStatuses.length 
                              ? "All Statuses" 
                              : campaignFilters.selectedStatuses.length === 0
                                ? "None Selected"
                                : `${campaignFilters.selectedStatuses.length} Selected`}
                          </span>
                        </div>
                        <ChevronDown className="h-4 w-4 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-56 p-2" align="start">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between pb-2 border-b">
                          <span className="text-sm font-medium">Filter by Status</span>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs px-2"
                              onClick={() => setCampaignFilters(f => ({ ...f, selectedStatuses: [...campaignStatuses] }))}
                              data-testid="button-select-all-statuses"
                            >
                              All
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs px-2"
                              onClick={() => setCampaignFilters(f => ({ ...f, selectedStatuses: [] }))}
                              data-testid="button-clear-all-statuses"
                            >
                              None
                            </Button>
                          </div>
                        </div>
                        {campaignStatuses.map(status => (
                          <div key={status} className="flex items-center gap-2">
                            <Checkbox
                              id={`status-${status}`}
                              checked={campaignFilters.selectedStatuses.includes(status)}
                              onCheckedChange={(checked) => {
                                setCampaignFilters(f => ({
                                  ...f,
                                  selectedStatuses: checked
                                    ? [...f.selectedStatuses, status]
                                    : f.selectedStatuses.filter(s => s !== status)
                                }));
                              }}
                              data-testid={`checkbox-status-${status}`}
                            />
                            <label
                              htmlFor={`status-${status}`}
                              className="flex items-center gap-2 text-sm cursor-pointer flex-1"
                            >
                              <div className={`w-2 h-2 rounded-full ${campaignStatusColors[status]}`} />
                              {campaignStatusLabels[status]}
                            </label>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{filteredCampaigns.length} campaigns</span>
                  <div className="flex border rounded-md">
                    <Button
                      variant={viewMode === "cards" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-8 w-8 rounded-r-none"
                      onClick={() => {
                        setViewMode("cards");
                        localStorage.setItem("pipeline-view-mode", "cards");
                      }}
                      data-testid="button-campaign-view-cards"
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={viewMode === "table" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-8 w-8 rounded-l-none"
                      onClick={() => {
                        setViewMode("table");
                        localStorage.setItem("pipeline-view-mode", "table");
                      }}
                      data-testid="button-campaign-view-table"
                    >
                      <List className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              {campaignsLoading ? (
                <div className="text-center py-12 text-muted-foreground">Loading campaigns...</div>
              ) : viewMode === "cards" ? (
                <div className="overflow-x-auto">
                  <div className="inline-flex gap-4 min-w-full pb-4" data-testid="campaigns-pipeline">
                    {campaignStatuses.filter(status => 
                      campaignFilters.selectedStatuses.length === 0 || 
                      campaignFilters.selectedStatuses.includes(status)
                    ).map((status) => {
                      const statusCampaigns = (campaignsByStatus[status] || []).filter(c => 
                        filteredCampaigns.some(fc => fc.id === c.id)
                      );
                      return (
                        <div key={status} className="w-64 flex-shrink-0 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`w-3 h-3 rounded-full ${campaignStatusColors[status]}`} />
                              <h3 className="font-medium text-sm">{campaignStatusLabels[status]}</h3>
                            </div>
                            <Badge variant="outline" className="text-xs">
                              {statusCampaigns.length}
                            </Badge>
                          </div>
                          <div className="space-y-2 min-h-32">
                            {statusCampaigns.map((campaign) => (
                              <CampaignCard 
                                key={campaign.id} 
                                campaign={campaign}
                                onViewDetails={() => openCampaignDetails(campaign.id)}
                                onEdit={() => openCampaignEdit(campaign.id)}
                                onDelete={() => openCampaignDelete(campaign)}
                                onStatusAdvance={(newStatus) => requestCampaignStatusChange(campaign, newStatus)}
                                onSendMessage={() => setComposerState({ open: true, contactId: null, organizationId: null, campaignId: campaign.id })}
                                onAddOrder={() => handleAddOrder(campaign.id)}
                                onScheduleDelivery={() => handleScheduleDelivery(campaign.id)}
                                onViewCalendar={() => setLocation("/schedule?view=calendar")}
                                onViewTimeline={() => setLocation("/schedule?view=timeline")}
                              />
                            ))}
                            {statusCampaigns.length === 0 && (
                              <div className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-lg">
                                No campaigns
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <Card>
                  <Table data-testid="campaigns-table">
                    <TableHeader>
                      <TableRow>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setCampaignSort(prev => ({
                            column: "campaign",
                            direction: prev.column === "campaign" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-campaign-campaign"
                        >
                          <div className="flex items-center gap-1">
                            Campaign
                            {campaignSort.column === "campaign" ? (
                              campaignSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setCampaignSort(prev => ({
                            column: "organization",
                            direction: prev.column === "organization" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-campaign-organization"
                        >
                          <div className="flex items-center gap-1">
                            Organization
                            {campaignSort.column === "organization" ? (
                              campaignSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setCampaignSort(prev => ({
                            column: "contact",
                            direction: prev.column === "contact" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-campaign-contact"
                        >
                          <div className="flex items-center gap-1">
                            Contact
                            {campaignSort.column === "contact" ? (
                              campaignSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setCampaignSort(prev => ({
                            column: "status",
                            direction: prev.column === "status" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-campaign-status"
                        >
                          <div className="flex items-center gap-1">
                            Status
                            {campaignSort.column === "status" ? (
                              campaignSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setCampaignSort(prev => ({
                            column: "progress",
                            direction: prev.column === "progress" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-campaign-progress"
                        >
                          <div className="flex items-center gap-1">
                            Progress
                            {campaignSort.column === "progress" ? (
                              campaignSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="w-10 text-center text-xs">Send</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCampaigns.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                            No campaigns match your filters
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredCampaigns.map((campaign) => {
                          const currentIndex = campaignStatusOrder.indexOf(campaign.status);
                          const nextStatus = currentIndex >= 0 && currentIndex < campaignStatusOrder.length - 1 
                            ? campaignStatusOrder[currentIndex + 1] 
                            : null;
                          const goalAmount = parseFloat(campaign.goalAmount || "0");
                          const orderTotal = parseFloat(campaign.orderTotal || "0");
                          const progress = goalAmount > 0 ? Math.min(100, (orderTotal / goalAmount) * 100) : 0;
                          return (
                            <EntityContextMenu
                              key={campaign.id}
                              entityType="campaign"
                              entityId={campaign.id}
                              entityData={{ status: campaign.status }}
                              onViewDetails={() => openCampaignDetails(campaign.id)}
                              onEdit={() => openCampaignEdit(campaign.id)}
                              onDelete={() => openCampaignDelete(campaign)}
                              onSendMessage={() => setComposerState({ open: true, contactId: null, organizationId: null, campaignId: campaign.id })}
                              onAddOrder={() => handleAddOrder(campaign.id)}
                              onScheduleDelivery={() => handleScheduleDelivery(campaign.id)}
                              onViewCalendar={() => setLocation("/schedule?view=calendar")}
                              onViewTimeline={() => setLocation("/schedule?view=timeline")}
                            >
                              <TableRow 
                                className="cursor-pointer hover:bg-muted/50"
                                onClick={() => openCampaignDetails(campaign.id)}
                                data-testid={`campaign-row-${campaign.id}`}
                              >
                                <TableCell>
                                  <div>
                                    <p className="font-medium">{campaign.name}</p>
                                    <p className="text-xs text-muted-foreground">{campaign.participantCount || 0} participants</p>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div>
                                    <p className="font-medium">{campaign.organizationName}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {campaign.organizationCity && campaign.organizationState
                                        ? `${campaign.organizationCity}, ${campaign.organizationState}`
                                        : "-"}
                                    </p>
                                  </div>
                                </TableCell>
                                <TableCell onClick={(e) => e.stopPropagation()}>
                                  <div>
                                    <p className="font-medium">{campaign.contactName}</p>
                                    {campaign.contactEmail ? (
                                      <a 
                                        href={`mailto:${campaign.contactEmail}`}
                                        className="text-xs text-primary hover:underline"
                                      >
                                        {campaign.contactEmail}
                                      </a>
                                    ) : (
                                      <p className="text-xs text-muted-foreground">-</p>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge className={`text-white ${campaignStatusColors[campaign.status]}`}>
                                    {campaignStatusLabels[campaign.status]}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {goalAmount > 0 ? (
                                    <div className="flex items-center gap-2">
                                      <Progress value={progress} className="h-2 w-20" />
                                      <span className="text-xs text-muted-foreground">
                                        ${orderTotal.toFixed(0)}/${goalAmount.toFixed(0)}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                                <TableCell className="w-10 text-center" onClick={(e) => e.stopPropagation()}>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7"
                                    onClick={() => setComposerState({ 
                                      open: true, 
                                      contactId: null, 
                                      organizationId: null, 
                                      campaignId: campaign.id 
                                    })}
                                    title="Send message"
                                    data-testid={`button-table-message-campaign-${campaign.id}`}
                                  >
                                    <MessageSquare className="h-3.5 w-3.5" />
                                  </Button>
                                </TableCell>
                                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                  <div className="flex justify-end gap-1">
                                    {nextStatus && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={() => requestCampaignStatusChange(campaign, nextStatus)}
                                        data-testid={`button-table-advance-campaign-${campaign.id}`}
                                      >
                                        Advance
                                      </Button>
                                    )}
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="h-7 w-7"
                                      onClick={() => openCampaignEdit(campaign.id)}
                                    >
                                      <ChevronRight className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            </EntityContextMenu>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </TabsContent>
          </Tabs>

          <StatusChangeConfirmDialog
            open={statusChangeState.open}
            onClose={() => setStatusChangeState(s => ({ ...s, open: false }))}
            onConfirm={confirmStatusChange}
            entityType={statusChangeState.entityType}
            entityName={statusChangeState.entityName}
            currentStatus={statusChangeState.currentStatus}
            newStatus={statusChangeState.newStatus}
            isPending={advanceLeadMutation.isPending || advanceCampaignMutation.isPending}
          />

          <div className="space-y-2">
            <button 
              onClick={() => setShowQuickStats(!showQuickStats)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              data-testid="button-toggle-quick-stats"
            >
              {showQuickStats ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              <span>Quick Stats</span>
            </button>
            {showQuickStats && (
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
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-border mt-12 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid sm:grid-cols-3 gap-6">
            <div className="flex items-center gap-3 sm:col-span-1">
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-orange-600 rounded-lg flex items-center justify-center shadow-md">
                <span className="text-primary-foreground font-bold text-lg">PR</span>
              </div>
              <div>
                <p className="font-bold text-foreground">Pepperoni Rollers</p>
                <div className="flex items-center gap-1 mt-1">
                  <div className="flex">
                    {[1,2,3,4,5].map((i) => (
                      <Star key={i} className="w-3 h-3 fill-primary text-primary" />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">100% recommend</span>
                </div>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <p className="text-xs text-muted-foreground">220 1st Dr NE, New Philadelphia, OH 44663</p>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="w-3 h-3" />
                <a href="tel:3304406616" className="hover:text-primary transition-colors">(330) 440-6616</a>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="w-3 h-3" />
                <a href="mailto:parker@pepperonirollers.com" className="hover:text-primary transition-colors">parker@pepperonirollers.com</a>
              </div>
            </div>
            <div className="text-center sm:text-right">
              <p className="text-sm text-primary font-medium">Let's Fundraise Together</p>
              <p className="text-xs text-muted-foreground mt-1">A simple fundraising program with a handmade product!</p>
            </div>
          </div>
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
            entityId: id,
            presetOrganizationId: null
          });
        }}
        onAddContact={(organizationId) => {
          setFormState({
            open: true,
            entityType: "contact",
            entityId: null,
            presetOrganizationId: organizationId
          });
        }}
      />

      <EntityFormDialog
        entityType={formState.entityType}
        entityId={formState.entityId}
        open={formState.open}
        onClose={() => setFormState({ ...formState, open: false })}
        presetOrganizationId={formState.presetOrganizationId}
      />

      <DeleteConfirmDialog
        entityType={deleteState.entityType}
        entityId={deleteState.entityId}
        entityName={deleteState.entityName}
        open={deleteState.open}
        onClose={() => setDeleteState({ ...deleteState, open: false })}
      />

      <StatusChangeConfirmDialog
        open={statusChangeState.open}
        onClose={() => setStatusChangeState(s => ({ ...s, open: false }))}
        entityType={statusChangeState.entityType}
        entityName={statusChangeState.entityName}
        currentStatus={statusChangeState.currentStatus}
        newStatus={statusChangeState.newStatus}
        onConfirm={confirmStatusChange}
        isPending={advanceLeadMutation.isPending || advanceCampaignMutation.isPending}
      />

      <CommunicationComposer
        open={composerState.open}
        onOpenChange={(open) => {
          if (!open) {
            setComposerState({ open: false, contactId: null, organizationId: null, campaignId: null });
          } else {
            setComposerState(s => ({ ...s, open }));
          }
        }}
        preselectedContactId={composerState.contactId}
        preselectedOrganizationId={composerState.organizationId}
        preselectedCampaignId={composerState.campaignId}
      />
    </div>
  );
}
