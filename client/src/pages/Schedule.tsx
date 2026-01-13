import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useSearch } from "wouter";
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
  CheckCircle
} from "lucide-react";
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
}

interface ScheduleDelivery {
  id: string;
  orderId: string | null;
  status: string;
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
  campaignName: string | null;
  organizationName: string | null;
}

interface ScheduleData {
  orders: ScheduleOrder[];
  deliveries: ScheduleDelivery[];
}

const ORDER_STATUSES = [
  { value: "submitted", label: "Submitted", bgClass: "bg-blue-500", cssColor: "#3b82f6" },
  { value: "invoiced", label: "Invoiced", bgClass: "bg-purple-500", cssColor: "#a855f7" },
  { value: "paid", label: "Paid", bgClass: "bg-green-500", cssColor: "#22c55e" },
  { value: "in_production", label: "In Production", bgClass: "bg-orange-500", cssColor: "#f97316" },
  { value: "ready", label: "Ready", bgClass: "bg-cyan-500", cssColor: "#06b6d4" },
  { value: "delivered", label: "Delivered", bgClass: "bg-emerald-500", cssColor: "#10b981" },
];

const DELIVERY_STATUSES = [
  { value: "scheduled", label: "Scheduled", bgClass: "bg-blue-500", cssColor: "#3b82f6" },
  { value: "in_transit", label: "In Transit", bgClass: "bg-orange-500", cssColor: "#f97316" },
  { value: "delivered", label: "Delivered", bgClass: "bg-green-500", cssColor: "#22c55e" },
  { value: "confirmed", label: "Confirmed", bgClass: "bg-emerald-500", cssColor: "#10b981" },
  { value: "issue_reported", label: "Issue Reported", bgClass: "bg-red-500", cssColor: "#ef4444" },
];

function getStatusBgClass(status: string, type: "order" | "delivery"): string {
  const statuses = type === "order" ? ORDER_STATUSES : DELIVERY_STATUSES;
  const found = statuses.find((s) => s.value === status);
  return found?.bgClass || "bg-gray-500";
}

function getStatusCssColor(status: string, type: "order" | "delivery"): string {
  const statuses = type === "order" ? ORDER_STATUSES : DELIVERY_STATUSES;
  // Normalize status to lowercase for case-insensitive matching
  const normalizedStatus = status?.toLowerCase().replace(/[^a-z_]/g, "_") || "";
  const found = statuses.find((s) => s.value === normalizedStatus);
  return found?.cssColor || "#6b7280";
}

function getStatusLabel(status: string, type: "order" | "delivery"): string {
  const statuses = type === "order" ? ORDER_STATUSES : DELIVERY_STATUSES;
  const found = statuses.find((s) => s.value === status);
  return found?.label || status;
}

