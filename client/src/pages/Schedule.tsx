import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useSearch, Link } from "wouter";
import { format, addDays, addBusinessDays } from "date-fns";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { NavHeader } from "@/components/NavHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { 
  Calendar as CalendarIcon, 
  LayoutGrid, 
  Package, 
  Truck,
  Store,
  Clock,
  MapPin,
  User,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Phone,
  X,
  Edit,
  FileText,
  CalendarDays,
  CheckCircle,
  ZoomIn,
  ZoomOut,
  MessageSquare,
  ArrowLeft
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import TimelineChart, { type TimelineMilestone } from "@/components/TimelineChart";
import { UnifiedTimeline } from "@/components/UnifiedTimeline";

import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";

import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface ScheduleOrder {
  id: string;
  orderNumber: string | null;
  status: string;
  subtotal: string | null;
  total: string | null;
  submittedAt: Date | null;
  createdAt: Date | null;
  campaignId: string | null;
  campaignName: string | null;
  organizationId: string | null;
  organizationName: string | null;
  expectedDeliveryDate: Date | null;
  salespersonId: string | null;
}

interface ScheduleDelivery {
  id: string;
  orderId: string | null;
  status: string;
  deliveryType: 'delivery' | 'pickup' | null;
  scheduledDate: Date | null;
  scheduledTimeWindow: string | null;
  deliveryAddress: string | null;
  deliveryCity: string | null;
  deliveryState: string | null;
  driverName: string | null;
  driverPhone: string | null;
  actualDeliveryTime: Date | null;
  signedBy: string | null;
  notes: string | null;
  orderNumber: string | null;
  orderTotal: string | null;
  campaignId: string | null;
  campaignName: string | null;
  organizationName: string | null;
  salespersonId: string | null;
}

interface Salesperson {
  id: string;
  firstName: string;
  lastName: string;
}

interface ScheduleData {
  orders: ScheduleOrder[];
  deliveries: ScheduleDelivery[];
}

// Type for workflow config
interface WorkflowStatus {
  id: string;
  label: string;
  color: string;
  order?: number;
  isTerminal?: boolean;
}

interface WorkflowConfig {
  workflow?: {
    orderStatuses?: WorkflowStatus[];
    deliveryStatuses?: WorkflowStatus[];
  };
}

// Default order statuses (fallback)
const DEFAULT_ORDER_STATUSES = [
  { value: "draft", label: "Draft", bgClass: "bg-slate-400", cssColor: "#94a3b8" },
  { value: "submitted", label: "Submitted", bgClass: "bg-blue-500", cssColor: "#3b82f6" },
  { value: "confirmed", label: "Confirmed", bgClass: "bg-green-500", cssColor: "#22c55e" },
  { value: "cancelled", label: "Cancelled", bgClass: "bg-red-500", cssColor: "#ef4444" },
];

// Default delivery statuses (fallback)
const DEFAULT_DELIVERY_STATUSES = [
  { value: "scheduled", label: "Scheduled", bgClass: "bg-blue-500", cssColor: "#3b82f6" },
  { value: "in_transit", label: "In Transit", bgClass: "bg-orange-500", cssColor: "#f97316" },
  { value: "delivered", label: "Delivered", bgClass: "bg-green-500", cssColor: "#22c55e" },
];

