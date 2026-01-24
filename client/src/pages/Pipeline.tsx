import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation, useSearch } from "wouter";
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
  History,
  Flag,
  Inbox,
  FileSpreadsheet,
  CheckCircle2,
  LinkIcon,
  Send
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { EntityDetailDrawer } from "@/components/pipeline/EntityDetailDrawer";
import { EntityContextMenu } from "@/components/pipeline/EntityContextMenu";
import { EntityFormDialog } from "@/components/pipeline/EntityFormDialog";
import { DeleteConfirmDialog } from "@/components/pipeline/DeleteConfirmDialog";
import { StatusChangeConfirmDialog } from "@/components/pipeline/StatusChangeConfirmDialog";
import { CommunicationComposer } from "@/components/pipeline/CommunicationComposer";
import { IntakeQueueContent } from "@/components/pipeline/IntakeQueueContent";
import { useAuth } from "@/contexts/AuthContext";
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
  salespersonId: string | null;
  salespersonName: string | null;
  isActive: boolean;
  createdAt: string;
}

interface CampaignPipelineItem {
  id: string;
  name: string;
  organizationName: string;
  organizationCity: string | null;
  organizationState: string | null;
  contactId: string | null;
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
  salespersonId: string | null;
  salespersonName: string | null;
  flagged: boolean | null;
  flagReason: string | null;
  isActive: boolean;
}

interface Salesperson {
  id: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
}

interface CampaignWithOrdersItem {
  id: string;
  name: string;
  status: string;
  organizationName: string;
  salespersonId: string | null;
  salespersonName: string | null;
  expectedDeliveryDate: string | null;
  groupCount: number;
  totalItems: number;
  totalRevenue: number;
  productTotals: Record<string, number>;
  hasOrders: boolean;
}

interface ProductInfo {
  id: string;
  name: string;
}

interface CampaignsWithOrdersResponse {
  campaigns: CampaignWithOrdersItem[];
  products: ProductInfo[];
}

// Default status colors (used as fallback if config API fails)
const DEFAULT_LEAD_STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-500",
  contacted: "bg-amber-500",
  qualified: "bg-purple-500",
  converted: "bg-green-500",
  lost: "bg-gray-500",
};

const DEFAULT_CAMPAIGN_STATUS_COLORS: Record<string, string> = {
  pending: "bg-gray-400",
  active: "bg-blue-500",
  collecting: "bg-indigo-500",
  submitted: "bg-amber-500",
  production: "bg-orange-500",
  scheduled: "bg-purple-500",
  delivered: "bg-teal-500",
  completed: "bg-green-500",
};

const DEFAULT_LEAD_STATUS_LABELS: Record<string, string> = {
  new: "New Lead",
  contacted: "Contacted",
  qualified: "Qualified",
  converted: "Converted",
  lost: "Lost",
};

const DEFAULT_CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  active: "Active",
  collecting: "Collecting Orders",
  submitted: "Orders Submitted",
  production: "In Production",
  scheduled: "Delivery Scheduled",
  delivered: "Delivered",
  completed: "Completed",
};

// Type for workflow config
interface WorkflowStatus {
  id: string;
  label: string;
  color: string;
  order: number;
  isTerminal: boolean;
}

interface WorkflowConfig {
  workflow?: {
    leadStatuses: WorkflowStatus[];
    campaignStatuses: WorkflowStatus[];
    orderStatuses?: WorkflowStatus[];
    deliveryStatuses?: WorkflowStatus[];
  };
}

// Helper to convert hex color to Tailwind bg class
function hexToTailwindBg(hex: string): string {
  // Map common hex colors to Tailwind classes
  const colorMap: Record<string, string> = {
    '#94a3b8': 'bg-slate-400',
    '#64748b': 'bg-slate-500',
    '#3b82f6': 'bg-blue-500',
    '#f59e0b': 'bg-amber-500',
    '#8b5cf6': 'bg-purple-500',
    '#22c55e': 'bg-green-500',
    '#6366f1': 'bg-indigo-500',
    '#f97316': 'bg-orange-500',
    '#14b8a6': 'bg-teal-500',
    '#ef4444': 'bg-red-500',
    '#ec4899': 'bg-pink-500',
    '#06b6d4': 'bg-cyan-500',
    '#10b981': 'bg-emerald-500',
  };
  return colorMap[hex.toLowerCase()] || 'bg-gray-500';
}

// Helper to build status colors and labels from config
function buildStatusMapsFromConfig(config: WorkflowConfig | undefined) {
  const leadStatusColors = { ...DEFAULT_LEAD_STATUS_COLORS };
  const leadStatusLabels = { ...DEFAULT_LEAD_STATUS_LABELS };
  const campaignStatusColors = { ...DEFAULT_CAMPAIGN_STATUS_COLORS };
  const campaignStatusLabels = { ...DEFAULT_CAMPAIGN_STATUS_LABELS };
  
  // Columns are for display (non-terminal statuses only)
  const leadStatusColumns: string[] = Object.keys(DEFAULT_LEAD_STATUS_LABELS).filter(s => s !== 'converted' && s !== 'lost');
  const campaignStatusColumns: string[] = Object.keys(DEFAULT_CAMPAIGN_STATUS_LABELS).filter(s => s !== 'completed');
  
  // Order is for progression logic (ALL statuses including terminal)
  const leadStatusOrder: string[] = Object.keys(DEFAULT_LEAD_STATUS_LABELS);
  const campaignStatusOrder: string[] = Object.keys(DEFAULT_CAMPAIGN_STATUS_LABELS);

  if (config?.workflow?.leadStatuses) {
    const sorted = [...config.workflow.leadStatuses].sort((a, b) => a.order - b.order);
    sorted.forEach(status => {
      leadStatusColors[status.id] = hexToTailwindBg(status.color);
      leadStatusLabels[status.id] = status.label;
    });
    // Columns: non-terminal statuses only (for pipeline display)
    const nonTerminal = sorted.filter(s => !s.isTerminal).map(s => s.id);
    if (nonTerminal.length > 0) {
      leadStatusColumns.length = 0;
      leadStatusColumns.push(...nonTerminal);
    }
    // Order: ALL statuses (for progression logic including terminal states)
    const allStatuses = sorted.map(s => s.id);
    if (allStatuses.length > 0) {
      leadStatusOrder.length = 0;
      leadStatusOrder.push(...allStatuses);
    }
  }

  if (config?.workflow?.campaignStatuses) {
    const sorted = [...config.workflow.campaignStatuses].sort((a, b) => a.order - b.order);
    sorted.forEach(status => {
      campaignStatusColors[status.id] = hexToTailwindBg(status.color);
      campaignStatusLabels[status.id] = status.label;
    });
    // Columns: non-terminal statuses only (for pipeline display)
    const nonTerminal = sorted.filter(s => !s.isTerminal).map(s => s.id);
    if (nonTerminal.length > 0) {
      campaignStatusColumns.length = 0;
      campaignStatusColumns.push(...nonTerminal);
    }
    // Order: ALL statuses (for progression logic including terminal states)
    const allStatuses = sorted.map(s => s.id);
    if (allStatuses.length > 0) {
      campaignStatusOrder.length = 0;
      campaignStatusOrder.push(...allStatuses);
    }
  }

  return {
    leadStatusColors,
    leadStatusLabels,
    campaignStatusColors,
    campaignStatusLabels,
    leadStatusColumns,
    campaignStatusColumns,
    leadStatusOrder,
    campaignStatusOrder,
  };
}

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

interface StatusLegendItem {
  key: string;
  label: string;
  colorClass: string;
}

function StatusLegend({ 
  title, 
  helper, 
  items,
  selectedStatuses,
  onToggleStatus 
}: { 
  title: string; 
  helper: string; 
  items: StatusLegendItem[];
  selectedStatuses?: string[];
  onToggleStatus?: (status: string) => void;
}) {
  const isInteractive = selectedStatuses !== undefined && onToggleStatus !== undefined;
  
  return (
    <Card className="bg-muted/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
        <p className="text-xs text-muted-foreground">{helper}</p>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex flex-wrap gap-2">
          {items.map((item) => {
            const isSelected = !isInteractive || selectedStatuses.includes(item.key);
            return (
              <button
                key={item.key}
                onClick={() => onToggleStatus?.(item.key)}
                className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-all ${
                  isInteractive 
                    ? isSelected 
                      ? 'border-primary bg-primary/10 hover:bg-primary/20' 
                      : 'border-border bg-background opacity-50 hover:opacity-75'
                    : 'border-border bg-background cursor-default'
                }`}
                data-testid={`filter-status-${item.key}`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${item.colorClass}`} />
                <span className={isSelected ? 'text-foreground' : 'text-muted-foreground'}>{item.label}</span>
              </button>
            );
          })}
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
  statusColors?: Record<string, string>;
  statusLabels?: Record<string, string>;
  statusOrder?: string[];
}

function LeadCard({ 
  lead, 
  onViewDetails, 
  onEdit, 
  onDelete, 
  onStatusAdvance, 
  onSendMessage, 
  onArchive, 
  onRestore, 
  onViewCalendar, 
  onViewTimeline,
  statusColors = DEFAULT_LEAD_STATUS_COLORS,
  statusLabels = DEFAULT_LEAD_STATUS_LABELS,
  statusOrder = ["new", "contacted", "qualified", "converted"],
}: LeadCardProps) {
  const currentIndex = statusOrder.indexOf(lead.leadStatus);
  const nextStatus = currentIndex >= 0 && currentIndex < statusOrder.length - 1 
    ? statusOrder[currentIndex + 1] 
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
              className={`text-xs text-white shrink-0 ${statusColors[lead.leadStatus] || 'bg-gray-500'}`}
            >
              {statusLabels[lead.leadStatus] || lead.leadStatus}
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
  onToggleFlag?: () => void;
  onEditContact?: () => void;
  statusColors?: Record<string, string>;
  statusLabels?: Record<string, string>;
  statusOrder?: string[];
}

