import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { ArrowRight } from "lucide-react";

interface StatusChangeConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  entityType: "lead" | "campaign";
  entityName: string;
  currentStatus: string;
  newStatus: string;
  isPending?: boolean;
}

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

export function StatusChangeConfirmDialog({
  open,
  onClose,
  onConfirm,
  entityType,
  entityName,
  currentStatus,
  newStatus,
  isPending = false,
}: StatusChangeConfirmDialogProps) {
  const statusLabels = entityType === "lead" ? leadStatusLabels : campaignStatusLabels;
  const statusColors = entityType === "lead" ? leadStatusColors : campaignStatusColors;

  return (
    <AlertDialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirm Status Change</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4">
              <p>
                Are you sure you want to change the status of{" "}
                <span className="font-semibold text-foreground">{entityName}</span>?
              </p>
              <div className="flex items-center justify-center gap-3 py-2">
                <Badge className={`text-white ${statusColors[currentStatus] || "bg-gray-500"}`}>
                  {statusLabels[currentStatus] || currentStatus}
                </Badge>
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
                <Badge className={`text-white ${statusColors[newStatus] || "bg-gray-500"}`}>
                  {statusLabels[newStatus] || newStatus}
                </Badge>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction 
            onClick={onConfirm} 
            disabled={isPending}
            data-testid="button-confirm-status-change"
          >
            {isPending ? "Updating..." : "Confirm Change"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