// Helper to convert hex color to Tailwind bg class
function hexToTailwindBg(hex: string): string {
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

// Build status arrays from config
function buildStatusArraysFromConfig(config: WorkflowConfig | undefined) {
  let orderStatuses = [...DEFAULT_ORDER_STATUSES];
  let deliveryStatuses = [...DEFAULT_DELIVERY_STATUSES];

  if (config?.workflow?.orderStatuses) {
    orderStatuses = config.workflow.orderStatuses.map(s => ({
      value: s.id,
      label: s.label,
      bgClass: hexToTailwindBg(s.color),
      cssColor: s.color,
    }));
  }

  if (config?.workflow?.deliveryStatuses) {
    deliveryStatuses = config.workflow.deliveryStatuses.map(s => ({
      value: s.id,
      label: s.label,
      bgClass: hexToTailwindBg(s.color),
      cssColor: s.color,
    }));
  }

  return { orderStatuses, deliveryStatuses };
}

function getStatusBgClass(status: string, type: "order" | "delivery", orderStatuses: typeof DEFAULT_ORDER_STATUSES, deliveryStatuses: typeof DEFAULT_DELIVERY_STATUSES): string {
  const statuses = type === "order" ? orderStatuses : deliveryStatuses;
  const found = statuses.find((s) => s.value === status);
  return found?.bgClass || "bg-gray-500";
}

function getStatusCssColor(status: string, type: "order" | "delivery", orderStatuses: typeof DEFAULT_ORDER_STATUSES, deliveryStatuses: typeof DEFAULT_DELIVERY_STATUSES): string {
  const statuses = type === "order" ? orderStatuses : deliveryStatuses;
  // Normalize status to lowercase for case-insensitive matching
  const normalizedStatus = status?.toLowerCase().replace(/[^a-z_]/g, "_") || "";
  const found = statuses.find((s) => s.value === normalizedStatus);
  return found?.cssColor || "#6b7280";
}

function getStatusLabel(status: string, type: "order" | "delivery", orderStatuses: typeof DEFAULT_ORDER_STATUSES, deliveryStatuses: typeof DEFAULT_DELIVERY_STATUSES): string {
  const statuses = type === "order" ? orderStatuses : deliveryStatuses;
  const found = statuses.find((s) => s.value === status);
  return found?.label || status;
}

// Legend component for status colors
function StatusLegend({ type, statuses, compact = false }: { type: "order" | "delivery"; statuses: typeof DEFAULT_ORDER_STATUSES; compact?: boolean }) {
  return (
    <div className={`flex ${compact ? "flex-wrap gap-2" : "flex-wrap gap-3"}`} data-testid={`legend-${type}`}>
      <span className="text-xs text-muted-foreground font-medium">Legend:</span>
      {statuses.map((status) => (
        <div key={status.value} className="flex items-center gap-1.5">
          <div
            className="w-3 h-3 rounded-sm"
            style={{ backgroundColor: status.cssColor }}
          />
          <span className={`${compact ? "text-xs" : "text-xs"} text-muted-foreground`}>
            {status.label}
          </span>
        </div>
      ))}
    </div>
  );
}

// Prominent legend for delivery types (Delivery vs Pick-up)
function DeliveryTypeLegend() {
  return (
    <div className="flex items-center gap-4 px-3 py-2 rounded-lg bg-muted/50 border" data-testid="legend-delivery-type">
      <span className="text-xs font-semibold text-foreground">Type:</span>
      
      {/* Delivery type */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-1 px-2 py-1 rounded bg-blue-500 text-white">
          <Truck className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">DELIVERY</span>
        </div>
        <span className="text-xs text-muted-foreground">We deliver</span>
      </div>
      
      {/* Pick-up type - very prominent */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-1 px-2 py-1 rounded bg-fuchsia-500 text-white ring-2 ring-fuchsia-300 ring-offset-1">
          <Store className="w-3.5 h-3.5" />
          <span className="text-xs font-bold">PICK-UP</span>
        </div>
        <span className="text-xs text-fuchsia-600 dark:text-fuchsia-400 font-medium">Customer picks up</span>
      </div>
    </div>
  );
}

function SortableDeliveryCard({ 
  delivery, 
  onContextMenu 
}: { 
  delivery: ScheduleDelivery;
  onContextMenu?: (delivery: ScheduleDelivery, e: React.MouseEvent) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: delivery.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(!isExpanded);
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      {...attributes} 
      {...listeners}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(delivery, e);
      }}
    >
      {/* Pickup cards have distinct fuchsia/magenta styling */}
      {delivery.deliveryType === 'pickup' ? (
        <Card 
          className="mb-2 cursor-grab active:cursor-grabbing hover-elevate bg-fuchsia-50 dark:bg-fuchsia-950 border-2 border-fuchsia-400 dark:border-fuchsia-600 ring-2 ring-fuchsia-200 dark:ring-fuchsia-800" 
          data-testid={`kanban-card-delivery-${delivery.id}`}
          onClick={handleClick}
        >
          <CardContent className="p-3">
            {/* Collapsed view: pickup indicator + org name */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-fuchsia-500 text-white">
                  <Store className="w-3 h-3 flex-shrink-0" />
                  <span className="text-xs font-bold">PICK-UP</span>
                </div>
                <span className="font-semibold text-sm truncate text-fuchsia-900 dark:text-fuchsia-100">{delivery.organizationName || "Unknown"}</span>
              </div>
            </div>
            
            {/* Expanded view: full details */}
            {isExpanded && (
              <div className="mt-2 pt-2 border-t border-fuchsia-300 dark:border-fuchsia-700 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Badge variant="outline" className="text-xs border-fuchsia-400 text-fuchsia-700 dark:text-fuchsia-300">
                      {delivery.orderNumber || "N/A"}
                    </Badge>
                  </div>
                  <span className="text-xs text-fuchsia-600 dark:text-fuchsia-400 font-medium">
                    {delivery.orderTotal ? `$${parseFloat(delivery.orderTotal).toFixed(2)}` : ""}
                  </span>
                </div>
                <p className="text-xs text-fuchsia-600 dark:text-fuchsia-400">{delivery.campaignName || ""}</p>
                {delivery.scheduledDate && (
                  <div className="flex items-center gap-1 text-xs text-fuchsia-600 dark:text-fuchsia-400">
                    <Clock className="w-3 h-3" />
                    {format(new Date(delivery.scheduledDate), "MMM d")}
                    {delivery.scheduledTimeWindow && ` - ${delivery.scheduledTimeWindow}`}
                  </div>
                )}
                {delivery.driverName && (
                  <div className="flex items-center gap-1 text-xs text-fuchsia-600 dark:text-fuchsia-400">
                    <User className="w-3 h-3" />
                    {delivery.driverName}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card 
          className="mb-2 cursor-grab active:cursor-grabbing hover-elevate" 
          data-testid={`kanban-card-delivery-${delivery.id}`}
          onClick={handleClick}
        >
          <CardContent className="p-3">
            {/* Collapsed view: org name + city */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Truck className="w-3 h-3 flex-shrink-0 text-muted-foreground" />
                <span className="font-medium text-sm truncate">{delivery.organizationName || "Unknown"}</span>
              </div>
              {delivery.deliveryCity && (
                <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                  {delivery.deliveryCity}, {delivery.deliveryState}
                </span>
              )}
            </div>
            
            {/* Expanded view: full details */}
            {isExpanded && (
              <div className="mt-2 pt-2 border-t space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Badge variant="outline" className="text-xs">
                      {delivery.orderNumber || "N/A"}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {delivery.orderTotal ? `$${parseFloat(delivery.orderTotal).toFixed(2)}` : ""}
                  </span>
                </div>
              <p className="text-xs text-muted-foreground">{delivery.campaignName || ""}</p>
              {delivery.scheduledDate && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  {format(new Date(delivery.scheduledDate), "MMM d")}
                  {delivery.scheduledTimeWindow && ` - ${delivery.scheduledTimeWindow}`}
                </div>
              )}
              {delivery.driverName && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <User className="w-3 h-3" />
                  {delivery.driverName}
                </div>
              )}
            </div>
          )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function SortableOrderCard({ 
  order,
  onContextMenu 
}: { 
  order: ScheduleOrder;
  onContextMenu?: (order: ScheduleOrder, e: React.MouseEvent) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: order.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(!isExpanded);
  };

  // Extract city from campaign or use a placeholder
  const cityDisplay = order.organizationName ? order.organizationName.split(" ").slice(-1)[0] : "";

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      {...attributes} 
      {...listeners}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(order, e);
      }}
    >
      <Card 
        className="mb-2 cursor-grab active:cursor-grabbing hover-elevate" 
        data-testid={`kanban-card-order-${order.id}`}
        onClick={handleClick}
      >
        <CardContent className="p-3">
          {/* Collapsed view: org name + order number */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Package className="w-3 h-3 flex-shrink-0 text-muted-foreground" />
              <span className="font-medium text-sm truncate">{order.organizationName || "Unknown"}</span>
            </div>
            <Badge variant="outline" className="text-xs flex-shrink-0 ml-2">
              {order.orderNumber || "Draft"}
            </Badge>
          </div>
          
          {/* Expanded view: full details */}
          {isExpanded && (
            <div className="mt-2 pt-2 border-t space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{order.campaignName || ""}</span>
                <span className="text-xs text-muted-foreground">
                  {order.total ? `$${parseFloat(order.total).toFixed(2)}` : ""}
                </span>
              </div>
              {order.submittedAt && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  Submitted: {format(new Date(order.submittedAt), "MMM d")}
                </div>
              )}
              {order.expectedDeliveryDate && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Truck className="w-3 h-3" />
                  Delivery: {format(new Date(order.expectedDeliveryDate), "MMM d")}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function KanbanColumn({
  title,
  status,
  items,
  type,
  bgClass,
  onDeliveryContextMenu,
  onOrderContextMenu,
}: {
  title: string;
  status: string;
  items: (ScheduleOrder | ScheduleDelivery)[];
  type: "orders" | "deliveries";
  bgClass: string;
  onDeliveryContextMenu?: (delivery: ScheduleDelivery, e: React.MouseEvent) => void;
  onOrderContextMenu?: (order: ScheduleOrder, e: React.MouseEvent) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: status,
  });

  return (
    <div className="flex flex-col min-w-[280px] max-w-[320px]" data-testid={`kanban-column-${status}`}>
      <div className={`flex items-center gap-2 p-3 rounded-t-lg ${bgClass}`}>
        <span className="text-white font-medium">{title}</span>
        <Badge variant="secondary" className="bg-white/20 text-white">
          {items.length}
        </Badge>
      </div>
      <div 
        ref={setNodeRef}
        className={`flex-1 rounded-b-lg p-2 min-h-[400px] max-h-[calc(100vh-280px)] overflow-y-auto transition-colors ${
          isOver ? "bg-muted/50 ring-2 ring-primary" : "bg-muted/30"
        }`}
      >
        <SortableContext
          items={items.map((item) => item.id)}
          strategy={verticalListSortingStrategy}
        >
          {items.map((item) =>
            type === "orders" ? (
              <SortableOrderCard 
                key={item.id} 
                order={item as ScheduleOrder} 
                onContextMenu={onOrderContextMenu}
              />
            ) : (
              <SortableDeliveryCard 
                key={item.id} 
                delivery={item as ScheduleDelivery} 
                onContextMenu={onDeliveryContextMenu}
              />
            )
          )}
        </SortableContext>
        {items.length === 0 && (
          <div className="flex items-center justify-center h-20 text-muted-foreground text-sm">
            Drop here
          </div>
        )}
      </div>
    </div>
  );
}

interface LeadTimeMilestoneData {
  id: string;
  milestoneType: string;
  customLabel: string | null;
  offsetDays: number;
  useBusinessDays: boolean;
  color: string;
  sortOrder: number;
  isRequired: boolean;
}

interface LeadTimeTemplateData {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  milestones: LeadTimeMilestoneData[];
}

const MILESTONE_TYPE_LABELS: Record<string, string> = {
  campaign_start: "Campaign Start",
  order_deadline: "Order Deadline",
  payment_due: "Payment Due",
  final_order_due: "Final Order Due",
  production_start: "Production Start",
  production_complete: "Production Complete",
  delivery_scheduled: "Delivery Scheduled",
  delivery_date: "Delivery Date",
  followup_due: "Follow-up Due",
  custom: "Custom",
};

export default function Schedule() {
  const { toast } = useToast();
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const urlView = searchParams.get("view");
  
  const [view, setView] = useState<"calendar" | "kanban" | "timeline">(() => {
    if (urlView === "calendar" || urlView === "kanban" || urlView === "timeline") {
      return urlView;
    }
    return "calendar";
  });
  const [kanbanType, setKanbanType] = useState<"orders" | "deliveries">("deliveries");
  const [activeItem, setActiveItem] = useState<ScheduleOrder | ScheduleDelivery | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [selectedDelivery, setSelectedDelivery] = useState<ScheduleDelivery | null>(null);
  const [rescheduleDialogOpen, setRescheduleDialogOpen] = useState(false);
  const [rescheduleDeliveryData, setRescheduleDeliveryData] = useState<ScheduleDelivery | null>(null);
  const [newDeliveryDate, setNewDeliveryDate] = useState<string>("");
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [contextMenuPosition, setContextMenuPosition] = useState({ x: 0, y: 0 });
  const [contextMenuDelivery, setContextMenuDelivery] = useState<ScheduleDelivery | null>(null);
  const [contextMenuOrder, setContextMenuOrder] = useState<ScheduleOrder | null>(null);
  
  // Log entry dialog state
  const [logEntryDialogOpen, setLogEntryDialogOpen] = useState(false);
  const [logEntryDelivery, setLogEntryDelivery] = useState<ScheduleDelivery | null>(null);
  const [logEntryMessage, setLogEntryMessage] = useState("");
  
  // Calendar custom controls
  const calendarRef = useRef<FullCalendar>(null);
  const [calendarTitle, setCalendarTitle] = useState("");
  const [calendarViewMode, setCalendarViewMode] = useState<"month" | "week">("month");
  
  // Salesperson filter state
  const [selectedSalespersonId, setSelectedSalespersonId] = useState<string>("all");

  // Update view when URL changes
  useEffect(() => {
    if (urlView === "calendar" || urlView === "kanban" || urlView === "timeline") {
      setView(urlView);
    }
  }, [urlView]);

  const { data: scheduleData, isLoading } = useQuery<ScheduleData>({
    queryKey: ["/api/schedule"],
  });

  const { data: allTemplates } = useQuery<LeadTimeTemplateData[]>({
    queryKey: ["/api/lead-time-templates"],
    retry: false,
  });
  
  // Fetch salespeople for filter dropdown
  const { data: salespeople = [] } = useQuery<Salesperson[]>({
    queryKey: ["/api/salespeople/active"],
  });
  
  // Fetch application configuration (workflow statuses)
  const { data: workflowConfig } = useQuery<WorkflowConfig>({
    queryKey: ['/api/config'],
  });
  
  // Build status arrays from config
  const { orderStatuses, deliveryStatuses } = useMemo(() => 
    buildStatusArraysFromConfig(workflowConfig), 
    [workflowConfig]
  );
  
  // Filter schedule data by selected salesperson
  const filteredScheduleData = useMemo(() => {
    if (!scheduleData) return { orders: [], deliveries: [] };
    
    // "all" means no filter
    if (!selectedSalespersonId || selectedSalespersonId === "all") {
      return scheduleData;
    }
    
    const filteredOrders = scheduleData.orders.filter(
      order => order.salespersonId === selectedSalespersonId
    );
    const filteredDeliveries = scheduleData.deliveries.filter(
      delivery => delivery.salespersonId === selectedSalespersonId
    );
    
    return { orders: filteredOrders, deliveries: filteredDeliveries };
  }, [scheduleData, selectedSalespersonId]);
  
  // Use default template if exists, otherwise fall back to first available template
  const activeTemplate = allTemplates?.find(t => t.isDefault) || allTemplates?.[0];

  const rescheduleDeliveryMutation = useMutation({
    mutationFn: async ({ id, scheduledDate, scheduledTimeWindow }: { id: string; scheduledDate: string; scheduledTimeWindow?: string }) => {
      return apiRequest("PUT", `/api/schedule/delivery/${id}/reschedule`, { scheduledDate, scheduledTimeWindow });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule"] });
      toast({ title: "Delivery rescheduled", description: "The delivery date has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to reschedule delivery.", variant: "destructive" });
    },
  });

  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest("PUT", `/api/schedule/order/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule"] });
      toast({ title: "Order updated", description: "The order status has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update order status.", variant: "destructive" });
    },
  });

  const updateDeliveryStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest("PUT", `/api/schedule/delivery/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule"] });
      toast({ title: "Delivery updated", description: "The delivery status has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update delivery status", variant: "destructive" });
    },
  });

  const updateDeliveryTypeMutation = useMutation({
    mutationFn: async ({ id, deliveryType }: { id: string; deliveryType: 'delivery' | 'pickup' }) => {
      return apiRequest("PUT", `/api/schedule/delivery/${id}/type`, { deliveryType });
    },
    onSuccess: (_, { deliveryType }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule"] });
      setSelectedDelivery(prev => prev ? { ...prev, deliveryType } : null);
      toast({ 
        title: deliveryType === 'pickup' ? "Changed to Pick-up" : "Changed to Delivery", 
        description: `This order is now marked as a ${deliveryType === 'pickup' ? 'pick-up' : 'delivery'}.`
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update delivery status.", variant: "destructive" });
    },
  });

  const addLogEntryMutation = useMutation({
    mutationFn: async ({ campaignId, message }: { campaignId: string; message: string }) => {
      return apiRequest("POST", "/api/communications", {
        campaignId,
        type: "note",
        subject: "Calendar Log Entry",
        content: message,
        status: "sent",
        sentAt: new Date().toISOString(),
      });
    },
    onSuccess: () => {
      toast({ title: "Log entry added", description: "Your note has been added to the campaign log." });
      setLogEntryDialogOpen(false);
      setLogEntryMessage("");
      setLogEntryDelivery(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add log entry.", variant: "destructive" });
    },
  });

  const updateCampaignSalespersonMutation = useMutation({
    mutationFn: async ({ campaignId, salespersonId }: { campaignId: string; salespersonId: string | null }) => {
      return apiRequest("PUT", `/api/campaigns/${campaignId}`, { salespersonId });
    },
    onSuccess: (_, { salespersonId }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule"] });
      setSelectedDelivery(prev => prev ? { ...prev, salespersonId } : null);
      toast({ 
        title: "Salesperson Updated", 
        description: salespersonId ? "The salesperson has been reassigned." : "Salesperson removed."
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update salesperson.", variant: "destructive" });
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const calendarEvents = useMemo(() => {
    if (!filteredScheduleData) return [];
    
    const events: Array<{
      id: string;
      title: string;
      start: Date;
      end?: Date;
      backgroundColor: string;
      borderColor: string;
      extendedProps: { type: "order" | "delivery"; data: ScheduleOrder | ScheduleDelivery };
    }> = [];

    // Only show deliveries on calendar to avoid duplication with orders
    // Deliveries represent the actual scheduled delivery dates
    filteredScheduleData.deliveries.forEach((delivery) => {
      if (delivery.scheduledDate) {
        events.push({
          id: `delivery-${delivery.id}`,
          title: `${delivery.organizationName || "Delivery"} - ${delivery.orderNumber || ""}`,
          start: new Date(delivery.scheduledDate),
          backgroundColor: getStatusCssColor(delivery.status, "delivery", orderStatuses, deliveryStatuses),
          borderColor: getStatusCssColor(delivery.status, "delivery", orderStatuses, deliveryStatuses),
          extendedProps: { type: "delivery", data: delivery },
        });
      }
    });

    return events;
  }, [filteredScheduleData, orderStatuses, deliveryStatuses]);

  const handleEventDrop = (info: any) => {
    const { event, view } = info;
    let newDate = event.start;
    const id = event.id.split("-").slice(1).join("-");
    const type = event.id.split("-")[0];

    if (type === "delivery") {
      let scheduledTimeWindow: string | undefined;
      
      if (view.type === "timeGridWeek") {
        // In week view, use the dropped time
        const startTime = format(newDate, "h:mm a");
        const endDate = new Date(newDate.getTime() + 60 * 60 * 1000); // 1 hour later
        const endTime = format(endDate, "h:mm a");
        scheduledTimeWindow = `${startTime} - ${endTime}`;
      } else {
        // In month view (dayGridMonth), default to 6:00 AM
        newDate = new Date(newDate);
        newDate.setHours(6, 0, 0, 0);
        scheduledTimeWindow = "6:00 AM - 7:00 AM";
      }
      
      rescheduleDeliveryMutation.mutate({
        id,
        scheduledDate: newDate.toISOString(),
        scheduledTimeWindow,
      });
    }
  };

  const handleEventClick = (info: any) => {
    const { event } = info;
    const eventData = event.extendedProps;
    if (eventData?.type === "delivery" && eventData?.data) {
      setSelectedDelivery(eventData.data as ScheduleDelivery);
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const item = kanbanType === "orders"
      ? filteredScheduleData?.orders.find((o) => o.id === active.id)
      : filteredScheduleData?.deliveries.find((d) => d.id === active.id);
    setActiveItem(item || null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveItem(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const statuses = kanbanType === "orders" ? orderStatuses : deliveryStatuses;
    const overStatus = statuses.find((s) => {
      const items = kanbanType === "orders"
        ? filteredScheduleData?.orders.filter((o) => o.status === s.value) || []
        : filteredScheduleData?.deliveries.filter((d) => d.status === s.value) || [];
      return items.some((item) => item.id === overId) || s.value === overId;
    });

    if (!overStatus) return;

    const currentItem = kanbanType === "orders"
      ? filteredScheduleData?.orders.find((o) => o.id === activeId)
      : filteredScheduleData?.deliveries.find((d) => d.id === activeId);

    if (!currentItem || currentItem.status === overStatus.value) return;

    if (kanbanType === "orders") {
      updateOrderStatusMutation.mutate({ id: activeId, status: overStatus.value });
    } else {
      updateDeliveryStatusMutation.mutate({ id: activeId, status: overStatus.value });
    }
  };

  const ordersByStatus = useMemo(() => {
    if (!filteredScheduleData) return {};
    const grouped: Record<string, ScheduleOrder[]> = {};
    orderStatuses.forEach((s) => {
      grouped[s.value] = filteredScheduleData.orders.filter((o) => o.status === s.value);
    });
    return grouped;
  }, [filteredScheduleData, orderStatuses]);

  const deliveriesByStatus = useMemo(() => {
    if (!filteredScheduleData) return {};
    const grouped: Record<string, ScheduleDelivery[]> = {};
    deliveryStatuses.forEach((s) => {
      grouped[s.value] = filteredScheduleData.deliveries.filter((d) => d.status === s.value);
    });
    return grouped;
  }, [filteredScheduleData, deliveryStatuses]);

  if (isLoading) {
    return (
      <div className="flex flex-col h-full animate-fade-in">
        <NavHeader />
        <div className="flex items-center justify-center flex-1">
          <div className="text-muted-foreground">Loading schedule...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen animate-fade-in">
      <NavHeader />
      <div className="flex items-center justify-between px-4 py-2 border-b flex-shrink-0">
        <div className="flex items-center gap-4">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2" data-testid="button-back">
              <ArrowLeft className="w-4 h-4" />
              Back to Pipeline
            </Button>
          </Link>
          <h1 className="text-lg font-semibold">Production & Delivery</h1>
        </div>
        <div className="flex items-center gap-2">
          {/* Kanban button hidden for now */}
          <Button
            variant={view === "calendar" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("calendar")}
            data-testid="button-view-calendar"
          >
            <CalendarIcon className="w-4 h-4 mr-2" />
            Calendar
          </Button>
          <Button
            variant={view === "kanban" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("kanban")}
            data-testid="button-view-kanban"
            className="hidden"
          >
            <LayoutGrid className="w-4 h-4 mr-2" />
            Kanban
          </Button>
          <Button
            variant={view === "timeline" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("timeline")}
            data-testid="button-view-timeline"
          >
            <GitBranch className="w-4 h-4 mr-2" />
            Timeline
          </Button>
        </div>
      </div>

      {view === "calendar" ? (
        <div className="flex-1 flex flex-col p-4 overflow-hidden">
          <Card className="flex-1 flex flex-col overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4 border-b flex-wrap flex-shrink-0">
              <div>
                <CardTitle className="text-lg font-medium">Delivery Schedule</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {filteredScheduleData?.deliveries?.length || 0} deliveries{selectedSalespersonId && selectedSalespersonId !== "all" ? " (filtered)" : ""} • Sorted by date
                </p>
              </div>
              
              <div className="flex items-center gap-4 flex-wrap">
                <StatusLegend type="delivery" statuses={deliveryStatuses} />
                
                <Select
                  value={selectedSalespersonId}
                  onValueChange={setSelectedSalespersonId}
                >
                  <SelectTrigger className="w-[180px]" data-testid="select-salesperson-filter">
                    <User className="w-4 h-4 mr-2" />
                    <SelectValue placeholder="All Salespeople" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Salespeople</SelectItem>
                    {salespeople.map((sp) => (
                      <SelectItem key={sp.id} value={sp.id}>
                        {sp.firstName} {sp.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1 border rounded-md p-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => calendarRef.current?.getApi().prev()}
                    data-testid="button-calendar-prev"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm font-medium px-2 min-w-[140px] text-center">
                    {calendarTitle}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => calendarRef.current?.getApi().next()}
                    data-testid="button-calendar-next"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>

                <Select 
                  value={calendarViewMode} 
                  onValueChange={(v) => {
                    setCalendarViewMode(v as "month" | "week");
                    calendarRef.current?.getApi().changeView(v === "month" ? "dayGridMonth" : "timeGridWeek");
                  }}
                >
                  <SelectTrigger className="w-[100px]" data-testid="select-calendar-view">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="month">Month</SelectItem>
                    <SelectItem value="week">Week</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => calendarRef.current?.getApi().today()}
                  data-testid="button-calendar-today"
                >
                  <CalendarIcon className="w-4 h-4 mr-2" />
                  Today
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-0 flex-1 overflow-auto">
              <FullCalendar
                ref={calendarRef}
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView="dayGridMonth"
                headerToolbar={false}
                events={calendarEvents}
                editable={true}
                droppable={true}
                eventDrop={handleEventDrop}
                eventClick={handleEventClick}
                height="100%"
                expandRows={true}
                slotMinTime="07:00:00"
                slotMaxTime="20:00:00"
                datesSet={(dateInfo) => setCalendarTitle(dateInfo.view.title)}
                eventContent={(eventInfo) => {
                  const delivery = eventInfo.event.extendedProps.data as ScheduleDelivery;
                  const statusColor = getStatusCssColor(delivery?.status || "", "delivery", orderStatuses, deliveryStatuses);
                  const statusLabel = getStatusLabel(delivery?.status || "", "delivery", orderStatuses, deliveryStatuses);
                  
                  // Extract start time from scheduledDate or scheduledTimeWindow
                  let startTimeDisplay = "";
                  if (delivery?.scheduledTimeWindow) {
                    // Extract start time from time window like "9:00 AM - 10:00 AM"
                    const timeMatch = delivery.scheduledTimeWindow.match(/^(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
                    if (timeMatch) {
                      startTimeDisplay = timeMatch[1];
                    }
                  } else if (delivery?.scheduledDate) {
                    // Format start time from the scheduled date
                    const schedDate = new Date(delivery.scheduledDate);
                    if (schedDate.getHours() !== 0 || schedDate.getMinutes() !== 0) {
                      startTimeDisplay = format(schedDate, "h:mm a");
                    }
                  }
                  
                  // Use distinct styling for pickups - bright magenta/purple to stand out
                  const isPickup = delivery?.deliveryType === 'pickup';
                  const eventBgColor = isPickup ? '#d946ef' : statusColor; // Fuchsia-500 for pickups
                  const eventBorderColor = isPickup ? '#a21caf' : undefined; // Fuchsia-700 border
                  
                  return (
                    <HoverCard openDelay={200} closeDelay={100}>
                      <HoverCardTrigger asChild>
                        <div 
                          className="w-full cursor-pointer"
                          data-testid={`calendar-event-${delivery?.id}`}
                        >
                          <div 
                            className={`px-2 py-1 rounded-md text-white text-xs font-medium truncate ${isPickup ? 'ring-2 ring-fuchsia-300 ring-offset-1' : ''}`}
                            style={{ 
                              backgroundColor: eventBgColor,
                              borderLeft: isPickup ? `4px solid ${eventBorderColor}` : undefined
                            }}
                          >
                            <div className="flex items-center gap-1">
                              {startTimeDisplay && (
                                <span className="flex-shrink-0 opacity-90">{startTimeDisplay}</span>
                              )}
                              {isPickup ? (
                                <Store className="w-3.5 h-3.5 flex-shrink-0" />
                              ) : (
                                <Truck className="w-3 h-3 flex-shrink-0" />
                              )}
                              <span className="truncate font-semibold">{isPickup ? 'PICK-UP: ' : ''}{delivery?.organizationName || (isPickup ? "Pick-up" : "Delivery")}</span>
                            </div>
                          </div>
                        </div>
                      </HoverCardTrigger>
                      <HoverCardContent className="w-80 p-4" side="top" align="start">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="font-semibold text-sm">{delivery?.organizationName || "Organization"}</h4>
                            <Badge 
                              className="text-xs text-white"
                              style={{ backgroundColor: statusColor }}
                            >
                              {statusLabel}
                            </Badge>
                          </div>
                          
                          {delivery?.campaignName && (
                            <p className="text-sm text-muted-foreground">{delivery.campaignName}</p>
                          )}
                          
                          <Separator />
                          
                          <div className="grid gap-2 text-sm">
                            {delivery?.orderNumber && (
                              <div className="flex items-center gap-2">
                                <Package className="w-4 h-4 text-muted-foreground" />
                                <span>Order: {delivery.orderNumber}</span>
                              </div>
                            )}
                            
                            {delivery?.orderTotal && (
                              <div className="flex items-center gap-2">
                                <FileText className="w-4 h-4 text-muted-foreground" />
                                <span>Total: ${parseFloat(delivery.orderTotal).toFixed(2)}</span>
                              </div>
                            )}
                            
                            {delivery?.scheduledDate && (
                              <div className="flex items-center gap-2">
                                <CalendarDays className="w-4 h-4 text-muted-foreground" />
                                <span>{format(new Date(delivery.scheduledDate), "EEEE, MMM d, yyyy")}</span>
                              </div>
                            )}
                            
                            {delivery?.scheduledTimeWindow && (
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-muted-foreground" />
                                <span>{delivery.scheduledTimeWindow}</span>
                              </div>
                            )}
                            
                            {(delivery?.deliveryCity || delivery?.deliveryState) && (
                              <div className="flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-muted-foreground" />
                                <span>
                                  {[delivery.deliveryAddress, delivery.deliveryCity, delivery.deliveryState]
                                    .filter(Boolean)
                                    .join(", ")}
                                </span>
                              </div>
                            )}
                            
                            {delivery?.driverName && (
                              <div className="flex items-center gap-2">
                                <User className="w-4 h-4 text-muted-foreground" />
                                <span>{delivery.driverName}</span>
                                {delivery.driverPhone && (
                                  <span className="text-muted-foreground">({delivery.driverPhone})</span>
                                )}
                              </div>
                            )}
                          </div>
                          
                          {delivery?.notes && (
                            <>
                              <Separator />
                              <p className="text-xs text-muted-foreground">{delivery.notes}</p>
                            </>
                          )}
                        </div>
                      </HoverCardContent>
                    </HoverCard>
                  );
                }}
                eventDidMount={(info) => {
                  // Add right-click context menu handler
                  info.el.addEventListener("contextmenu", (e) => {
                    e.preventDefault();
                    const delivery = info.event.extendedProps.data as ScheduleDelivery;
                    setContextMenuDelivery(delivery);
                    setContextMenuOrder(null);
                    setContextMenuPosition({ x: e.clientX, y: e.clientY });
                    setContextMenuOpen(true);
                  });
                  // Remove default background styling from FullCalendar
                  info.el.style.background = "transparent";
                  info.el.style.border = "none";
                }}
              />
            </CardContent>
          </Card>
        </div>
      ) : view === "kanban" ? (
        <div className="flex-1 p-4 overflow-hidden">
          <Tabs value={kanbanType} onValueChange={(v) => setKanbanType(v as "orders" | "deliveries")} className="h-full flex flex-col">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <TabsList>
                <TabsTrigger value="deliveries" data-testid="tab-deliveries">
                  <Truck className="w-4 h-4 mr-2" />
                  Deliveries
                </TabsTrigger>
                <TabsTrigger value="orders" data-testid="tab-orders">
                  <Package className="w-4 h-4 mr-2" />
                  Orders
                </TabsTrigger>
              </TabsList>
              
              <div className="flex items-center gap-3">
                <Select
                  value={selectedSalespersonId}
                  onValueChange={setSelectedSalespersonId}
                >
                  <SelectTrigger className="w-[180px]" data-testid="select-salesperson-filter-kanban">
                    <User className="w-4 h-4 mr-2" />
                    <SelectValue placeholder="All Salespeople" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Salespeople</SelectItem>
                    {salespeople.map((sp) => (
                      <SelectItem key={sp.id} value={sp.id}>
                        {sp.firstName} {sp.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                <div className="flex flex-col gap-2">
                  <StatusLegend type={kanbanType === "orders" ? "order" : "delivery"} statuses={kanbanType === "orders" ? orderStatuses : deliveryStatuses} />
                  {kanbanType === "deliveries" && <DeliveryTypeLegend />}
                </div>
              </div>
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              <TabsContent value="deliveries" className="flex-1 overflow-x-auto">
                <div className="flex gap-4 pb-4">
                  {deliveryStatuses.map((status) => (
                    <KanbanColumn
                      key={status.value}
                      title={status.label}
                      status={status.value}
                      items={deliveriesByStatus[status.value] || []}
                      type="deliveries"
                      bgClass={status.bgClass}
                      onDeliveryContextMenu={(delivery, e) => {
                        setContextMenuDelivery(delivery);
                        setContextMenuOrder(null);
                        setContextMenuPosition({ x: e.clientX, y: e.clientY });
                        setContextMenuOpen(true);
                      }}
                    />
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="orders" className="flex-1 overflow-x-auto">
                <div className="flex gap-4 pb-4">
                  {orderStatuses.map((status) => (
                    <KanbanColumn
                      key={status.value}
                      title={status.label}
                      status={status.value}
                      items={ordersByStatus[status.value] || []}
                      type="orders"
                      bgClass={status.bgClass}
                      onOrderContextMenu={(order, e) => {
                        setContextMenuOrder(order);
                        setContextMenuDelivery(null);
                        setContextMenuPosition({ x: e.clientX, y: e.clientY });
                        setContextMenuOpen(true);
                      }}
                    />
                  ))}
                </div>
              </TabsContent>

              <DragOverlay>
                {activeItem && (
                  <Card className="w-[280px] shadow-lg">
                    <CardContent className="p-3">
                      <p className="font-medium text-sm">
                        {"organizationName" in activeItem ? activeItem.organizationName : "Unknown"}
                      </p>
                    </CardContent>
                  </Card>
                )}
              </DragOverlay>
            </DndContext>
          </Tabs>
        </div>
      ) : view === "timeline" ? (
        <div className="flex-1 p-4 overflow-auto">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="text-lg font-semibold">Campaign Timeline</h2>
            <Select
              value={selectedSalespersonId}
              onValueChange={setSelectedSalespersonId}
            >
              <SelectTrigger className="w-[180px]" data-testid="select-salesperson-filter-timeline">
                <User className="w-4 h-4 mr-2" />
                <SelectValue placeholder="All Salespeople" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Salespeople</SelectItem>
                {salespeople.map((sp) => (
                  <SelectItem key={sp.id} value={sp.id}>
                    {sp.firstName} {sp.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <UnifiedTimeline salespersonId={selectedSalespersonId === "all" ? undefined : selectedSalespersonId} />
        </div>
      ) : null}

      {/* Delivery Detail Dialog */}
      <Dialog open={!!selectedDelivery} onOpenChange={(open) => !open && setSelectedDelivery(null)}>
        <DialogContent className="max-w-md" data-testid="delivery-detail-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedDelivery?.deliveryType === 'pickup' ? (
                <Store className="w-5 h-5" />
              ) : (
                <Truck className="w-5 h-5" />
              )}
              {selectedDelivery?.deliveryType === 'pickup' ? 'Pick-up Details' : 'Delivery Details'}
            </DialogTitle>
            <DialogDescription>
              {selectedDelivery?.organizationName || "Organization"}
            </DialogDescription>
          </DialogHeader>
          
          {selectedDelivery && (
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <Badge variant="outline">{selectedDelivery.orderNumber || "N/A"}</Badge>
                <div className="flex items-center gap-2">
                  <Select
                    value={selectedDelivery.deliveryType || 'delivery'}
                    onValueChange={(value: 'delivery' | 'pickup') => {
                      updateDeliveryTypeMutation.mutate({ 
                        id: selectedDelivery.id, 
                        deliveryType: value 
                      });
                    }}
                    data-testid="select-delivery-type"
                  >
                    <SelectTrigger className="h-7 w-[110px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="delivery" data-testid="option-delivery">
                        <div className="flex items-center gap-1">
                          <Truck className="w-3 h-3" />
                          Delivery
                        </div>
                      </SelectItem>
                      <SelectItem value="pickup" data-testid="option-pickup">
                        <div className="flex items-center gap-1">
                          <Store className="w-3 h-3" />
                          Pick-up
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Badge 
                    style={{ 
                      backgroundColor: getStatusCssColor(selectedDelivery.status, "delivery", orderStatuses, deliveryStatuses),
                      color: "white"
                    }}
                  >
                    {getStatusLabel(selectedDelivery.status, "delivery", orderStatuses, deliveryStatuses)}
                  </Badge>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium">{selectedDelivery.campaignName || "Campaign"}</p>
                  <p className="text-xs text-muted-foreground">{selectedDelivery.organizationName}</p>
                </div>
                
                {selectedDelivery.scheduledDate && (
                  <div className="flex items-center gap-2 text-sm">
                    <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                    <span>{format(new Date(selectedDelivery.scheduledDate), "EEEE, MMMM d, yyyy")}</span>
                  </div>
                )}
                
                {selectedDelivery.scheduledTimeWindow && (
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <span>{selectedDelivery.scheduledTimeWindow}</span>
                  </div>
                )}
                
                {selectedDelivery.deliveryAddress && (
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p>{selectedDelivery.deliveryAddress}</p>
                      <p className="text-muted-foreground">
                        {selectedDelivery.deliveryCity}, {selectedDelivery.deliveryState}
                      </p>
                    </div>
                  </div>
                )}
                
                {selectedDelivery.driverName && (
                  <div className="flex items-center gap-2 text-sm">
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span>{selectedDelivery.driverName}</span>
                    {selectedDelivery.driverPhone && (
                      <span className="text-muted-foreground">({selectedDelivery.driverPhone})</span>
                    )}
                  </div>
                )}
                
                {/* Salesperson Assignment */}
                {selectedDelivery.campaignId && (
                  <div className="pt-2 border-t">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm text-muted-foreground">Salesperson</span>
                      <Select
                        value={selectedDelivery.salespersonId || "none"}
                        onValueChange={(value) => {
                          if (selectedDelivery.campaignId) {
                            updateCampaignSalespersonMutation.mutate({
                              campaignId: selectedDelivery.campaignId,
                              salespersonId: value === "none" ? null : value,
                            });
                          }
                        }}
                        data-testid="select-salesperson-reassign"
                      >
                        <SelectTrigger className="h-8 w-[150px] text-xs">
                          <User className="w-3 h-3 mr-1" />
                          <SelectValue placeholder="Assign..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Unassigned</SelectItem>
                          {salespeople.map((sp) => (
                            <SelectItem key={sp.id} value={sp.id}>
                              {sp.firstName} {sp.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
                
                {selectedDelivery.orderTotal && (
                  <div className="pt-2 border-t">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Order Total</span>
                      <span className="font-medium">${parseFloat(selectedDelivery.orderTotal).toFixed(2)}</span>
                    </div>
                  </div>
                )}
                
                {selectedDelivery.actualDeliveryTime && (
                  <div className="pt-2 border-t">
                    <p className="text-sm text-muted-foreground">Delivered</p>
                    <p className="text-sm">{format(new Date(selectedDelivery.actualDeliveryTime), "MMM d, yyyy 'at' h:mm a")}</p>
                    {selectedDelivery.signedBy && (
                      <p className="text-xs text-muted-foreground">Signed by: {selectedDelivery.signedBy}</p>
                    )}
                  </div>
                )}
              </div>
              
              <div className="pt-4 flex justify-end gap-2">
                {selectedDelivery.orderId && (
                  <Button 
                    variant="outline"
                    onClick={() => {
                      window.location.href = `/forms?form=order&orderId=${selectedDelivery.orderId}`;
                    }}
                    data-testid="button-edit-order-form"
                  >
                    <Edit className="w-4 h-4 mr-2" />
                    Edit Order
                  </Button>
                )}
                <Button 
                  onClick={() => setSelectedDelivery(null)}
                  data-testid="button-close-delivery-dialog"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Floating Context Menu */}
      {contextMenuOpen && (contextMenuDelivery || contextMenuOrder) && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setContextMenuOpen(false)}
          data-testid="context-menu-overlay"
        >
          <Card
            className="absolute min-w-[200px] py-1 shadow-lg"
            style={{
              left: contextMenuPosition.x,
              top: contextMenuPosition.y,
            }}
            onClick={(e) => e.stopPropagation()}
            data-testid="context-menu-card"
          >
            {contextMenuDelivery && (
              <>
                <div className="px-3 py-2 text-xs text-muted-foreground font-medium">
                  {contextMenuDelivery.organizationName || "Delivery"}
                </div>
                <Separator />
                <button
                  className="w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2"
                  onClick={() => {
                    setSelectedDelivery(contextMenuDelivery);
                    setContextMenuOpen(false);
                  }}
                  data-testid="context-menu-view-details"
                >
                  <FileText className="w-4 h-4" />
                  View Details
                </button>
                <button
                  className="w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2"
                  onClick={() => {
                    setRescheduleDeliveryData(contextMenuDelivery);
                    setNewDeliveryDate(
                      contextMenuDelivery.scheduledDate
                        ? format(new Date(contextMenuDelivery.scheduledDate), "yyyy-MM-dd")
                        : ""
                    );
                    setRescheduleDialogOpen(true);
                    setContextMenuOpen(false);
                  }}
                  data-testid="context-menu-reschedule"
                >
                  <CalendarDays className="w-4 h-4" />
                  Change Delivery Date
                </button>
                <button
                  className="w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2"
                  onClick={() => {
                    setLogEntryDelivery(contextMenuDelivery);
                    setLogEntryMessage("");
                    setLogEntryDialogOpen(true);
                    setContextMenuOpen(false);
                  }}
                  data-testid="context-menu-add-log"
                >
                  <MessageSquare className="w-4 h-4" />
                  Add Log Entry
                </button>
                <Separator />
                <div className="px-3 py-1.5 text-xs text-muted-foreground">Assign Salesperson</div>
                <button
                  className={`w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2 ${
                    !contextMenuDelivery.salespersonId ? "bg-accent" : ""
                  }`}
                  onClick={() => {
                    if (contextMenuDelivery.campaignId) {
                      updateCampaignSalespersonMutation.mutate({
                        campaignId: contextMenuDelivery.campaignId,
                        salespersonId: null,
                      });
                    }
                    setContextMenuOpen(false);
                  }}
                  data-testid="context-menu-salesperson-none"
                >
                  <User className="w-4 h-4 text-muted-foreground" />
                  Unassigned
                  {!contextMenuDelivery.salespersonId && (
                    <CheckCircle className="w-3 h-3 ml-auto text-primary" />
                  )}
                </button>
                {salespeople.map((sp) => (
                  <button
                    key={sp.id}
                    className={`w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2 ${
                      contextMenuDelivery.salespersonId === sp.id ? "bg-accent" : ""
                    }`}
                    onClick={() => {
                      if (contextMenuDelivery.campaignId) {
                        updateCampaignSalespersonMutation.mutate({
                          campaignId: contextMenuDelivery.campaignId,
                          salespersonId: sp.id,
                        });
                      }
                      setContextMenuOpen(false);
                    }}
                    data-testid={`context-menu-salesperson-${sp.id}`}
                  >
                    <User className="w-4 h-4" />
                    {sp.firstName} {sp.lastName}
                    {contextMenuDelivery.salespersonId === sp.id && (
                      <CheckCircle className="w-3 h-3 ml-auto text-primary" />
                    )}
                  </button>
                ))}
                {contextMenuDelivery.orderId && (
                  <button
                    className="w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2"
                    onClick={() => {
                      window.location.href = `/forms?form=order&orderId=${contextMenuDelivery.orderId}`;
                    }}
                    data-testid="context-menu-edit-order"
                  >
                    <Edit className="w-4 h-4" />
                    Edit Order
                  </button>
                )}
                <Separator />
                <div className="px-3 py-1.5 text-xs text-muted-foreground">Change Status</div>
                {deliveryStatuses.map((status) => (
                  <button
                    key={status.value}
                    className={`w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2 ${
                      contextMenuDelivery.status === status.value ? "bg-accent" : ""
                    }`}
                    onClick={() => {
                      updateDeliveryStatusMutation.mutate({
                        id: contextMenuDelivery.id,
                        status: status.value,
                      });
                      setContextMenuOpen(false);
                    }}
                    data-testid={`context-menu-status-${status.value}`}
                  >
                    <div
                      className="w-3 h-3 rounded-sm"
                      style={{ backgroundColor: status.cssColor }}
                    />
                    {status.label}
                    {contextMenuDelivery.status === status.value && (
                      <CheckCircle className="w-3 h-3 ml-auto text-primary" />
                    )}
                  </button>
                ))}
              </>
            )}
            {contextMenuOrder && (
              <>
                <div className="px-3 py-2 text-xs text-muted-foreground font-medium">
                  {contextMenuOrder.organizationName || "Order"} - {contextMenuOrder.orderNumber || ""}
                </div>
                <Separator />
                <button
                  className="w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2"
                  onClick={() => {
                    window.location.href = `/forms?form=order&orderId=${contextMenuOrder.id}`;
                  }}
                  data-testid="context-menu-edit-order"
                >
                  <Edit className="w-4 h-4" />
                  Edit Order
                </button>
                <Separator />
                <div className="px-3 py-1.5 text-xs text-muted-foreground">Change Status</div>
                {orderStatuses.map((status) => (
                  <button
                    key={status.value}
                    className={`w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2 ${
                      contextMenuOrder.status === status.value ? "bg-accent" : ""
                    }`}
                    onClick={() => {
                      updateOrderStatusMutation.mutate({
                        id: contextMenuOrder.id,
                        status: status.value,
                      });
                      setContextMenuOpen(false);
                    }}
                    data-testid={`context-menu-order-status-${status.value}`}
                  >
                    <div
                      className="w-3 h-3 rounded-sm"
                      style={{ backgroundColor: status.cssColor }}
                    />
                    {status.label}
                    {contextMenuOrder.status === status.value && (
                      <CheckCircle className="w-3 h-3 ml-auto text-primary" />
                    )}
                  </button>
                ))}
              </>
            )}
          </Card>
        </div>
      )}

      {/* Reschedule Dialog */}
      <Dialog open={rescheduleDialogOpen} onOpenChange={setRescheduleDialogOpen}>
        <DialogContent className="max-w-sm" data-testid="reschedule-dialog">
          <DialogHeader>
            <DialogTitle>Reschedule Delivery</DialogTitle>
            <DialogDescription>
              {rescheduleDeliveryData?.organizationName || "Select a new delivery date"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-date">New Delivery Date</Label>
              <Input
                id="new-date"
                type="date"
                value={newDeliveryDate}
                onChange={(e) => setNewDeliveryDate(e.target.value)}
                data-testid="input-new-date"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setRescheduleDialogOpen(false)}
                data-testid="button-cancel-reschedule"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (rescheduleDeliveryData && newDeliveryDate) {
                    rescheduleDeliveryMutation.mutate({
                      id: rescheduleDeliveryData.id,
                      scheduledDate: new Date(newDeliveryDate).toISOString(),
                    });
                    setRescheduleDialogOpen(false);
                  }
                }}
                disabled={!newDeliveryDate}
                data-testid="button-confirm-reschedule"
              >
                Reschedule
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Log Entry Dialog */}
      <Dialog open={logEntryDialogOpen} onOpenChange={setLogEntryDialogOpen}>
        <DialogContent className="max-w-md" data-testid="log-entry-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Add Log Entry
            </DialogTitle>
            <DialogDescription>
              {logEntryDelivery?.organizationName || "Add a note to the campaign log"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="log-message">Note</Label>
              <Textarea
                id="log-message"
                placeholder="Enter your note here..."
                value={logEntryMessage}
                onChange={(e) => setLogEntryMessage(e.target.value)}
                rows={4}
                data-testid="input-log-message"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setLogEntryDialogOpen(false);
                  setLogEntryMessage("");
                  setLogEntryDelivery(null);
                }}
                data-testid="button-cancel-log"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (logEntryDelivery && logEntryMessage.trim()) {
                    // Get campaign ID from schedule data if available
                    const delivery = scheduleData?.deliveries.find(d => d.id === logEntryDelivery.id);
                    const order = delivery?.orderId ? scheduleData?.orders.find(o => o.id === delivery.orderId) : null;
                    const campaignId = order?.campaignId;
                    
                    if (campaignId) {
                      addLogEntryMutation.mutate({
                        campaignId,
                        message: logEntryMessage.trim(),
                      });
                    } else {
                      toast({ 
                        title: "Error", 
                        description: "Could not find campaign for this delivery.", 
                        variant: "destructive" 
                      });
                    }
                  }
                }}
                disabled={!logEntryMessage.trim() || addLogEntryMutation.isPending}
                data-testid="button-confirm-log"
              >
                {addLogEntryMutation.isPending ? "Adding..." : "Add Entry"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