function CampaignCard({ 
  campaign, 
  onViewDetails, 
  onEdit, 
  onDelete, 
  onStatusAdvance, 
  onSendMessage, 
  onAddOrder, 
  onScheduleDelivery, 
  onViewCalendar, 
  onViewTimeline,
  onToggleFlag,
  onEditContact,
  statusColors = DEFAULT_CAMPAIGN_STATUS_COLORS,
  statusLabels = DEFAULT_CAMPAIGN_STATUS_LABELS,
  statusOrder = ["pending", "active", "collecting", "submitted", "production", "scheduled", "delivered", "completed"],
}: CampaignCardProps) {
  const goalAmount = parseFloat(campaign.goalAmount || "0");
  const orderTotal = parseFloat(campaign.orderTotal || "0");
  const progress = goalAmount > 0 ? Math.min((orderTotal / goalAmount) * 100, 100) : 0;
  
  const currentIndex = statusOrder.indexOf(campaign.status);
  const nextStatus = currentIndex >= 0 && currentIndex < statusOrder.length - 1 
    ? statusOrder[currentIndex + 1] 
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
      entityData={{ status: campaign.status, flagged: campaign.flagged }}
      onViewDetails={onViewDetails}
      onEdit={onEdit}
      onDelete={onDelete}
      onSendMessage={onSendMessage}
      onAddOrder={onAddOrder}
      onScheduleDelivery={onScheduleDelivery}
      onViewCalendar={onViewCalendar}
      onViewTimeline={onViewTimeline}
      onToggleFlag={onToggleFlag}
      onEditContact={onEditContact}
    >
      <Card 
        className={`hover-elevate cursor-pointer ${campaign.flagged ? 'ring-2 ring-red-500' : ''}`}
        data-testid={`campaign-card-${campaign.id}`}
        onClick={onViewDetails}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-base text-foreground truncate">{campaign.organizationName}</h3>
                {campaign.flagged && (
                  <Flag className="w-4 h-4 text-red-500 shrink-0" data-testid={`flag-icon-${campaign.id}`} />
                )}
              </div>
              {(campaign.organizationCity || campaign.organizationState) && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                  <MapPin className="w-3 h-3" />
                  <span>{[campaign.organizationCity, campaign.organizationState].filter(Boolean).join(", ")}</span>
                </div>
              )}
            </div>
            <Badge 
              variant="secondary" 
              className={`text-xs text-white shrink-0 ${statusColors[campaign.status] || 'bg-gray-500'}`}
            >
              {statusLabels[campaign.status] || campaign.status}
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

  // Fetch application configuration (workflow statuses)
  const { data: workflowConfig } = useQuery<WorkflowConfig>({
    queryKey: ['/api/config'],
  });

  // Build status maps from config (with fallback to defaults)
  const { 
    leadStatusColors, 
    leadStatusLabels, 
    campaignStatusColors, 
    campaignStatusLabels,
    leadStatusColumns,
    campaignStatusColumns,
    leadStatusOrder,
    campaignStatusOrder,
  } = buildStatusMapsFromConfig(workflowConfig);
  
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
    initialTab?: string;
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
  
  // Check for tab parameter in URL (used for redirects like /intake-queue)
  const searchString = useSearch();
  
  // Use localStorage to persist pipeline tab preference, but check URL param first
  const [activeTab, setActiveTab] = useState<string>(() => {
    const params = new URLSearchParams(searchString);
    const tabParam = params.get("tab");
    if (tabParam === "queue" || tabParam === "leads" || tabParam === "campaigns" || tabParam === "orders") {
      return tabParam;
    }
    const saved = localStorage.getItem("pipeline-active-tab");
    return (saved === "queue" || saved === "leads" || saved === "campaigns" || saved === "orders") ? saved : "leads";
  });
  const [leadFilters, setLeadFilters] = useState({
    search: "",
    selectedStatuses: [] as string[], // Empty = all statuses
    organizationType: "all",
    includeInactive: false,
    salespersonId: "all" as string,
  });
  const [campaignFilters, setCampaignFilters] = useState({
    search: "",
    selectedStatuses: ["pending", "active", "collecting", "submitted", "production", "scheduled", "delivered"] as string[],
    salespersonId: "all" as string,
  });
  const [orderFilters, setOrderFilters] = useState({
    search: "",
    selectedStatuses: [] as string[], // Empty = all statuses
    salespersonId: "all" as string,
  });

  // Sort state for leads table
  const [leadSort, setLeadSort] = useState<{
    column: "organization" | "location" | "contact" | "status" | "source" | "salesperson";
    direction: "asc" | "desc";
  }>({ column: "organization", direction: "asc" });

  // Sort state for campaigns table
  const [campaignSort, setCampaignSort] = useState<{
    column: "campaign" | "organization" | "contact" | "status" | "startDate" | "endDate" | "salesperson";
    direction: "asc" | "desc";
  }>({ column: "campaign", direction: "asc" });

  // Sort state for orders table
  const [orderSort, setOrderSort] = useState<{
    column: "campaign" | "organization" | "totalItems" | "totalRevenue" | "deliveryDate";
    direction: "asc" | "desc";
  }>({ column: "deliveryDate", direction: "asc" });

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
    templateName: string | null;
  }>({ open: false, contactId: null, organizationId: null, campaignId: null, templateName: null });

  // Default metrics and quick stats to collapsed
  const [showMetrics, setShowMetrics] = useState(false);
  const [showQuickStats, setShowQuickStats] = useState(false);
  
  // Track campaigns that have had flyer webhook sent (session only)
  const [sentFlyerCampaigns, setSentFlyerCampaigns] = useState<Set<string>>(new Set());

  // Bulk selection state
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [selectedCampaigns, setSelectedCampaigns] = useState<Set<string>>(new Set());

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

  const bulkArchiveLeadsMutation = useMutation({
    mutationFn: async (contactIds: string[]) => {
      const response = await apiRequest("POST", `/api/contacts/bulk-archive`, { contactIds });
      return response.json();
    },
    onSuccess: (_, contactIds) => {
      toast({ title: "Leads archived", description: `${contactIds.length} lead(s) have been archived.` });
      setSelectedLeads(new Set());
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/metrics"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to archive leads.", variant: "destructive" });
    },
  });

  const bulkArchiveCampaignsMutation = useMutation({
    mutationFn: async (campaignIds: string[]) => {
      const response = await apiRequest("POST", `/api/campaigns/bulk-archive`, { campaignIds });
      return response.json();
    },
    onSuccess: (_, campaignIds) => {
      toast({ title: "Campaigns archived", description: `${campaignIds.length} campaign(s) have been archived.` });
      setSelectedCampaigns(new Set());
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/metrics"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to archive campaigns.", variant: "destructive" });
    },
  });

  const toggleCampaignFlagMutation = useMutation({
    mutationFn: async ({ campaignId, flagged }: { campaignId: string; flagged: boolean }) => {
      const response = await apiRequest("PUT", `/api/campaigns/${campaignId}/flag`, { 
        flagged: !flagged 
      });
      return response.json();
    },
    onSuccess: (_, variables) => {
      toast({ 
        title: variables.flagged ? "Flag removed" : "Campaign flagged", 
        description: variables.flagged ? "Campaign is no longer flagged." : "Campaign has been flagged for attention." 
      });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/campaigns"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update flag status.", variant: "destructive" });
    },
  });

  const sendFlyerWebhookMutation = useMutation({
    mutationFn: async (campaignId: string) => {
      const response = await apiRequest("POST", `/api/campaigns/${campaignId}/send-flyer-webhook`);
      return response.json();
    },
    onSuccess: (_, campaignId) => {
      setSentFlyerCampaigns(prev => new Set(prev).add(campaignId));
      toast({ 
        title: "Flyer data sent", 
        description: "Campaign and organization data has been sent to Make.com." 
      });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to send flyer data.", 
        variant: "destructive" 
      });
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

  const { data: campaignsWithOrdersData, isLoading: ordersLoading } = useQuery<CampaignsWithOrdersResponse>({
    queryKey: ["/api/campaigns-with-orders"],
  });

  const { data: salespeople = [] } = useQuery<Salesperson[]>({
    queryKey: ["/api/salespeople"],
  });

  const updateLeadSalespersonMutation = useMutation({
    mutationFn: async ({ leadId, salespersonId }: { leadId: string; salespersonId: string | null }) => {
      await apiRequest("PUT", `/api/contacts/${leadId}`, { salespersonId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
      toast({ title: "Salesperson updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update salesperson", description: error.message, variant: "destructive" });
    },
  });

  const updateCampaignSalespersonMutation = useMutation({
    mutationFn: async ({ campaignId, salespersonId }: { campaignId: string; salespersonId: string | null }) => {
      await apiRequest("PUT", `/api/campaigns/${campaignId}`, { salespersonId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/campaigns"] });
      toast({ title: "Salesperson updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update salesperson", description: error.message, variant: "destructive" });
    },
  });

  const { isAuthenticated } = useAuth();
  
  const { data: pendingSubmissions } = useQuery<{ id: string }[]>({
    queryKey: ["/api/intake/submissions?status=pending"],
    enabled: isAuthenticated,
  });

  interface SmsInboxMessage {
    id: string;
    contactId: string | null;
    contactFirstName: string | null;
    contactLastName: string | null;
    contactPhone: string | null;
    fromPhoneNumber: string | null;
    organizationId: string | null;
    organizationName: string | null;
    campaignId: string | null;
    content: string;
    createdAt: string;
    hasReply: boolean;
    needsReply: boolean;
    isResolved: boolean | null;
  }

  const { data: smsInboxData } = useQuery<{ messages: SmsInboxMessage[]; needsReplyCount: number }>({
    queryKey: ["/api/sms-inbox"],
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });

  interface EmailInboxMessage {
    id: string;
    threadId: string;
    subject: string;
    from: string;
    fromEmail: string;
    to: string[];
    date: string;
    snippet: string;
    body: string;
    hasReply: boolean;
    needsReply: boolean;
    isResolved: boolean;
    contactId: string | null;
    contactFirstName: string | null;
    contactLastName: string | null;
    contactEmail: string | null;
    organizationName: string | null;
  }

  const { data: emailInboxData } = useQuery<{ messages: EmailInboxMessage[]; needsReplyCount: number; myEmail: string }>({
    queryKey: ["/api/email-inbox"],
    enabled: isAuthenticated,
    refetchInterval: 60000,
  });

  const smsNeedsReplyCount = smsInboxData?.needsReplyCount || 0;
  const emailNeedsReplyCount = emailInboxData?.needsReplyCount || 0;
  const [resolvingMessageIds, setResolvingMessageIds] = useState<Set<string>>(new Set());
  const [resolvingEmailIds, setResolvingEmailIds] = useState<Set<string>>(new Set());
  const [showResolvedMessages, setShowResolvedMessages] = useState(false);
  const [showResolvedEmails, setShowResolvedEmails] = useState(false);
  const [smsSortDesc, setSmsSortDesc] = useState(true); // true = newest first
  const [emailSortDesc, setEmailSortDesc] = useState(true); // true = newest first

  const resolveSmsMutation = useMutation({
    mutationFn: async ({ id, isResolved }: { id: string; isResolved: boolean }) => {
      const res = await apiRequest("PATCH", `/api/sms-inbox/${id}/resolve`, { isResolved });
      return res.json();
    },
    onSuccess: (_, variables) => {
      // Wait for fade animation to complete before refreshing
      setTimeout(() => {
        setResolvingMessageIds(prev => {
          const next = new Set(prev);
          next.delete(variables.id);
          return next;
        });
        queryClient.invalidateQueries({ queryKey: ["/api/sms-inbox"] });
        toast({
          title: variables.isResolved ? "Message resolved" : "Message reopened",
          description: variables.isResolved 
            ? "The message has been marked as resolved." 
            : "The message has been reopened for follow-up.",
        });
      }, 500);
    },
    onError: (error: Error, variables) => {
      setResolvingMessageIds(prev => {
        const next = new Set(prev);
        next.delete(variables.id);
        return next;
      });
      toast({
        title: "Error",
        description: error.message || "Failed to update message",
        variant: "destructive",
      });
    },
  });

  const handleResolveMessage = (id: string, isResolved: boolean) => {
    setResolvingMessageIds(prev => new Set(prev).add(id));
    resolveSmsMutation.mutate({ id, isResolved });
  };

  // Link to Contact feature for orphan SMS messages
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkingMessageId, setLinkingMessageId] = useState<string | null>(null);
  const [linkingMessagePhone, setLinkingMessagePhone] = useState<string | null>(null);
  const [contactSearchQuery, setContactSearchQuery] = useState("");

  const linkSmsMutation = useMutation({
    mutationFn: async ({ messageId, contactId }: { messageId: string; contactId: string }) => {
      const res = await apiRequest("PATCH", `/api/sms-inbox/${messageId}/link`, { contactId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sms-inbox"] });
      setLinkDialogOpen(false);
      setLinkingMessageId(null);
      setLinkingMessagePhone(null);
      setContactSearchQuery("");
      toast({
        title: "Message linked",
        description: "The message has been linked to the contact.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to link message to contact",
        variant: "destructive",
      });
    },
  });

  const handleOpenLinkDialog = (messageId: string, phoneNumber: string | null) => {
    setLinkingMessageId(messageId);
    setLinkingMessagePhone(phoneNumber);
    setContactSearchQuery("");
    setLinkDialogOpen(true);
  };

  const handleLinkToContact = (contactId: string) => {
    if (linkingMessageId) {
      linkSmsMutation.mutate({ messageId: linkingMessageId, contactId });
    }
  };

  // Reply to orphan (unlinked) SMS messages
  const [orphanReplyDialogOpen, setOrphanReplyDialogOpen] = useState(false);
  const [orphanReplyPhone, setOrphanReplyPhone] = useState<string | null>(null);
  const [orphanReplyMessage, setOrphanReplyMessage] = useState("");
  const [orphanReplyTemplateId, setOrphanReplyTemplateId] = useState<string>("");

  // Fetch SMS templates for orphan reply
  interface Template {
    id: string;
    name: string;
    content: string;
    type: string;
  }
  const { data: templatesData } = useQuery<Template[]>({
    queryKey: ["/api/templates"],
    enabled: isAuthenticated,
  });
  const smsTemplates = templatesData?.filter(t => t.type === "sms") || [];

  const sendOrphanReplyMutation = useMutation({
    mutationFn: async ({ to, body, messageId }: { to: string; body: string; messageId?: string }) => {
      const res = await apiRequest("POST", "/api/twilio/send-sms", { to, body });
      const result = await res.json();
      // Return messageId along with result so we can use it in onSuccess
      return { ...result, _messageIdToResolve: messageId };
    },
    onSuccess: (data) => {
      toast({
        title: "SMS Sent",
        description: `Reply sent to ${orphanReplyPhone}`,
      });
      // Auto-resolve the orphan message after successful reply
      if (data._messageIdToResolve) {
        resolveSmsMutation.mutate({ id: data._messageIdToResolve, isResolved: true });
      }
      setOrphanReplyDialogOpen(false);
      setOrphanReplyPhone(null);
      setOrphanReplyMessage("");
      setOrphanReplyTemplateId("");
      setOrphanMessageIdForLinking(null);
      queryClient.invalidateQueries({ queryKey: ["/api/sms-inbox"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to send SMS",
        description: error.message || "An error occurred while sending the SMS",
        variant: "destructive",
      });
    },
  });

  const handleOpenOrphanReplyDialog = (phoneNumber: string) => {
    setOrphanReplyPhone(phoneNumber);
    setOrphanReplyMessage("");
    setOrphanReplyTemplateId("");
    setOrphanReplyDialogOpen(true);
  };

  const handleOrphanTemplateSelect = (templateId: string) => {
    setOrphanReplyTemplateId(templateId);
    if (templateId === "none" || !templateId) {
      return;
    }
    const template = smsTemplates.find(t => t.id === templateId);
    if (template) {
      setOrphanReplyMessage(template.content);
    }
  };

  const handleSendOrphanReply = () => {
    if (orphanReplyPhone && orphanReplyMessage.trim()) {
      sendOrphanReplyMutation.mutate({ 
        to: orphanReplyPhone, 
        body: orphanReplyMessage.trim(),
        messageId: orphanMessageIdForLinking || undefined
      });
    }
  };

  // Create new contact from orphan reply dialog
  const [showCreateContactForm, setShowCreateContactForm] = useState(false);
  const [newContactFirstName, setNewContactFirstName] = useState("");
  const [newContactLastName, setNewContactLastName] = useState("");
  const [newContactEmail, setNewContactEmail] = useState("");
  const [newContactOrganization, setNewContactOrganization] = useState("");
  const [orphanMessageIdForLinking, setOrphanMessageIdForLinking] = useState<string | null>(null);

  const createContactFromOrphanMutation = useMutation({
    mutationFn: async (data: { firstName: string; lastName: string; phone: string; email?: string; organizationName?: string }) => {
      const res = await apiRequest("POST", "/api/contacts", data);
      return res.json();
    },
    onSuccess: (newContact) => {
      // Build a list of fields saved to the 'contacts' table
      const fields: string[] = [];
      fields.push(`First Name: ${newContact.firstName}`);
      fields.push(`Last Name: ${newContact.lastName}`);
      if (newContact.phone) fields.push(`Phone: ${newContact.phone}`);
      if (newContact.email) fields.push(`Email: ${newContact.email}`);
      if (newContact.organizationId) fields.push(`Organization ID: ${newContact.organizationId}`);
      if (newContact.leadSource) fields.push(`Lead Source: ${newContact.leadSource}`);
      if (newContact.leadStatus) fields.push(`Lead Status: ${newContact.leadStatus}`);
      
      toast({
        title: "New Contact Added to 'contacts' Table",
        description: (
          <div className="mt-1 space-y-1 text-sm">
            {fields.map((field, idx) => (
              <div key={idx}>{field}</div>
            ))}
          </div>
        ),
      });
      // Link the orphan message to the new contact if we have a message ID
      if (orphanMessageIdForLinking) {
        linkSmsMutation.mutate({ messageId: orphanMessageIdForLinking, contactId: newContact.id });
      }
      // Reset form
      setShowCreateContactForm(false);
      setNewContactFirstName("");
      setNewContactLastName("");
      setNewContactEmail("");
      setNewContactOrganization("");
      setOrphanMessageIdForLinking(null);
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create contact",
        description: error.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  const handleOpenOrphanReplyWithCreate = (phoneNumber: string, messageId?: string) => {
    setOrphanReplyPhone(phoneNumber);
    setOrphanReplyMessage("");
    setOrphanReplyTemplateId("");
    setOrphanMessageIdForLinking(messageId || null);
    setShowCreateContactForm(false);
    setNewContactFirstName("");
    setNewContactLastName("");
    setNewContactEmail("");
    setNewContactOrganization("");
    setOrphanReplyDialogOpen(true);
  };

  const handleCreateContactFromOrphan = () => {
    if (orphanReplyPhone && newContactFirstName.trim() && newContactLastName.trim()) {
      createContactFromOrphanMutation.mutate({
        firstName: newContactFirstName.trim(),
        lastName: newContactLastName.trim(),
        phone: orphanReplyPhone,
        email: newContactEmail.trim() || undefined,
        organizationName: newContactOrganization.trim() || undefined,
      });
    }
  };

  // Filter contacts for linking - prioritize those with matching phone if available
  const filteredContactsForLinking = useMemo(() => {
    if (!leads) return [];
    
    let filtered = leads;
    
    // Filter by search query
    if (contactSearchQuery.trim()) {
      const query = contactSearchQuery.toLowerCase();
      filtered = filtered.filter((contact: LeadPipelineItem) => 
        `${contact.firstName} ${contact.lastName}`.toLowerCase().includes(query) ||
        contact.organizationName?.toLowerCase().includes(query) ||
        contact.phone?.includes(query) ||
        contact.email?.toLowerCase().includes(query)
      );
    }
    
    // Sort: matching phone numbers first
    if (linkingMessagePhone) {
      const normalizedPhone = linkingMessagePhone.replace(/\D/g, '').slice(-10);
      filtered = [...filtered].sort((a: LeadPipelineItem, b: LeadPipelineItem) => {
        const aMatches = a.phone?.replace(/\D/g, '').slice(-10) === normalizedPhone;
        const bMatches = b.phone?.replace(/\D/g, '').slice(-10) === normalizedPhone;
        if (aMatches && !bMatches) return -1;
        if (!aMatches && bMatches) return 1;
        return 0;
      });
    }
    
    return filtered.slice(0, 20); // Limit to 20 results
  }, [leads, contactSearchQuery, linkingMessagePhone]);

  // Link to Contact feature for orphan email messages
  const [emailLinkDialogOpen, setEmailLinkDialogOpen] = useState(false);
  const [linkingEmailId, setLinkingEmailId] = useState<string | null>(null);
  const [linkingEmailAddress, setLinkingEmailAddress] = useState<string | null>(null);
  const [emailContactSearchQuery, setEmailContactSearchQuery] = useState("");

  const linkEmailMutation = useMutation({
    mutationFn: async ({ messageId, contactId }: { messageId: string; contactId: string }) => {
      const res = await apiRequest("PATCH", `/api/email-inbox/${messageId}/link`, { contactId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-inbox"] });
      setEmailLinkDialogOpen(false);
      setLinkingEmailId(null);
      setLinkingEmailAddress(null);
      setEmailContactSearchQuery("");
      toast({
        title: "Email linked",
        description: "The email has been linked to the contact.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to link email to contact",
        variant: "destructive",
      });
    },
  });

  const handleOpenEmailLinkDialog = (messageId: string, fromEmail: string | null) => {
    setLinkingEmailId(messageId);
    setLinkingEmailAddress(fromEmail);
    setEmailContactSearchQuery("");
    setEmailLinkDialogOpen(true);
  };

  const handleLinkEmail = (contactId: string) => {
    if (linkingEmailId) {
      linkEmailMutation.mutate({ messageId: linkingEmailId, contactId });
    }
  };

  // Reply to orphan (unlinked) email messages
  const [orphanEmailReplyDialogOpen, setOrphanEmailReplyDialogOpen] = useState(false);
  const [orphanEmailAddress, setOrphanEmailAddress] = useState<string | null>(null);
  const [orphanEmailSubject, setOrphanEmailSubject] = useState("");
  const [orphanEmailMessage, setOrphanEmailMessage] = useState("");
  const [orphanEmailTemplateId, setOrphanEmailTemplateId] = useState<string>("");
  const [orphanEmailMessageIdForLinking, setOrphanEmailMessageIdForLinking] = useState<string | null>(null);

  // Create new contact from orphan email reply dialog
  const [showCreateEmailContactForm, setShowCreateEmailContactForm] = useState(false);
  const [newEmailContactFirstName, setNewEmailContactFirstName] = useState("");
  const [newEmailContactLastName, setNewEmailContactLastName] = useState("");
  const [newEmailContactEmail, setNewEmailContactEmail] = useState("");
  const [newEmailContactOrganization, setNewEmailContactOrganization] = useState("");

  const emailTemplates = templatesData?.filter(t => t.type === "email") || [];

  const sendOrphanEmailReplyMutation = useMutation({
    mutationFn: async ({ to, subject, html, messageId }: { to: string; subject: string; html: string; messageId?: string }) => {
      const res = await apiRequest("POST", "/api/sendgrid/send-email", { 
        to, 
        subject, 
        html,
        text: html.replace(/<[^>]*>/g, ''), // Strip HTML for plain text version
      });
      const result = await res.json();
      return { ...result, _messageIdToResolve: messageId };
    },
    onSuccess: (data) => {
      toast({
        title: "Email Sent",
        description: `Reply sent to ${orphanEmailAddress}`,
      });
      // Auto-resolve the orphan email after successful reply
      if (data._messageIdToResolve) {
        resolveEmailMutation.mutate({ id: data._messageIdToResolve });
      }
      setOrphanEmailReplyDialogOpen(false);
      setOrphanEmailAddress(null);
      setOrphanEmailSubject("");
      setOrphanEmailMessage("");
      setOrphanEmailTemplateId("");
      setOrphanEmailMessageIdForLinking(null);
      queryClient.invalidateQueries({ queryKey: ["/api/email-inbox"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to send email",
        description: error.message || "An error occurred while sending the email",
        variant: "destructive",
      });
    },
  });

  const handleOpenOrphanEmailReplyWithCreate = (fromEmail: string, subject: string, messageId?: string) => {
    setOrphanEmailAddress(fromEmail);
    setOrphanEmailSubject(subject ? `Re: ${subject.replace(/^Re:\s*/i, '')}` : "Re: Your Inquiry");
    setOrphanEmailMessage("");
    setOrphanEmailTemplateId("");
    setOrphanEmailMessageIdForLinking(messageId || null);
    setShowCreateEmailContactForm(false);
    setNewEmailContactFirstName("");
    setNewEmailContactLastName("");
    setNewEmailContactEmail(fromEmail);
    setNewEmailContactOrganization("");
    setOrphanEmailReplyDialogOpen(true);
  };

  const handleOrphanEmailTemplateSelect = (templateId: string) => {
    setOrphanEmailTemplateId(templateId);
    if (templateId === "none" || !templateId) {
      return;
    }
    const template = emailTemplates.find(t => t.id === templateId);
    if (template) {
      setOrphanEmailMessage(template.content);
    }
  };

  const handleSendOrphanEmailReply = () => {
    if (orphanEmailAddress && orphanEmailMessage.trim() && orphanEmailSubject.trim()) {
      sendOrphanEmailReplyMutation.mutate({ 
        to: orphanEmailAddress, 
        subject: orphanEmailSubject.trim(),
        html: orphanEmailMessage.trim(),
        messageId: orphanEmailMessageIdForLinking || undefined
      });
    }
  };

  const createEmailContactFromOrphanMutation = useMutation({
    mutationFn: async (data: { firstName: string; lastName: string; email: string; organizationName?: string }) => {
      const res = await apiRequest("POST", "/api/contacts", data);
      return res.json();
    },
    onSuccess: (newContact) => {
      const fields: string[] = [];
      fields.push(`First Name: ${newContact.firstName}`);
      fields.push(`Last Name: ${newContact.lastName}`);
      if (newContact.email) fields.push(`Email: ${newContact.email}`);
      if (newContact.organizationId) fields.push(`Organization ID: ${newContact.organizationId}`);
      if (newContact.leadSource) fields.push(`Lead Source: ${newContact.leadSource}`);
      if (newContact.leadStatus) fields.push(`Lead Status: ${newContact.leadStatus}`);
      
      toast({
        title: "New Contact Added to 'contacts' Table",
        description: (
          <div className="mt-1 space-y-1 text-sm">
            {fields.map((field, idx) => (
              <div key={idx}>{field}</div>
            ))}
          </div>
        ),
      });
      // Link the orphan email to the new contact if we have a message ID
      if (orphanEmailMessageIdForLinking) {
        linkEmailMutation.mutate({ messageId: orphanEmailMessageIdForLinking, contactId: newContact.id });
      }
      // Reset form
      setShowCreateEmailContactForm(false);
      setNewEmailContactFirstName("");
      setNewEmailContactLastName("");
      setNewEmailContactEmail("");
      setNewEmailContactOrganization("");
      setOrphanEmailMessageIdForLinking(null);
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create contact",
        description: error.message || "An error occurred",
        variant: "destructive",
      });
    },
  });

  const handleCreateEmailContactAndLink = () => {
    if (newEmailContactEmail.trim() && newEmailContactFirstName.trim() && newEmailContactLastName.trim()) {
      createEmailContactFromOrphanMutation.mutate({
        firstName: newEmailContactFirstName.trim(),
        lastName: newEmailContactLastName.trim(),
        email: newEmailContactEmail.trim(),
        organizationName: newEmailContactOrganization.trim() || undefined,
      });
    }
  };

  // Filter contacts for email linking - prioritize those with matching email if available
  const filteredContactsForEmailLinking = useMemo(() => {
    if (!leads) return [];
    
    let filtered = leads;
    
    // Filter by search query
    if (emailContactSearchQuery.trim()) {
      const query = emailContactSearchQuery.toLowerCase();
      filtered = filtered.filter((contact: LeadPipelineItem) => 
        `${contact.firstName} ${contact.lastName}`.toLowerCase().includes(query) ||
        contact.organizationName?.toLowerCase().includes(query) ||
        contact.phone?.includes(query) ||
        contact.email?.toLowerCase().includes(query)
      );
    }
    
    // Sort: matching emails first
    if (linkingEmailAddress) {
      const normalizedEmail = linkingEmailAddress.toLowerCase();
      filtered = [...filtered].sort((a: LeadPipelineItem, b: LeadPipelineItem) => {
        const aMatches = a.email?.toLowerCase() === normalizedEmail;
        const bMatches = b.email?.toLowerCase() === normalizedEmail;
        if (aMatches && !bMatches) return -1;
        if (!aMatches && bMatches) return 1;
        return 0;
      });
    }
    
    return filtered.slice(0, 20); // Limit to 20 results
  }, [leads, emailContactSearchQuery, linkingEmailAddress]);

  const resolveEmailMutation = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const res = await apiRequest("PATCH", `/api/email-inbox/${id}/resolve`);
      return res.json();
    },
    onSuccess: (_, variables) => {
      setTimeout(() => {
        setResolvingEmailIds(prev => {
          const next = new Set(prev);
          next.delete(variables.id);
          return next;
        });
        queryClient.invalidateQueries({ queryKey: ["/api/email-inbox"] });
        toast({
          title: "Email resolved",
          description: "The email has been marked as resolved.",
        });
      }, 500);
    },
    onError: (error: Error, variables) => {
      setResolvingEmailIds(prev => {
        const next = new Set(prev);
        next.delete(variables.id);
        return next;
      });
      toast({
        title: "Error",
        description: error.message || "Failed to resolve email",
        variant: "destructive",
      });
    },
  });

  const handleResolveEmail = (id: string) => {
    setResolvingEmailIds(prev => new Set(prev).add(id));
    resolveEmailMutation.mutate({ id });
  };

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

  const leadLegendItems = leadStatusOrder.map((status) => ({
    key: status,
    label: leadStatusLabels[status],
    colorClass: leadStatusColors[status],
  }));
  const campaignLegendItems = campaignStatusOrder.map((status) => ({
    key: status,
    label: campaignStatusLabels[status],
    colorClass: campaignStatusColors[status],
  }));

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
      const matchesStatus = leadFilters.selectedStatuses.length === 0 || leadFilters.selectedStatuses.includes(lead.leadStatus);
      const matchesType = leadFilters.organizationType === "all" || lead.organizationType === leadFilters.organizationType;
      const matchesActive = leadFilters.includeInactive || lead.isActive !== false;
      const matchesSalesperson = leadFilters.salespersonId === "all" || 
        (leadFilters.salespersonId === "unassigned" ? !lead.salespersonId : lead.salespersonId === leadFilters.salespersonId);
      return matchesSearch && matchesStatus && matchesType && matchesActive && matchesSalesperson;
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
          aVal = leadStatusOrder.indexOf(a.leadStatus);
          bVal = leadStatusOrder.indexOf(b.leadStatus);
          break;
        case "source":
          aVal = (a.leadSource || "").toLowerCase();
          bVal = (b.leadSource || "").toLowerCase();
          break;
        case "salesperson":
          aVal = (a.salespersonName || "").toLowerCase();
          bVal = (b.salespersonName || "").toLowerCase();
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
      const matchesSalesperson = campaignFilters.salespersonId === "all" || 
        (campaignFilters.salespersonId === "unassigned" ? !campaign.salespersonId : campaign.salespersonId === campaignFilters.salespersonId);
      return matchesSearch && matchesStatus && matchesSalesperson;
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
          aVal = campaignStatusOrder.indexOf(a.status);
          bVal = campaignStatusOrder.indexOf(b.status);
          break;
        case "startDate":
          aVal = a.startDate ? new Date(a.startDate).getTime() : 0;
          bVal = b.startDate ? new Date(b.startDate).getTime() : 0;
          break;
        case "endDate":
          aVal = a.endDate ? new Date(a.endDate).getTime() : 0;
          bVal = b.endDate ? new Date(b.endDate).getTime() : 0;
          break;
        case "salesperson":
          aVal = (a.salespersonName || "").toLowerCase();
          bVal = (b.salespersonName || "").toLowerCase();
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

  // Sorted orders for the orders table
  const sortedOrders = useMemo(() => {
    if (!campaignsWithOrdersData?.campaigns) return [];
    
    const ordersToSort = campaignsWithOrdersData.campaigns.filter(c => {
      if (!c.hasOrders) return false;
      // Apply status filter
      const matchesStatus = orderFilters.selectedStatuses.length === 0 || orderFilters.selectedStatuses.includes(c.status);
      // Apply search filter
      const matchesSearch = orderFilters.search === "" || 
        c.name.toLowerCase().includes(orderFilters.search.toLowerCase()) ||
        (c.organizationName || "").toLowerCase().includes(orderFilters.search.toLowerCase());
      // Apply salesperson filter
      const matchesSalesperson = orderFilters.salespersonId === "all" || 
        (orderFilters.salespersonId === "unassigned" ? !c.salespersonId : c.salespersonId === orderFilters.salespersonId);
      return matchesStatus && matchesSearch && matchesSalesperson;
    });
    
    return [...ordersToSort].sort((a, b) => {
      let aVal: string | number = "";
      let bVal: string | number = "";
      
      switch (orderSort.column) {
        case "campaign":
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
          break;
        case "organization":
          aVal = (a.organizationName || "").toLowerCase();
          bVal = (b.organizationName || "").toLowerCase();
          break;
        case "totalItems":
          aVal = a.totalItems;
          bVal = b.totalItems;
          break;
        case "totalRevenue":
          aVal = a.totalRevenue;
          bVal = b.totalRevenue;
          break;
        case "deliveryDate":
          aVal = a.expectedDeliveryDate ? new Date(a.expectedDeliveryDate).getTime() : 0;
          bVal = b.expectedDeliveryDate ? new Date(b.expectedDeliveryDate).getTime() : 0;
          break;
      }
      
      if (typeof aVal === "number" && typeof bVal === "number") {
        return orderSort.direction === "asc" ? aVal - bVal : bVal - aVal;
      }
      
      if (orderSort.direction === "asc") {
        return String(aVal).localeCompare(String(bVal));
      } else {
        return String(bVal).localeCompare(String(aVal));
      }
    });
  }, [campaignsWithOrdersData, orderSort, orderFilters]);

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
    <div className="min-h-screen bg-background animate-fade-in">
      <NavHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Tabs for Leads and Campaigns */}
          <Tabs 
            value={activeTab} 
            onValueChange={(value) => {
              setActiveTab(value);
              localStorage.setItem("pipeline-active-tab", value);
            }}
            className="mt-6"
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <TabsList>
                <TabsTrigger value="queue" data-testid="tab-queue" className="gap-2 relative" title="First point of contact from a web form submitted">
                  <Inbox className="w-4 h-4" />
                  Intake Queue
                  {(pendingSubmissions?.length ?? 0) > 0 && (
                    <Badge 
                      variant="destructive" 
                      className="ml-1 h-5 min-w-5 px-1.5 text-xs font-bold"
                      data-testid="badge-intake-queue-count"
                    >
                      {pendingSubmissions?.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="leads" data-testid="tab-leads" className="gap-2" title="Organizations that have shown interest, but have not yet committed to a fundraiser">
                  <Users className="w-4 h-4" />
                  Leads
                  <Badge variant="secondary" className="ml-1">{leads?.length || 0}</Badge>
                </TabsTrigger>
                <TabsTrigger value="campaigns" data-testid="tab-campaigns" className="gap-2" title="Ongoing and active fundraisers that are in process">
                  <Target className="w-4 h-4" />
                  Campaigns
                  <Badge variant="secondary" className="ml-1">{campaigns?.length || 0}</Badge>
                </TabsTrigger>
                <TabsTrigger value="orders" data-testid="tab-orders" className="gap-2" title="Any campaign that has submitted numbers and order totals">
                  <Package className="w-4 h-4" />
                  Orders
                  <Badge variant="secondary" className="ml-1">{campaignsWithOrdersData?.campaigns?.filter(c => c.hasOrders).length || 0}</Badge>
                </TabsTrigger>
                <TabsTrigger value="messages" data-testid="tab-messages" className="gap-2 relative" title="SMS messages needing a response">
                  <MessageSquare className="w-4 h-4" />
                  SMS
                  {smsNeedsReplyCount > 0 && (
                    <Badge 
                      variant="destructive" 
                      className="ml-1 h-5 min-w-5 px-1.5 text-xs font-bold"
                      data-testid="badge-sms-needs-reply"
                    >
                      {smsNeedsReplyCount}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="emails" data-testid="tab-emails" className="gap-2 relative" title="Emails needing a response">
                  <Mail className="w-4 h-4" />
                  Email
                  {emailNeedsReplyCount > 0 && (
                    <Badge 
                      variant="destructive" 
                      className="ml-1 h-5 min-w-5 px-1.5 text-xs font-bold"
                      data-testid="badge-email-needs-reply"
                    >
                      {emailNeedsReplyCount}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>
              
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setComposerState({ open: true, contactId: null, organizationId: null, campaignId: null, templateName: "Intake Form Invitation Email" })}
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  data-testid="button-invite-customer"
                >
                  <Mail className="w-4 h-4" />
                  Invite Customer
                </Button>
                {activeTab !== "orders" && activeTab !== "queue" && (
                  <Button
                    onClick={() => setFormState({ 
                      open: true, 
                      entityType: activeTab === "leads" ? "contact" : "campaign", 
                      entityId: null, 
                      presetOrganizationId: null 
                    })}
                    size="sm"
                    className="gap-2"
                    data-testid="button-add-new"
                  >
                    <Plus className="w-4 h-4" />
                    Add {activeTab === "leads" ? "Lead" : "Campaign"}
                  </Button>
                )}
              </div>
            </div>

            {/* Intake Queue Tab Content */}
            <TabsContent value="queue" className="space-y-4 animate-fade-in">
              <IntakeQueueContent />
            </TabsContent>

            {/* Leads Tab Content */}
            <TabsContent value="leads" className="space-y-4 animate-fade-in">
              {/* Interactive status filter legend */}
              <StatusLegend
                title="Lead status guide"
                helper="Click to filter by status. Each colored dot matches a lead stage."
                items={leadLegendItems}
                selectedStatuses={leadFilters.selectedStatuses.length === 0 ? leadStatusOrder : leadFilters.selectedStatuses}
                onToggleStatus={(status) => {
                  setLeadFilters(f => {
                    if (f.selectedStatuses.length === 0) {
                      // Currently showing all - deselect this one
                      return { ...f, selectedStatuses: leadStatusOrder.filter(s => s !== status) };
                    }
                    return {
                      ...f,
                      selectedStatuses: f.selectedStatuses.includes(status)
                        ? f.selectedStatuses.filter(s => s !== status)
                        : [...f.selectedStatuses, status]
                    };
                  });
                }}
              />

              {/* Leads filter bar */}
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
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button 
                        variant="outline" 
                        className="w-44 justify-between gap-2"
                        data-testid="button-lead-status-filter"
                      >
                        <div className="flex items-center gap-2">
                          <Filter className="h-4 w-4" />
                          <span>
                            {leadFilters.selectedStatuses.length === 0 
                              ? "All Statuses" 
                              : leadFilters.selectedStatuses.includes("__none__")
                                ? "None Selected"
                                : `${leadFilters.selectedStatuses.length} Selected`}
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
                              onClick={() => setLeadFilters(f => ({ ...f, selectedStatuses: [] }))}
                              data-testid="button-lead-select-all-statuses"
                            >
                              All
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs px-2"
                              onClick={() => setLeadFilters(f => ({ ...f, selectedStatuses: ["__none__"] }))}
                              data-testid="button-lead-clear-all-statuses"
                            >
                              None
                            </Button>
                          </div>
                        </div>
                        {leadStatusOrder.map(status => (
                          <div key={status} className="flex items-center gap-2">
                            <Checkbox
                              id={`lead-status-${status}`}
                              checked={leadFilters.selectedStatuses.length === 0 || leadFilters.selectedStatuses.includes(status)}
                              onCheckedChange={(checked) => {
                                setLeadFilters(f => {
                                  if (f.selectedStatuses.length === 0) {
                                    // Currently showing all - deselect this one
                                    return { ...f, selectedStatuses: leadStatusOrder.filter(s => s !== status) };
                                  }
                                  return {
                                    ...f,
                                    selectedStatuses: checked
                                      ? [...f.selectedStatuses, status]
                                      : f.selectedStatuses.filter(s => s !== status)
                                  };
                                });
                              }}
                              data-testid={`checkbox-lead-status-${status}`}
                            />
                            <label
                              htmlFor={`lead-status-${status}`}
                              className="flex items-center gap-2 text-sm cursor-pointer flex-1"
                            >
                              <div className={`w-2 h-2 rounded-full ${leadStatusColors[status]}`} />
                              {leadStatusLabels[status]}
                            </label>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                  <Select
                    value={leadFilters.salespersonId}
                    onValueChange={(value) => setLeadFilters(f => ({ ...f, salespersonId: value }))}
                  >
                    <SelectTrigger className="w-40" data-testid="select-lead-salesperson-filter">
                      <SelectValue placeholder="Salesperson" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Salespeople</SelectItem>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {salespeople.filter(sp => sp.isActive).map((sp) => (
                        <SelectItem key={sp.id} value={sp.id}>
                          {sp.firstName} {sp.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="show-inactive"
                      checked={leadFilters.includeInactive}
                      onCheckedChange={(checked) => setLeadFilters(f => ({ ...f, includeInactive: checked }))}
                      data-testid="switch-include-inactive"
                    />
                    <Label htmlFor="show-inactive" className="text-sm text-muted-foreground">
                      Show Inactive
                    </Label>
                  </div>
                </div>
                <span className="text-sm text-muted-foreground">{filteredLeads.length} leads</span>
              </div>

              {/* Bulk action toolbar for leads */}
              {selectedLeads.size > 0 && (
                <div className="flex items-center gap-4 py-2 px-3 bg-muted/50 border rounded-md mb-4" data-testid="leads-bulk-actions">
                  <span className="text-sm font-medium">{selectedLeads.size} selected</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => bulkArchiveLeadsMutation.mutate(Array.from(selectedLeads))}
                    disabled={bulkArchiveLeadsMutation.isPending}
                    data-testid="button-bulk-archive-leads"
                  >
                    <Archive className="h-4 w-4 mr-1" />
                    Archive Selected
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedLeads(new Set())}
                    data-testid="button-clear-lead-selection"
                  >
                    Clear
                  </Button>
                </div>
              )}

              {/* Leads table */}
              {leadsLoading ? (
                <div className="text-center py-12 text-muted-foreground">Loading leads...</div>
              ) : (
                <Card>
                  <Table data-testid="leads-table">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">
                          <Checkbox
                            checked={selectedLeads.size > 0 && selectedLeads.size === filteredLeads.filter(l => l.isActive).length}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedLeads(new Set(filteredLeads.filter(l => l.isActive).map(l => l.id)));
                              } else {
                                setSelectedLeads(new Set());
                              }
                            }}
                            data-testid="select-all-leads"
                          />
                        </TableHead>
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
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setLeadSort(prev => ({
                            column: "salesperson",
                            direction: prev.column === "salesperson" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-lead-salesperson"
                        >
                          <div className="flex items-center gap-1">
                            Salesperson
                            {leadSort.column === "salesperson" ? (
                              leadSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="w-10 text-center text-xs">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLeads.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                            No leads match your filters
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredLeads.map((lead) => (
                          <EntityContextMenu
                            key={lead.id}
                            entityType="lead"
                            entityId={lead.id}
                            entityData={{ leadStatus: lead.leadStatus, isActive: lead.isActive }}
                            onViewDetails={() => openLeadDetails(lead.id)}
                            onEdit={() => openLeadEdit(lead.id)}
                            onDelete={() => openLeadDelete(lead)}
                            onSendMessage={() => setComposerState({ open: true, contactId: lead.id, organizationId: null, campaignId: null, templateName: null })}
                            onArchive={() => archiveContactMutation.mutate(lead.id)}
                            onRestore={() => restoreContactMutation.mutate(lead.id)}
                            onViewCalendar={() => setLocation("/schedule?view=calendar")}
                            onViewTimeline={() => setLocation("/schedule?view=timeline")}
                          >
                            <TableRow 
                              className={`cursor-pointer hover:bg-muted/50 ${!lead.isActive ? 'opacity-50' : ''}`}
                              onClick={() => openLeadDetails(lead.id)}
                              data-testid={`lead-row-${lead.id}`}
                            >
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <Checkbox
                                  checked={selectedLeads.has(lead.id)}
                                  disabled={!lead.isActive}
                                  onCheckedChange={(checked) => {
                                    setSelectedLeads(prev => {
                                      const newSet = new Set(prev);
                                      if (checked) {
                                        newSet.add(lead.id);
                                      } else {
                                        newSet.delete(lead.id);
                                      }
                                      return newSet;
                                    });
                                  }}
                                  data-testid={`select-lead-${lead.id}`}
                                />
                              </TableCell>
                              <TableCell>
                                <div>
                                  <p className={`font-medium ${!lead.isActive ? 'line-through' : ''}`}>{lead.organizationName}</p>
                                  <p className="text-xs text-muted-foreground">{lead.organizationType || 'Unknown type'}</p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                  <MapPin className="w-3 h-3" />
                                  {lead.organizationCity && lead.organizationState 
                                    ? `${lead.organizationCity}, ${lead.organizationState}` 
                                    : '-'}
                                </div>
                              </TableCell>
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <div>
                                  <p className="font-medium">{lead.firstName} {lead.lastName}</p>
                                  {lead.email ? (
                                    <a 
                                      href={`mailto:${lead.email}`}
                                      className="text-xs text-primary hover:underline"
                                    >
                                      {lead.email}
                                    </a>
                                  ) : (
                                    <p className="text-xs text-muted-foreground">-</p>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge className={`text-white ${leadStatusColors[lead.leadStatus]}`}>
                                  {leadStatusLabels[lead.leadStatus]}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm text-muted-foreground">
                                  {lead.leadSource || '-'}
                                </span>
                              </TableCell>
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <Select
                                  value={lead.salespersonId || "none"}
                                  onValueChange={(value) => {
                                    updateLeadSalespersonMutation.mutate({
                                      leadId: lead.id,
                                      salespersonId: value === "none" ? null : value,
                                    });
                                  }}
                                >
                                  <SelectTrigger 
                                    className="h-8 w-[140px] text-xs"
                                    data-testid={`select-lead-salesperson-${lead.id}`}
                                  >
                                    <SelectValue placeholder="Unassigned" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">Unassigned</SelectItem>
                                    {salespeople.filter(sp => sp.isActive).map((sp) => (
                                      <SelectItem key={sp.id} value={sp.id}>
                                        {sp.firstName} {sp.lastName}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell className="w-10 text-center" onClick={(e) => e.stopPropagation()}>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  onClick={() => setComposerState({ 
                                    open: true, 
                                    contactId: lead.id, 
                                    organizationId: null, 
                                    campaignId: null,
                                    templateName: null 
                                  })}
                                  title="Send message"
                                  data-testid={`button-table-message-lead-${lead.id}`}
                                >
                                  <MessageSquare className="h-3.5 w-3.5" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          </EntityContextMenu>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </TabsContent>

            {/* Campaigns Tab Content */}
            <TabsContent value="campaigns" className="space-y-4 animate-fade-in">
              {/* Interactive status filter legend */}
              <StatusLegend
                title="Campaign status guide"
                helper="Click to filter by status. Each colored dot matches a campaign stage."
                items={campaignLegendItems}
                selectedStatuses={campaignFilters.selectedStatuses}
                onToggleStatus={(status) => {
                  setCampaignFilters(f => ({
                    ...f,
                    selectedStatuses: f.selectedStatuses.includes(status)
                      ? f.selectedStatuses.filter(s => s !== status)
                      : [...f.selectedStatuses, status]
                  }));
                }}
              />

              {/* Campaign Pipeline Section */}
              <div className="space-y-4">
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
                            {campaignFilters.selectedStatuses.length === 0 
                              ? "All Statuses" 
                              : campaignFilters.selectedStatuses.includes("__none__")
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
                              onClick={() => setCampaignFilters(f => ({ ...f, selectedStatuses: [] }))}
                              data-testid="button-select-all-statuses"
                            >
                              All
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs px-2"
                              onClick={() => setCampaignFilters(f => ({ ...f, selectedStatuses: ["__none__"] }))}
                              data-testid="button-clear-all-statuses"
                            >
                              None
                            </Button>
                          </div>
                        </div>
                        {campaignStatusOrder.map(status => (
                          <div key={status} className="flex items-center gap-2">
                            <Checkbox
                              id={`status-${status}`}
                              checked={campaignFilters.selectedStatuses.length === 0 || campaignFilters.selectedStatuses.includes(status)}
                              onCheckedChange={(checked) => {
                                setCampaignFilters(f => {
                                  if (f.selectedStatuses.length === 0) {
                                    // Currently showing all - deselect this one
                                    return { ...f, selectedStatuses: campaignStatusOrder.filter(s => s !== status) };
                                  }
                                  return {
                                    ...f,
                                    selectedStatuses: checked
                                      ? [...f.selectedStatuses, status]
                                      : f.selectedStatuses.filter(s => s !== status)
                                  };
                                });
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
                  <Select
                    value={campaignFilters.salespersonId}
                    onValueChange={(value) => setCampaignFilters(f => ({ ...f, salespersonId: value }))}
                  >
                    <SelectTrigger className="w-40" data-testid="select-campaign-salesperson-filter">
                      <SelectValue placeholder="Salesperson" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Salespeople</SelectItem>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {salespeople.filter(sp => sp.isActive).map((sp) => (
                        <SelectItem key={sp.id} value={sp.id}>
                          {sp.firstName} {sp.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                    {campaignStatusColumns.filter(status => 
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
                                onSendMessage={() => setComposerState({ open: true, contactId: null, organizationId: null, campaignId: campaign.id, templateName: null })}
                                onAddOrder={() => handleAddOrder(campaign.id)}
                                onScheduleDelivery={() => handleScheduleDelivery(campaign.id)}
                                onViewCalendar={() => setLocation("/schedule?view=calendar")}
                                onViewTimeline={() => setLocation("/schedule?view=timeline")}
                                onToggleFlag={() => toggleCampaignFlagMutation.mutate({ campaignId: campaign.id, flagged: !!campaign.flagged })}
                                onEditContact={campaign.contactId ? () => openLeadEdit(campaign.contactId!) : undefined}
                                statusColors={campaignStatusColors}
                                statusLabels={campaignStatusLabels}
                                statusOrder={campaignStatusOrder}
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
                <>
                  {/* Bulk action toolbar for campaigns */}
                  {selectedCampaigns.size > 0 && (
                    <div className="flex items-center gap-4 py-2 px-3 bg-muted/50 border rounded-md mb-4" data-testid="campaigns-bulk-actions">
                      <span className="text-sm font-medium">{selectedCampaigns.size} selected</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => bulkArchiveCampaignsMutation.mutate(Array.from(selectedCampaigns))}
                        disabled={bulkArchiveCampaignsMutation.isPending}
                        data-testid="button-bulk-archive-campaigns"
                      >
                        <Archive className="h-4 w-4 mr-1" />
                        Archive Selected
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedCampaigns(new Set())}
                        data-testid="button-clear-campaign-selection"
                      >
                        Clear
                      </Button>
                    </div>
                  )}
                  <Card>
                    <Table data-testid="campaigns-table">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10">
                            <Checkbox
                              checked={selectedCampaigns.size > 0 && selectedCampaigns.size === filteredCampaigns.filter(c => c.isActive).length}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedCampaigns(new Set(filteredCampaigns.filter(c => c.isActive).map(c => c.id)));
                                } else {
                                  setSelectedCampaigns(new Set());
                              }
                            }}
                            data-testid="select-all-campaigns"
                          />
                        </TableHead>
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
                            column: "startDate",
                            direction: prev.column === "startDate" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-campaign-start-date"
                        >
                          <div className="flex items-center gap-1">
                            Start Date
                            {campaignSort.column === "startDate" ? (
                              campaignSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setCampaignSort(prev => ({
                            column: "endDate",
                            direction: prev.column === "endDate" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-campaign-end-date"
                        >
                          <div className="flex items-center gap-1">
                            End Date
                            {campaignSort.column === "endDate" ? (
                              campaignSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer select-none hover:bg-muted/50"
                          onClick={() => setCampaignSort(prev => ({
                            column: "salesperson",
                            direction: prev.column === "salesperson" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                          data-testid="sort-campaign-salesperson"
                        >
                          <div className="flex items-center gap-1">
                            Salesperson
                            {campaignSort.column === "salesperson" ? (
                              campaignSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="w-10 text-center text-xs">Flyer</TableHead>
                        <TableHead className="w-10 text-center text-xs">Send</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCampaigns.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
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
                              entityData={{ status: campaign.status, flagged: campaign.flagged }}
                              onViewDetails={() => openCampaignDetails(campaign.id)}
                              onEdit={() => openCampaignEdit(campaign.id)}
                              onDelete={() => openCampaignDelete(campaign)}
                              onSendMessage={() => setComposerState({ open: true, contactId: null, organizationId: null, campaignId: campaign.id, templateName: null })}
                              onAddOrder={() => handleAddOrder(campaign.id)}
                              onScheduleDelivery={() => handleScheduleDelivery(campaign.id)}
                              onViewCalendar={() => setLocation("/schedule?view=calendar")}
                              onViewTimeline={() => setLocation("/schedule?view=timeline")}
                              onToggleFlag={() => toggleCampaignFlagMutation.mutate({ campaignId: campaign.id, flagged: !!campaign.flagged })}
                              onEditContact={campaign.contactId ? () => openLeadEdit(campaign.contactId!) : undefined}
                            >
                              <TableRow 
                                className={`cursor-pointer hover:bg-muted/50 ${!campaign.isActive ? 'opacity-50' : ''}`}
                                onClick={() => openCampaignDetails(campaign.id)}
                                data-testid={`campaign-row-${campaign.id}`}
                              >
                                <TableCell onClick={(e) => e.stopPropagation()}>
                                  <Checkbox
                                    checked={selectedCampaigns.has(campaign.id)}
                                    disabled={!campaign.isActive}
                                    onCheckedChange={(checked) => {
                                      setSelectedCampaigns(prev => {
                                        const newSet = new Set(prev);
                                        if (checked) {
                                          newSet.add(campaign.id);
                                        } else {
                                          newSet.delete(campaign.id);
                                        }
                                        return newSet;
                                      });
                                    }}
                                    data-testid={`select-campaign-${campaign.id}`}
                                  />
                                </TableCell>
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
                                  {campaign.startDate ? (
                                    <span className="text-sm">
                                      {new Date(campaign.startDate).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {campaign.endDate ? (
                                    <span className="text-sm">
                                      {new Date(campaign.endDate).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                                <TableCell onClick={(e) => e.stopPropagation()}>
                                  <Select
                                    value={campaign.salespersonId || "none"}
                                    onValueChange={(value) => {
                                      updateCampaignSalespersonMutation.mutate({
                                        campaignId: campaign.id,
                                        salespersonId: value === "none" ? null : value,
                                      });
                                    }}
                                  >
                                    <SelectTrigger 
                                      className="h-8 w-[140px] text-xs"
                                      data-testid={`select-campaign-salesperson-${campaign.id}`}
                                    >
                                      <SelectValue placeholder="Unassigned" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="none">Unassigned</SelectItem>
                                      {salespeople.filter(sp => sp.isActive).map((sp) => (
                                        <SelectItem key={sp.id} value={sp.id}>
                                          {sp.firstName} {sp.lastName}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="w-10 text-center" onClick={(e) => e.stopPropagation()}>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className={`h-7 w-7 ${sentFlyerCampaigns.has(campaign.id) ? "text-green-600 dark:text-green-400" : ""}`}
                                    onClick={() => sendFlyerWebhookMutation.mutate(campaign.id)}
                                    disabled={sendFlyerWebhookMutation.isPending}
                                    title={sentFlyerCampaigns.has(campaign.id) ? "Flyer data sent - click to resend" : "Send flyer data to Make.com"}
                                    data-testid={`button-table-flyer-campaign-${campaign.id}`}
                                  >
                                    <FileSpreadsheet className="h-3.5 w-3.5" />
                                  </Button>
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
                                      campaignId: campaign.id,
                                      templateName: null 
                                    })}
                                    title="Send message"
                                    data-testid={`button-table-message-campaign-${campaign.id}`}
                                  >
                                    <MessageSquare className="h-3.5 w-3.5" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            </EntityContextMenu>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                  </Card>
                </>
              )}
              </div>
            </TabsContent>

            {/* Orders Tab Content */}
            <TabsContent value="orders" className="space-y-4 animate-fade-in">
              {/* Interactive status filter legend */}
              <StatusLegend
                title="Order status guide"
                helper="Click to filter by status. Orders follow campaign stages."
                items={campaignLegendItems}
                selectedStatuses={orderFilters.selectedStatuses.length === 0 ? campaignStatusOrder : orderFilters.selectedStatuses}
                onToggleStatus={(status) => {
                  setOrderFilters(f => {
                    if (f.selectedStatuses.length === 0) {
                      // Currently showing all - deselect this one
                      return { ...f, selectedStatuses: campaignStatusOrder.filter(s => s !== status) };
                    }
                    return {
                      ...f,
                      selectedStatuses: f.selectedStatuses.includes(status)
                        ? f.selectedStatuses.filter(s => s !== status)
                        : [...f.selectedStatuses, status]
                    };
                  });
                }}
              />

              {/* Orders filter bar */}
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <div className="flex flex-wrap gap-2 items-center">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search orders..."
                      value={orderFilters.search}
                      onChange={(e) => setOrderFilters(f => ({ ...f, search: e.target.value }))}
                      className="pl-8 w-48"
                      data-testid="input-order-search"
                    />
                    {orderFilters.search && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1 h-6 w-6"
                        onClick={() => setOrderFilters(f => ({ ...f, search: "" }))}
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
                        data-testid="button-order-status-filter"
                      >
                        <div className="flex items-center gap-2">
                          <Filter className="h-4 w-4" />
                          <span>
                            {orderFilters.selectedStatuses.length === 0 
                              ? "All Statuses" 
                              : orderFilters.selectedStatuses.includes("__none__")
                                ? "None Selected"
                                : `${orderFilters.selectedStatuses.length} Selected`}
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
                              onClick={() => setOrderFilters(f => ({ ...f, selectedStatuses: [] }))}
                              data-testid="button-order-select-all-statuses"
                            >
                              All
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs px-2"
                              onClick={() => setOrderFilters(f => ({ ...f, selectedStatuses: ["__none__"] }))}
                              data-testid="button-order-clear-all-statuses"
                            >
                              None
                            </Button>
                          </div>
                        </div>
                        {campaignStatusOrder.map(status => (
                          <div key={status} className="flex items-center gap-2">
                            <Checkbox
                              id={`order-status-${status}`}
                              checked={orderFilters.selectedStatuses.length === 0 || orderFilters.selectedStatuses.includes(status)}
                              onCheckedChange={(checked) => {
                                setOrderFilters(f => {
                                  if (f.selectedStatuses.length === 0) {
                                    // Currently showing all - deselect this one
                                    return { ...f, selectedStatuses: campaignStatusOrder.filter(s => s !== status) };
                                  }
                                  return {
                                    ...f,
                                    selectedStatuses: checked
                                      ? [...f.selectedStatuses, status]
                                      : f.selectedStatuses.filter(s => s !== status)
                                  };
                                });
                              }}
                              data-testid={`checkbox-order-status-${status}`}
                            />
                            <label
                              htmlFor={`order-status-${status}`}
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
                  <Select
                    value={orderFilters.salespersonId}
                    onValueChange={(value) => setOrderFilters(f => ({ ...f, salespersonId: value }))}
                  >
                    <SelectTrigger className="w-40" data-testid="select-order-salesperson-filter">
                      <SelectValue placeholder="Salesperson" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Salespeople</SelectItem>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {salespeople.filter(sp => sp.isActive).map((sp) => (
                        <SelectItem key={sp.id} value={sp.id}>
                          {sp.firstName} {sp.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <span className="text-sm text-muted-foreground">{sortedOrders.length} orders</span>
              </div>

              {ordersLoading ? (
                <div className="text-center py-12 text-muted-foreground">Loading orders...</div>
              ) : (
                <Card>
                  <Table data-testid="orders-table">
                    <TableHeader>
                      <TableRow>
                        <TableHead 
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => setOrderSort(prev => ({
                            column: "campaign",
                            direction: prev.column === "campaign" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                        >
                          <div className="flex items-center gap-1">
                            Campaign Name
                            {orderSort.column === "campaign" ? (
                              orderSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => setOrderSort(prev => ({
                            column: "organization",
                            direction: prev.column === "organization" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                        >
                          <div className="flex items-center gap-1">
                            Organization
                            {orderSort.column === "organization" ? (
                              orderSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead>Products</TableHead>
                        <TableHead 
                          className="text-right cursor-pointer hover:bg-muted/50"
                          onClick={() => setOrderSort(prev => ({
                            column: "totalItems",
                            direction: prev.column === "totalItems" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                        >
                          <div className="flex items-center justify-end gap-1">
                            Total Items
                            {orderSort.column === "totalItems" ? (
                              orderSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="text-right cursor-pointer hover:bg-muted/50"
                          onClick={() => setOrderSort(prev => ({
                            column: "totalRevenue",
                            direction: prev.column === "totalRevenue" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                        >
                          <div className="flex items-center justify-end gap-1">
                            Total Revenue
                            {orderSort.column === "totalRevenue" ? (
                              orderSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => setOrderSort(prev => ({
                            column: "deliveryDate",
                            direction: prev.column === "deliveryDate" && prev.direction === "asc" ? "desc" : "asc"
                          }))}
                        >
                          <div className="flex items-center gap-1">
                            Delivery Date
                            {orderSort.column === "deliveryDate" ? (
                              orderSort.direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                        <TableHead className="w-10 text-center">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedOrders.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                            No campaigns with orders found
                          </TableCell>
                        </TableRow>
                      ) : (
                        sortedOrders.map((campaign) => (
                            <TableRow 
                              key={campaign.id}
                              className="cursor-pointer hover:bg-muted/50"
                              onClick={() => openCampaignDetails(campaign.id)}
                              data-testid={`order-row-${campaign.id}`}
                            >
                              <TableCell>
                                <div>
                                  <p className="font-medium">{campaign.name}</p>
                                  <Badge className={`text-white text-xs ${campaignStatusColors[campaign.status] || 'bg-gray-500'}`}>
                                    {campaignStatusLabels[campaign.status] || campaign.status}
                                  </Badge>
                                </div>
                              </TableCell>
                              <TableCell>
                                <p className="font-medium">{campaign.organizationName}</p>
                                <p className="text-xs text-muted-foreground">{campaign.groupCount} group{campaign.groupCount !== 1 ? 's' : ''}</p>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1 max-w-[200px]">
                                  {Object.entries(campaign.productTotals || {}).map(([productId, quantity]) => {
                                    const product = campaignsWithOrdersData.products?.find(p => p.id === productId);
                                    return (
                                      <Badge 
                                        key={productId} 
                                        variant="outline" 
                                        className="text-xs"
                                        title={product?.name || productId}
                                      >
                                        {product?.name?.substring(0, 10) || productId}: {quantity}
                                      </Badge>
                                    );
                                  })}
                                  {Object.keys(campaign.productTotals || {}).length === 0 && (
                                    <span className="text-muted-foreground text-xs">-</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <span className="font-medium">{campaign.totalItems}</span>
                              </TableCell>
                              <TableCell className="text-right">
                                <span className="font-medium text-green-600 dark:text-green-400">
                                  ${campaign.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </TableCell>
                              <TableCell>
                                {campaign.expectedDeliveryDate ? (
                                  <div className="flex items-center gap-1 text-sm">
                                    <Calendar className="w-3 h-3" />
                                    {new Date(campaign.expectedDeliveryDate).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })}
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </TableCell>
                              <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                                <Link href={`/order-collection/${campaign.id}`}>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    data-testid={`button-view-collection-form-${campaign.id}`}
                                  >
                                    View Form
                                  </Button>
                                </Link>
                              </TableCell>
                            </TableRow>
                          ))
                      )}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </TabsContent>

            {/* Messages Tab Content */}
            <TabsContent value="messages" className="space-y-4 animate-fade-in">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <MessageSquare className="w-5 h-5" />
                      SMS Messages Needing Reply
                    </CardTitle>
                    <div className="flex items-center gap-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1 text-xs"
                        onClick={() => setSmsSortDesc(!smsSortDesc)}
                        data-testid="button-sort-sms-date"
                      >
                        Received
                        <ArrowUpDown className="h-3 w-3" />
                      </Button>
                      <div className="flex items-center gap-2">
                        <Switch
                          id="show-resolved"
                          checked={showResolvedMessages}
                          onCheckedChange={setShowResolvedMessages}
                          data-testid="switch-show-resolved"
                        />
                        <Label htmlFor="show-resolved" className="text-sm text-muted-foreground cursor-pointer">
                          Show resolved ({smsInboxData?.messages?.filter(m => m.isResolved).length || 0})
                        </Label>
                      </div>
                      <Badge variant={smsNeedsReplyCount > 0 ? "destructive" : "secondary"}>
                        {smsNeedsReplyCount} awaiting response
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {!smsInboxData?.messages?.length ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No incoming messages</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Messages needing reply */}
                      {smsInboxData.messages
                        .filter(msg => msg.needsReply)
                        .sort((a, b) => {
                          const dateA = new Date(a.createdAt).getTime();
                          const dateB = new Date(b.createdAt).getTime();
                          return smsSortDesc ? dateB - dateA : dateA - dateB;
                        })
                        .map((message) => (
                          <div 
                            key={message.id}
                            className={`p-4 border rounded-md hover-elevate cursor-pointer transition-opacity duration-500 ${
                              resolvingMessageIds.has(message.id) ? 'opacity-0' : 'opacity-100'
                            } ${!message.contactId ? 'border-amber-500/50 bg-amber-50/30 dark:bg-amber-950/20' : ''}`}
                            data-testid={`sms-message-${message.id}`}
                            onClick={() => {
                              if (message.contactId) {
                                setDrawerState({
                                  open: true,
                                  entityType: "lead",
                                  entityId: message.contactId,
                                  initialTab: "sms"
                                });
                              }
                            }}
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className={`font-medium ${!message.contactId ? 'text-amber-700 dark:text-amber-400' : ''}`}>
                                    {message.contactId 
                                      ? `${message.contactFirstName} ${message.contactLastName}`
                                      : "Unknown Sender"
                                    }
                                  </span>
                                  {message.organizationName && (
                                    <span className="text-sm text-muted-foreground">
                                      ({message.organizationName})
                                    </span>
                                  )}
                                  {!message.contactId && (
                                    <Badge variant="outline" className="text-xs border-amber-500 text-amber-700 dark:text-amber-400">
                                      Unlinked
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground mb-2 truncate">
                                  {message.contactPhone || message.fromPhoneNumber || "Unknown"}
                                </p>
                                <p className="text-sm">{message.content}</p>
                              </div>
                              <div className="flex flex-col items-end gap-2">
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {new Date(message.createdAt).toLocaleDateString()} {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <Badge variant="destructive" className="text-xs">
                                  Needs Reply
                                </Badge>
                                {!message.contactId && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="gap-1 text-xs"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (message.fromPhoneNumber) {
                                          handleOpenOrphanReplyWithCreate(message.fromPhoneNumber, message.id);
                                        }
                                      }}
                                      data-testid={`button-reply-orphan-${message.id}`}
                                    >
                                      <MessageSquare className="w-3 h-3" />
                                      Reply
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="gap-1 text-xs border-amber-500 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenLinkDialog(message.id, message.fromPhoneNumber);
                                      }}
                                      data-testid={`button-link-${message.id}`}
                                    >
                                      <LinkIcon className="w-3 h-3" />
                                      Link to Contact
                                    </Button>
                                  </>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleResolveMessage(message.id, true);
                                  }}
                                  disabled={resolvingMessageIds.has(message.id)}
                                  data-testid={`button-resolve-${message.id}`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  Resolve
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      
                      {smsInboxData.messages.filter(msg => msg.needsReply).length === 0 && !showResolvedMessages && (
                        <div className="text-center py-8 text-muted-foreground">
                          <CheckCircle2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                          <p>All messages have been handled</p>
                        </div>
                      )}

                      {/* Resolved messages section */}
                      {showResolvedMessages && smsInboxData.messages.filter(m => m.isResolved).length > 0 && (
                        <>
                          <div className="border-t pt-4 mt-4">
                            <h4 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4" />
                              Resolved Messages
                            </h4>
                          </div>
                          {smsInboxData.messages
                            .filter(msg => msg.isResolved)
                            .sort((a, b) => {
                              const dateA = new Date(a.createdAt).getTime();
                              const dateB = new Date(b.createdAt).getTime();
                              return smsSortDesc ? dateB - dateA : dateA - dateB;
                            })
                            .map((message) => (
                              <div 
                                key={message.id}
                                className={`p-4 border rounded-md bg-muted/30 cursor-pointer hover-elevate transition-opacity duration-500 ${
                                  resolvingMessageIds.has(message.id) ? 'opacity-0' : 'opacity-100'
                                }`}
                                data-testid={`sms-message-resolved-${message.id}`}
                                onClick={() => {
                                  if (message.contactId) {
                                    setDrawerState({
                                      open: true,
                                      entityType: "lead",
                                      entityId: message.contactId,
                                      initialTab: "sms"
                                    });
                                  }
                                }}
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="font-medium text-muted-foreground">
                                        {message.contactFirstName} {message.contactLastName}
                                      </span>
                                      {message.organizationName && (
                                        <span className="text-sm text-muted-foreground">
                                          ({message.organizationName})
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-sm text-muted-foreground mb-2 truncate">
                                      {message.contactPhone}
                                    </p>
                                    <p className="text-sm text-muted-foreground">{message.content}</p>
                                  </div>
                                  <div className="flex flex-col items-end gap-2">
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                                      {new Date(message.createdAt).toLocaleDateString()} {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    <Badge variant="secondary" className="text-xs">
                                      Resolved
                                    </Badge>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="gap-1 text-xs"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleResolveMessage(message.id, false);
                                      }}
                                      disabled={resolvingMessageIds.has(message.id)}
                                      data-testid={`button-reopen-${message.id}`}
                                    >
                                      <ArchiveRestore className="w-3 h-3" />
                                      Reopen
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            ))}
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Emails Tab Content */}
            <TabsContent value="emails" className="space-y-4 animate-fade-in">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Mail className="w-5 h-5" />
                      Emails Needing Reply
                    </CardTitle>
                    <div className="flex items-center gap-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1 text-xs"
                        onClick={() => setEmailSortDesc(!emailSortDesc)}
                        data-testid="button-sort-email-date"
                      >
                        Received
                        <ArrowUpDown className="h-3 w-3" />
                      </Button>
                      <div className="flex items-center gap-2">
                        <Switch
                          id="show-resolved-emails"
                          checked={showResolvedEmails}
                          onCheckedChange={setShowResolvedEmails}
                          data-testid="switch-show-resolved-emails"
                        />
                        <Label htmlFor="show-resolved-emails" className="text-sm text-muted-foreground cursor-pointer">
                          Show resolved ({emailInboxData?.messages?.filter(m => m.isResolved).length || 0})
                        </Label>
                      </div>
                      <Badge variant={emailNeedsReplyCount > 0 ? "destructive" : "secondary"}>
                        {emailNeedsReplyCount} awaiting response
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {!emailInboxData?.messages?.length ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Mail className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No incoming emails</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Emails needing reply */}
                      {emailInboxData.messages
                        .filter(msg => msg.needsReply)
                        .sort((a, b) => {
                          const dateA = new Date(a.date).getTime();
                          const dateB = new Date(b.date).getTime();
                          return emailSortDesc ? dateB - dateA : dateA - dateB;
                        })
                        .map((email) => (
                          <div 
                            key={email.id}
                            className={`p-4 border rounded-md hover-elevate transition-opacity duration-500 ${
                              resolvingEmailIds.has(email.id) ? 'opacity-0' : 'opacity-100'
                            } ${!email.contactId ? 'border-amber-500/50 bg-amber-50/30 dark:bg-amber-950/20' : 'cursor-pointer'}`}
                            data-testid={`email-message-${email.id}`}
                            onClick={() => {
                              if (email.contactId) {
                                setDrawerState({
                                  open: true,
                                  entityType: "lead",
                                  entityId: email.contactId,
                                  initialTab: "email"
                                });
                              }
                            }}
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className={`font-medium ${!email.contactId ? 'text-amber-700 dark:text-amber-400' : ''}`}>
                                    {email.contactId 
                                      ? `${email.contactFirstName} ${email.contactLastName}`
                                      : "Unknown Sender"
                                    }
                                  </span>
                                  {email.organizationName && (
                                    <span className="text-sm text-muted-foreground">
                                      ({email.organizationName})
                                    </span>
                                  )}
                                  {!email.contactId && (
                                    <Badge variant="outline" className="text-xs border-amber-500 text-amber-700 dark:text-amber-400">
                                      Unlinked
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground mb-1 truncate">
                                  {email.fromEmail}
                                </p>
                                <p className="text-sm font-medium mb-1">{email.subject}</p>
                                <p className="text-sm text-muted-foreground truncate">{email.snippet}</p>
                              </div>
                              <div className="flex flex-col items-end gap-2">
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {new Date(email.date).toLocaleDateString()} {new Date(email.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <Badge variant="destructive" className="text-xs">
                                  Needs Reply
                                </Badge>
                                {!email.contactId && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="gap-1 text-xs"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (email.fromEmail) {
                                          handleOpenOrphanEmailReplyWithCreate(email.fromEmail, email.subject, email.id);
                                        }
                                      }}
                                      data-testid={`button-reply-orphan-email-${email.id}`}
                                    >
                                      <Mail className="w-3 h-3" />
                                      Reply
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="gap-1 text-xs border-amber-500 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenEmailLinkDialog(email.id, email.fromEmail);
                                      }}
                                      data-testid={`button-link-email-${email.id}`}
                                    >
                                      <LinkIcon className="w-3 h-3" />
                                      Link to Contact
                                    </Button>
                                  </>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleResolveEmail(email.id);
                                  }}
                                  disabled={resolvingEmailIds.has(email.id)}
                                  data-testid={`button-resolve-email-${email.id}`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  Resolve
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      
                      {emailInboxData.messages.filter(msg => msg.needsReply).length === 0 && !showResolvedEmails && (
                        <div className="text-center py-8 text-muted-foreground">
                          <CheckCircle2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                          <p>All emails have been handled</p>
                        </div>
                      )}

                      {/* Resolved emails section */}
                      {showResolvedEmails && emailInboxData.messages.filter(m => m.isResolved).length > 0 && (
                        <>
                          <div className="border-t pt-4 mt-4">
                            <h4 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4" />
                              Resolved Emails
                            </h4>
                          </div>
                          {emailInboxData.messages
                            .filter(msg => msg.isResolved)
                            .sort((a, b) => {
                              const dateA = new Date(a.date).getTime();
                              const dateB = new Date(b.date).getTime();
                              return emailSortDesc ? dateB - dateA : dateA - dateB;
                            })
                            .map((email) => (
                              <div 
                                key={email.id}
                                className={`p-4 border rounded-md bg-muted/30 hover-elevate transition-opacity duration-500 ${
                                  resolvingEmailIds.has(email.id) ? 'opacity-0' : 'opacity-100'
                                } ${email.contactId ? 'cursor-pointer' : ''}`}
                                data-testid={`email-message-resolved-${email.id}`}
                                onClick={() => {
                                  if (email.contactId) {
                                    setDrawerState({
                                      open: true,
                                      entityType: "lead",
                                      entityId: email.contactId,
                                      initialTab: "email"
                                    });
                                  }
                                }}
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="font-medium text-muted-foreground">
                                        {email.contactId 
                                          ? `${email.contactFirstName} ${email.contactLastName}`
                                          : email.from
                                        }
                                      </span>
                                      {email.organizationName && (
                                        <span className="text-sm text-muted-foreground">
                                          ({email.organizationName})
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-sm text-muted-foreground mb-1 truncate">
                                      {email.fromEmail}
                                    </p>
                                    <p className="text-sm font-medium text-muted-foreground mb-1">{email.subject}</p>
                                    <p className="text-sm text-muted-foreground truncate">{email.snippet}</p>
                                  </div>
                                  <div className="flex flex-col items-end gap-2">
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                                      {new Date(email.date).toLocaleDateString()} {new Date(email.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    <Badge variant="secondary" className="text-xs">
                                      Resolved
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                            ))}
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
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
        initialTab={drawerState.initialTab}
        onClose={() => setDrawerState({ ...drawerState, open: false, initialTab: undefined })}
        onEdit={(type, id) => {
          setDrawerState({ ...drawerState, open: false, initialTab: undefined });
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
        onOpenComposer={(contactId, campaignId, organizationId) => {
          setDrawerState({ ...drawerState, open: false, initialTab: undefined });
          setComposerState({
            open: true,
            contactId: contactId || null,
            campaignId: campaignId || null,
            organizationId: organizationId || null,
            templateName: null,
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
            setComposerState({ open: false, contactId: null, organizationId: null, campaignId: null, templateName: null });
          } else {
            setComposerState(s => ({ ...s, open }));
          }
        }}
        preselectedContactId={composerState.contactId}
        preselectedOrganizationId={composerState.organizationId}
        preselectedCampaignId={composerState.campaignId}
        preselectedTemplateName={composerState.templateName}
      />

      {/* Link to Contact Dialog for orphan SMS messages */}
      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Link Message to Contact</DialogTitle>
            <DialogDescription>
              Select a contact to link this message to.
              {linkingMessagePhone && (
                <span className="block mt-1 text-xs">
                  Message from: {linkingMessagePhone}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search contacts by name, phone, or organization..."
                value={contactSearchQuery}
                onChange={(e) => setContactSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-contact-search-link"
              />
            </div>
            <ScrollArea className="h-[300px] border rounded-md">
              <div className="p-2 space-y-1">
                {filteredContactsForLinking.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    {contactSearchQuery ? "No contacts found" : "Type to search contacts"}
                  </div>
                ) : (
                  filteredContactsForLinking.map((contact) => {
                    const normalizedContactPhone = contact.phone?.replace(/\D/g, '').slice(-10);
                    const normalizedMessagePhone = linkingMessagePhone?.replace(/\D/g, '').slice(-10);
                    const isPhoneMatch = normalizedContactPhone && normalizedMessagePhone && 
                      normalizedContactPhone === normalizedMessagePhone;
                    
                    return (
                      <button
                        key={contact.id}
                        className={`w-full text-left p-3 rounded-md hover-elevate transition-colors ${
                          isPhoneMatch ? 'bg-primary/10 border border-primary/30' : 'border border-transparent'
                        }`}
                        onClick={() => handleLinkToContact(contact.id)}
                        disabled={linkSmsMutation.isPending}
                        data-testid={`button-link-contact-${contact.id}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium truncate">
                              {contact.firstName} {contact.lastName}
                              {isPhoneMatch && (
                                <Badge variant="outline" className="ml-2 text-xs">
                                  Phone Match
                                </Badge>
                              )}
                            </div>
                            {contact.organizationName && (
                              <div className="text-sm text-muted-foreground truncate">
                                {contact.organizationName}
                              </div>
                            )}
                            {contact.phone && (
                              <div className="text-xs text-muted-foreground">
                                {contact.phone}
                              </div>
                            )}
                          </div>
                          <LinkIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reply to Orphan SMS Dialog */}
      <Dialog open={orphanReplyDialogOpen} onOpenChange={setOrphanReplyDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Reply to Unknown Sender
            </DialogTitle>
            <DialogDescription>
              Send a reply to this phone number. This could be a potential new customer.
            </DialogDescription>
          </DialogHeader>
          {/* Phone and Create New Contact Row */}
          <div className="flex items-center justify-between gap-2 py-2 border-b">
            <div className="text-sm">
              Phone: <span className="font-medium">{orphanReplyPhone}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => setShowCreateContactForm(!showCreateContactForm)}
              data-testid="button-toggle-create-contact"
            >
              {showCreateContactForm ? <ChevronUp className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              Create New Contact
            </Button>
          </div>
          {/* Create Contact Form (expandable) */}
          {showCreateContactForm && (
            <div className="space-y-3 p-3 bg-muted/50 rounded-md">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">First Name *</Label>
                  <Input
                    placeholder="First name"
                    value={newContactFirstName}
                    onChange={(e) => setNewContactFirstName(e.target.value)}
                    data-testid="input-new-contact-first-name"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Last Name *</Label>
                  <Input
                    placeholder="Last name"
                    value={newContactLastName}
                    onChange={(e) => setNewContactLastName(e.target.value)}
                    data-testid="input-new-contact-last-name"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Email (optional)</Label>
                <Input
                  type="email"
                  placeholder="Email address"
                  value={newContactEmail}
                  onChange={(e) => setNewContactEmail(e.target.value)}
                  data-testid="input-new-contact-email"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Organization (optional)</Label>
                <Input
                  placeholder="Organization name"
                  value={newContactOrganization}
                  onChange={(e) => setNewContactOrganization(e.target.value)}
                  data-testid="input-new-contact-organization"
                />
              </div>
              <Button
                size="sm"
                onClick={handleCreateContactFromOrphan}
                disabled={!newContactFirstName.trim() || !newContactLastName.trim() || createContactFromOrphanMutation.isPending}
                className="w-full"
                data-testid="button-create-contact-from-orphan"
              >
                {createContactFromOrphanMutation.isPending ? (
                  <>Creating...</>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-1" />
                    Create Contact & Link Message
                  </>
                )}
              </Button>
            </div>
          )}
          <div className="space-y-4">
            {/* SMS Template Selector */}
            {smsTemplates.length > 0 && (
              <div>
                <Label className="text-sm font-medium mb-1.5 block">Use Template</Label>
                <Select value={orphanReplyTemplateId} onValueChange={handleOrphanTemplateSelect}>
                  <SelectTrigger data-testid="select-orphan-template">
                    <SelectValue placeholder="Select a template..." />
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
            )}
            <div>
              <Textarea
                placeholder="Type your message..."
                value={orphanReplyMessage}
                onChange={(e) => setOrphanReplyMessage(e.target.value)}
                rows={4}
                className="resize-none"
                data-testid="input-orphan-reply-message"
              />
              <div className="mt-1 text-right text-xs text-muted-foreground">
                {orphanReplyMessage.length} / 160 characters
                {orphanReplyMessage.length > 160 && (
                  <span className="text-amber-500 ml-1">
                    ({Math.ceil(orphanReplyMessage.length / 160)} segments)
                  </span>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setOrphanReplyDialogOpen(false)}
                data-testid="button-cancel-orphan-reply"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSendOrphanReply}
                disabled={!orphanReplyMessage.trim() || sendOrphanReplyMutation.isPending}
                data-testid="button-send-orphan-reply"
              >
                {sendOrphanReplyMutation.isPending ? (
                  <>Sending...</>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-1" />
                    Send Reply
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Link Email to Contact Dialog */}
      <Dialog open={emailLinkDialogOpen} onOpenChange={setEmailLinkDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Link Email to Contact</DialogTitle>
            <DialogDescription>
              Select a contact to link this email to.
              {linkingEmailAddress && (
                <span className="block mt-1 text-xs">
                  Email from: {linkingEmailAddress}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search contacts by name, email, or organization..."
                value={emailContactSearchQuery}
                onChange={(e) => setEmailContactSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-email-contact-search-link"
              />
            </div>
            <ScrollArea className="h-[300px] border rounded-md">
              <div className="p-2 space-y-1">
                {filteredContactsForEmailLinking.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    {emailContactSearchQuery ? "No contacts found" : "Type to search contacts"}
                  </div>
                ) : (
                  filteredContactsForEmailLinking.map((contact) => {
                    const normalizedContactEmail = contact.email?.toLowerCase();
                    const normalizedMessageEmail = linkingEmailAddress?.toLowerCase();
                    const isEmailMatch = normalizedContactEmail && normalizedMessageEmail && 
                      normalizedContactEmail === normalizedMessageEmail;
                    
                    return (
                      <button
                        key={contact.id}
                        className={`w-full text-left p-3 rounded-md hover-elevate transition-colors ${
                          isEmailMatch ? 'bg-primary/10 border border-primary/30' : 'border border-transparent'
                        }`}
                        onClick={() => handleLinkEmail(contact.id)}
                        disabled={linkEmailMutation.isPending}
                        data-testid={`button-link-email-contact-${contact.id}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium truncate">
                              {contact.firstName} {contact.lastName}
                              {isEmailMatch && (
                                <Badge variant="outline" className="ml-2 text-xs">
                                  Email Match
                                </Badge>
                              )}
                            </div>
                            {contact.organizationName && (
                              <div className="text-sm text-muted-foreground truncate">
                                {contact.organizationName}
                              </div>
                            )}
                            {contact.email && (
                              <div className="text-xs text-muted-foreground">
                                {contact.email}
                              </div>
                            )}
                          </div>
                          <LinkIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reply to Orphan Email Dialog */}
      <Dialog open={orphanEmailReplyDialogOpen} onOpenChange={setOrphanEmailReplyDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Reply to Unknown Sender
            </DialogTitle>
            <DialogDescription>
              Send a reply to this email address. This could be a potential new customer.
            </DialogDescription>
          </DialogHeader>
          {/* Email and Create New Contact Row */}
          <div className="flex items-center justify-between gap-2 py-2 border-b">
            <div className="text-sm truncate">
              To: <span className="font-medium">{orphanEmailAddress}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-1 shrink-0"
              onClick={() => setShowCreateEmailContactForm(!showCreateEmailContactForm)}
              data-testid="button-toggle-create-email-contact"
            >
              {showCreateEmailContactForm ? <ChevronUp className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              Create New Contact
            </Button>
          </div>
          {/* Create Contact Form (expandable) */}
          {showCreateEmailContactForm && (
            <div className="space-y-3 p-3 bg-muted/50 rounded-md">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">First Name *</Label>
                  <Input
                    placeholder="First name"
                    value={newEmailContactFirstName}
                    onChange={(e) => setNewEmailContactFirstName(e.target.value)}
                    data-testid="input-new-email-contact-first-name"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Last Name *</Label>
                  <Input
                    placeholder="Last name"
                    value={newEmailContactLastName}
                    onChange={(e) => setNewEmailContactLastName(e.target.value)}
                    data-testid="input-new-email-contact-last-name"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Email *</Label>
                <Input
                  type="email"
                  placeholder="Email address"
                  value={newEmailContactEmail}
                  onChange={(e) => setNewEmailContactEmail(e.target.value)}
                  data-testid="input-new-email-contact-email"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Organization (optional)</Label>
                <Input
                  placeholder="Organization name"
                  value={newEmailContactOrganization}
                  onChange={(e) => setNewEmailContactOrganization(e.target.value)}
                  data-testid="input-new-email-contact-organization"
                />
              </div>
              <Button
                size="sm"
                onClick={handleCreateEmailContactAndLink}
                disabled={!newEmailContactFirstName.trim() || !newEmailContactLastName.trim() || !newEmailContactEmail.trim() || createEmailContactFromOrphanMutation.isPending}
                className="w-full"
                data-testid="button-create-email-contact-from-orphan"
              >
                {createEmailContactFromOrphanMutation.isPending ? (
                  <>Creating...</>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-1" />
                    Create Contact & Link Email
                  </>
                )}
              </Button>
            </div>
          )}
          <div className="space-y-4">
            {/* Subject Field */}
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Subject</Label>
              <Input
                placeholder="Email subject"
                value={orphanEmailSubject}
                onChange={(e) => setOrphanEmailSubject(e.target.value)}
                data-testid="input-orphan-email-subject"
              />
            </div>
            {/* Email Template Selector */}
            {emailTemplates.length > 0 && (
              <div>
                <Label className="text-sm font-medium mb-1.5 block">Use Template</Label>
                <Select value={orphanEmailTemplateId} onValueChange={handleOrphanEmailTemplateSelect}>
                  <SelectTrigger data-testid="select-orphan-email-template">
                    <SelectValue placeholder="Select a template..." />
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
              </div>
            )}
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Message</Label>
              <Textarea
                placeholder="Type your message..."
                value={orphanEmailMessage}
                onChange={(e) => setOrphanEmailMessage(e.target.value)}
                rows={6}
                className="resize-none"
                data-testid="input-orphan-email-message"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setOrphanEmailReplyDialogOpen(false)}
                data-testid="button-cancel-orphan-email-reply"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSendOrphanEmailReply}
                disabled={!orphanEmailMessage.trim() || !orphanEmailSubject.trim() || sendOrphanEmailReplyMutation.isPending}
                data-testid="button-send-orphan-email-reply"
              >
                {sendOrphanEmailReplyMutation.isPending ? (
                  <>Sending...</>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-1" />
                    Send Email
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