// Legend component for status colors
function StatusLegend({ type, compact = false }: { type: "order" | "delivery"; compact?: boolean }) {
  const statuses = type === "order" ? ORDER_STATUSES : DELIVERY_STATUSES;
  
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
                <Badge variant="outline" className="text-xs">
                  {delivery.orderNumber || "N/A"}
                </Badge>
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
      toast({ title: "Error", description: "Failed to update delivery status.", variant: "destructive" });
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
    if (!scheduleData) return [];
    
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
    scheduleData.deliveries.forEach((delivery) => {
      if (delivery.scheduledDate) {
        events.push({
          id: `delivery-${delivery.id}`,
          title: `${delivery.organizationName || "Delivery"} - ${delivery.orderNumber || ""}`,
          start: new Date(delivery.scheduledDate),
          backgroundColor: getStatusCssColor(delivery.status, "delivery"),
          borderColor: getStatusCssColor(delivery.status, "delivery"),
          extendedProps: { type: "delivery", data: delivery },
        });
      }
    });

    return events;
  }, [scheduleData]);

  const handleEventDrop = (info: any) => {
    const { event, view } = info;
    const newDate = event.start;
    const id = event.id.split("-").slice(1).join("-");
    const type = event.id.split("-")[0];

    if (type === "delivery") {
      // Generate time window for week view (time grid)
      let scheduledTimeWindow: string | undefined;
      if (view.type === "timeGridWeek") {
        // Format the time as a window (e.g., "10:00 AM - 11:00 AM")
        const startTime = format(newDate, "h:mm a");
        const endDate = new Date(newDate.getTime() + 60 * 60 * 1000); // 1 hour later
        const endTime = format(endDate, "h:mm a");
        scheduledTimeWindow = `${startTime} - ${endTime}`;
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
      ? scheduleData?.orders.find((o) => o.id === active.id)
      : scheduleData?.deliveries.find((d) => d.id === active.id);
    setActiveItem(item || null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveItem(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const statuses = kanbanType === "orders" ? ORDER_STATUSES : DELIVERY_STATUSES;
    const overStatus = statuses.find((s) => {
      const items = kanbanType === "orders"
        ? scheduleData?.orders.filter((o) => o.status === s.value) || []
        : scheduleData?.deliveries.filter((d) => d.status === s.value) || [];
      return items.some((item) => item.id === overId) || s.value === overId;
    });

    if (!overStatus) return;

    const currentItem = kanbanType === "orders"
      ? scheduleData?.orders.find((o) => o.id === activeId)
      : scheduleData?.deliveries.find((d) => d.id === activeId);

    if (!currentItem || currentItem.status === overStatus.value) return;

    if (kanbanType === "orders") {
      updateOrderStatusMutation.mutate({ id: activeId, status: overStatus.value });
    } else {
      updateDeliveryStatusMutation.mutate({ id: activeId, status: overStatus.value });
    }
  };

  const ordersByStatus = useMemo(() => {
    if (!scheduleData) return {};
    const grouped: Record<string, ScheduleOrder[]> = {};
    ORDER_STATUSES.forEach((s) => {
      grouped[s.value] = scheduleData.orders.filter((o) => o.status === s.value);
    });
    return grouped;
  }, [scheduleData]);

  const deliveriesByStatus = useMemo(() => {
    if (!scheduleData) return {};
    const grouped: Record<string, ScheduleDelivery[]> = {};
    DELIVERY_STATUSES.forEach((s) => {
      grouped[s.value] = scheduleData.deliveries.filter((d) => d.status === s.value);
    });
    return grouped;
  }, [scheduleData]);

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <NavHeader />
        <div className="flex items-center justify-center flex-1">
          <div className="text-muted-foreground">Loading schedule...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <NavHeader />
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <h1 className="text-2xl font-bold">Production & Delivery Schedule</h1>
          <p className="text-muted-foreground">Manage orders and deliveries</p>
        </div>
        <div className="flex items-center gap-2">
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
        <div className="flex-1 p-4 overflow-auto">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Delivery Schedule</CardTitle>
                <StatusLegend type="delivery" />
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <FullCalendar
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView="dayGridMonth"
                headerToolbar={{
                  left: "prev,next today",
                  center: "title",
                  right: "dayGridMonth,timeGridWeek",
                }}
                events={calendarEvents}
                editable={true}
                droppable={true}
                eventDrop={handleEventDrop}
                eventClick={handleEventClick}
                height="calc(100vh - 260px)"
                eventContent={(eventInfo) => {
                  const delivery = eventInfo.event.extendedProps.data as ScheduleDelivery;
                  const statusColor = getStatusCssColor(delivery?.status || "", "delivery");
                  const statusLabel = getStatusLabel(delivery?.status || "", "delivery");
                  
                  return (
                    <HoverCard openDelay={200} closeDelay={100}>
                      <HoverCardTrigger asChild>
                        <div 
                          className="w-full cursor-pointer"
                          data-testid={`calendar-event-${delivery?.id}`}
                        >
                          <div 
                            className="px-2 py-1 rounded-md text-white text-xs font-medium truncate"
                            style={{ backgroundColor: statusColor }}
                          >
                            <div className="flex items-center gap-1">
                              <Truck className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{delivery?.organizationName || "Delivery"}</span>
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
              <StatusLegend type={kanbanType === "orders" ? "order" : "delivery"} />
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              <TabsContent value="deliveries" className="flex-1 overflow-x-auto">
                <div className="flex gap-4 pb-4">
                  {DELIVERY_STATUSES.map((status) => (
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
                  {ORDER_STATUSES.map((status) => (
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
          <UnifiedTimeline />
        </div>
      ) : null}

      {/* Delivery Detail Dialog */}
      <Dialog open={!!selectedDelivery} onOpenChange={(open) => !open && setSelectedDelivery(null)}>
        <DialogContent className="max-w-md" data-testid="delivery-detail-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="w-5 h-5" />
              Delivery Details
            </DialogTitle>
            <DialogDescription>
              {selectedDelivery?.organizationName || "Organization"}
            </DialogDescription>
          </DialogHeader>
          
          {selectedDelivery && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge variant="outline">{selectedDelivery.orderNumber || "N/A"}</Badge>
                <Badge 
                  style={{ 
                    backgroundColor: getStatusCssColor(selectedDelivery.status, "delivery"),
                    color: "white"
                  }}
                >
                  {getStatusLabel(selectedDelivery.status, "delivery")}
                </Badge>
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
                {contextMenuDelivery.orderId && (
                  <button
                    className="w-full px-3 py-2 text-sm text-left hover-elevate flex items-center gap-2"
                    onClick={() => {
                      window.location.href = `/forms?form=order&orderId=${contextMenuDelivery.orderId}`;
                    }}
                    data-testid="context-menu-view-order"
                  >
                    <Package className="w-4 h-4" />
                    View Order
                  </button>
                )}
                <Separator />
                <div className="px-3 py-1.5 text-xs text-muted-foreground">Change Status</div>
                {DELIVERY_STATUSES.map((status) => (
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
                {ORDER_STATUSES.map((status) => (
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
    </div>
  );
}
