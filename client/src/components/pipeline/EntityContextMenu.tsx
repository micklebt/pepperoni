import { ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { 
  Eye, Edit, Trash2, ArrowRight, Phone, Mail, 
  MessageSquare, CheckCircle2, XCircle, AlertCircle,
  Package, Truck, DollarSign, Plus, Archive, ArchiveRestore,
  Calendar, GitBranch, Flag, FlagOff, User
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface EntityContextMenuProps {
  children: ReactNode;
  entityType: "lead" | "campaign" | "order" | "delivery";
  entityId: string;
  entityData?: any;
  onViewDetails: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange?: (newStatus: string) => void;
  onSendMessage?: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onAddOrder?: () => void;
  onScheduleDelivery?: () => void;
  onViewCalendar?: () => void;
  onViewTimeline?: () => void;
  onToggleFlag?: () => void;
  onEditContact?: () => void;
}

const leadStatuses = [
  { value: "new", label: "New Lead", icon: AlertCircle },
  { value: "contacted", label: "Contacted", icon: Phone },
  { value: "qualified", label: "Qualified", icon: CheckCircle2 },
  { value: "converted", label: "Converted", icon: ArrowRight },
  { value: "lost", label: "Lost", icon: XCircle },
];

const campaignStatuses = [
  { value: "pending", label: "Pending", icon: AlertCircle },
  { value: "active", label: "Active", icon: CheckCircle2 },
  { value: "collecting", label: "Collecting Orders", icon: Package },
  { value: "submitted", label: "Orders Submitted", icon: DollarSign },
  { value: "production", label: "In Production", icon: Package },
  { value: "scheduled", label: "Delivery Scheduled", icon: Truck },
  { value: "delivered", label: "Delivered", icon: CheckCircle2 },
  { value: "completed", label: "Completed", icon: CheckCircle2 },
];

const orderStatuses = [
  { value: "draft", label: "Draft", icon: AlertCircle },
  { value: "submitted", label: "Submitted", icon: CheckCircle2 },
  { value: "invoiced", label: "Invoiced", icon: DollarSign },
  { value: "paid", label: "Paid", icon: DollarSign },
  { value: "in_production", label: "In Production", icon: Package },
  { value: "ready", label: "Ready", icon: CheckCircle2 },
  { value: "delivered", label: "Delivered", icon: Truck },
];

const deliveryStatuses = [
  { value: "scheduled", label: "Scheduled", icon: AlertCircle },
  { value: "in_transit", label: "In Transit", icon: Truck },
  { value: "delivered", label: "Delivered", icon: CheckCircle2 },
  { value: "confirmed", label: "Confirmed", icon: CheckCircle2 },
  { value: "issue_reported", label: "Issue Reported", icon: XCircle },
];

export function EntityContextMenu({
  children,
  entityType,
  entityId,
  entityData,
  onViewDetails,
  onEdit,
  onDelete,
  onStatusChange,
  onSendMessage,
  onArchive,
  onRestore,
  onAddOrder,
  onScheduleDelivery,
  onViewCalendar,
  onViewTimeline,
  onToggleFlag,
  onEditContact,
}: EntityContextMenuProps) {
  const { toast } = useToast();

  const getStatusOptions = () => {
    switch (entityType) {
      case "lead":
        return leadStatuses;
      case "campaign":
        return campaignStatuses;
      case "order":
        return orderStatuses;
      case "delivery":
        return deliveryStatuses;
      default:
        return [];
    }
  };

  const getApiPath = () => {
    switch (entityType) {
      case "lead":
        return "/api/contacts";
      case "campaign":
        return "/api/campaigns";
      case "order":
        return "/api/orders";
      case "delivery":
        return "/api/deliveries";
      default:
        return "";
    }
  };

  const getStatusField = () => {
    return entityType === "lead" ? "leadStatus" : "status";
  };

  const updateStatusMutation = useMutation({
    mutationFn: async (newStatus: string) => {
      const response = await apiRequest("PUT", `${getApiPath()}/${entityId}`, {
        [getStatusField()]: newStatus,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Status updated",
        description: "The status has been changed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/metrics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/campaigns"] });
      queryClient.invalidateQueries({ queryKey: [getApiPath()] });
      onStatusChange?.("");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update status. Please try again.",
        variant: "destructive",
      });
    },
  });

  const currentStatus = entityData?.[getStatusField()] || "";
  const statusOptions = getStatusOptions();

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-56" data-testid="entity-context-menu">
        <ContextMenuItem 
          onClick={onViewDetails}
          className="gap-2"
          data-testid="context-view-details"
        >
          <Eye className="w-4 h-4" />
          View Details
        </ContextMenuItem>
        
        <ContextMenuItem 
          onClick={onEdit}
          className="gap-2"
          data-testid="context-edit"
        >
          <Edit className="w-4 h-4" />
          Edit {entityType === "campaign" ? "Campaign" : ""}
        </ContextMenuItem>

        {entityType === "campaign" && onEditContact && (
          <ContextMenuItem 
            onClick={onEditContact}
            className="gap-2"
            data-testid="context-edit-contact"
          >
            <User className="w-4 h-4" />
            Edit Contact
          </ContextMenuItem>
        )}

        <ContextMenuSeparator />

        <ContextMenuSub>
          <ContextMenuSubTrigger className="gap-2" data-testid="context-change-status">
            <ArrowRight className="w-4 h-4" />
            Change Status
          </ContextMenuSubTrigger>
          <ContextMenuSubContent className="w-48">
            {statusOptions.map((status) => (
              <ContextMenuItem
                key={status.value}
                onClick={() => updateStatusMutation.mutate(status.value)}
                className="gap-2"
                disabled={currentStatus === status.value}
                data-testid={`context-status-${status.value}`}
              >
                <status.icon className="w-4 h-4" />
                {status.label}
                {currentStatus === status.value && (
                  <CheckCircle2 className="w-3 h-3 ml-auto text-primary" />
                )}
              </ContextMenuItem>
            ))}
          </ContextMenuSubContent>
        </ContextMenuSub>

        {entityType === "lead" && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem 
              className="gap-2" 
              data-testid="context-send-message"
              onClick={onSendMessage}
            >
              <Mail className="w-4 h-4" />
              Send Message
            </ContextMenuItem>
          </>
        )}
        
        {entityType === "campaign" && onSendMessage && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem 
              className="gap-2" 
              data-testid="context-send-message"
              onClick={onSendMessage}
            >
              <Mail className="w-4 h-4" />
              Send Message
            </ContextMenuItem>
          </>
        )}

        {entityType === "campaign" && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem 
              className="gap-2" 
              data-testid="context-add-revise-order"
              onClick={onAddOrder}
            >
              <Plus className="w-4 h-4" />
              Add/Revise Order
            </ContextMenuItem>
            <ContextMenuItem 
              className="gap-2" 
              data-testid="context-schedule-delivery"
              onClick={onScheduleDelivery}
            >
              <Truck className="w-4 h-4" />
              Schedule Delivery
            </ContextMenuItem>
            {onToggleFlag && (
              <ContextMenuItem 
                className="gap-2" 
                data-testid="context-toggle-flag"
                onClick={onToggleFlag}
              >
                {entityData?.flagged ? (
                  <>
                    <FlagOff className="w-4 h-4" />
                    Remove Flag
                  </>
                ) : (
                  <>
                    <Flag className="w-4 h-4 text-red-500" />
                    Flag for Attention
                  </>
                )}
              </ContextMenuItem>
            )}
          </>
        )}

        {(entityType === "lead" || entityType === "campaign") && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem 
              className="gap-2" 
              data-testid="context-view-calendar"
              onClick={onViewCalendar}
            >
              <Calendar className="w-4 h-4" />
              View Calendar
            </ContextMenuItem>
            <ContextMenuItem 
              className="gap-2" 
              data-testid="context-view-timeline"
              onClick={onViewTimeline}
            >
              <GitBranch className="w-4 h-4" />
              View Timeline
            </ContextMenuItem>
          </>
        )}

        {entityType === "lead" && (
          <>
            <ContextMenuSeparator />
            {entityData?.isActive !== false ? (
              <ContextMenuItem 
                onClick={onArchive}
                className="gap-2"
                data-testid="context-archive"
              >
                <Archive className="w-4 h-4" />
                Archive Contact
              </ContextMenuItem>
            ) : (
              <ContextMenuItem 
                onClick={onRestore}
                className="gap-2"
                data-testid="context-restore"
              >
                <ArchiveRestore className="w-4 h-4" />
                Restore Contact
              </ContextMenuItem>
            )}
          </>
        )}

        <ContextMenuSeparator />

        <ContextMenuItem 
          onClick={onDelete}
          className="gap-2 text-destructive focus:text-destructive"
          data-testid="context-delete"
        >
          <Trash2 className="w-4 h-4" />
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
