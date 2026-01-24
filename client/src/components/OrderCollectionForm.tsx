import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useUpload } from "@/hooks/use-upload";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { 
  Plus, 
  Trash2, 
  Save, 
  Calculator,
  Package,
  DollarSign,
  Users,
  User,
  MessageSquare,
  X,
  Truck,
  TrendingDown,
  CheckCircle2,
  History,
  Clock,
  Eye,
  FileText,
  AlertTriangle,
  ExternalLink,
  Paperclip,
  Upload,
  File,
  Image,
  Download,
  Loader2,
  Unlock,
  Lock
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Product {
  id: string;
  name: string;
  unitPrice: string;
  fundraiserPrice: string;
}

interface LineItem {
  productId: string;
  quantity: number;
}

interface OrderGroup {
  id?: string;
  groupName: string;
  lineItems: LineItem[];
}

interface Attachment {
  name: string;
  path: string;
  size: number;
  contentType: string;
}

interface CampaignInfo {
  id: string;
  name: string;
  organizationName: string;
  organizationState: string | null;
  organizationAddress: string | null;
  organizationCity: string | null;
  organizationZipCode: string | null;
  contactName: string | null;
  profitPercentage: string | null;
  pocNotes: string;
  opsNotes: string;
  attachments: Attachment[];
}

interface OrderCollectionData {
  campaign: CampaignInfo;
  groups: OrderGroup[];
  products: Product[];
}

interface OrderCollectionFormProps {
  campaignId: string;
}

interface SaveHistoryItem {
  id: string;
  savedByInitials: string;
  totalRollers: number | null;
  totalRevenue: string | null;
  totalEarnings: string | null;
  deliveryFee: string | null;
  transportationFee: string | null;
  otherDeductions: string | null;
  isFinalSubmission: boolean | null;
  isUnlock: boolean | null;
  actionComment: string | null;
  savedAt: string | null;
  snapshotData: OrderGroup[] | null;
}

export function OrderCollectionForm({ campaignId }: OrderCollectionFormProps) {
  const { toast } = useToast();
  const { role, isAuthenticated } = useAuth();
  const [groups, setGroups] = useState<OrderGroup[]>([]);
  const [pocNotes, setPocNotes] = useState("");
  const [opsNotes, setOpsNotes] = useState("");
  const [originalPocNotes, setOriginalPocNotes] = useState("");
  const [originalOpsNotes, setOriginalOpsNotes] = useState("");
  const [pocNotesInitials, setPocNotesInitials] = useState("");
  const [opsNotesInitials, setOpsNotesInitials] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [isFinalSubmission, setIsFinalSubmission] = useState(false);
  const [finalSubmissionComment, setFinalSubmissionComment] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [transportationFee, setTransportationFee] = useState(0);
  const [otherDeductions, setOtherDeductions] = useState(0);
  const [initials, setInitials] = useState("");
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<SaveHistoryItem | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [viewingAttachment, setViewingAttachment] = useState<Attachment | null>(null);
  const [showUnlockDialog, setShowUnlockDialog] = useState(false);
  const [unlockReason, setUnlockReason] = useState("");
  const [unlockInitials, setUnlockInitials] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Check if current user can unlock (ops or admin)
  const canUnlock = isAuthenticated && (role === 'admin' || role === 'ops');
  
  const { uploadFile, isUploading, progress: uploadProgress } = useUpload();

  const { data, isLoading, error } = useQuery<OrderCollectionData>({
    queryKey: ['/api/order-collection', campaignId],
    queryFn: async () => {
      const response = await fetch(`/api/order-collection/${campaignId}`);
      if (!response.ok) throw new Error("Failed to load order collection data");
      return response.json();
    },
  });

  const { data: saveHistory = [], isLoading: isHistoryLoading } = useQuery<SaveHistoryItem[]>({
    queryKey: [`/api/order-collection/${campaignId}/history`],
  });

  // Check if form is locked - look at the most recent record to determine lock state
  // Form is locked if the most recent non-unlock record has isFinalSubmission=true
  // AND there's no unlock record that came after it
  const isFormLocked = (() => {
    if (isHistoryLoading) return true;
    if (saveHistory.length === 0) return false;
    
    // Find the most recent final submission or unlock
    for (const save of saveHistory) {
      if (save.isUnlock) {
        // Most recent action was an unlock - form is NOT locked
        return false;
      }
      if (save.isFinalSubmission) {
        // Most recent non-unlock action was a final submission - form IS locked
        return true;
      }
    }
    return false;
  })();

  // Track if notes are dirty (changed from original)
  const isPocNotesDirty = pocNotes !== originalPocNotes;
  const isOpsNotesDirty = opsNotes !== originalOpsNotes;

  // Warn user before leaving if form has unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasChanges) {
        e.preventDefault();
        e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
        return e.returnValue;
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasChanges]);

  useEffect(() => {
    if (data) {
      if (data.groups.length > 0) {
        setGroups(data.groups);
      } else {
        setGroups([{ groupName: "", lineItems: [] }]);
      }
      setPocNotes(data.campaign.pocNotes || "");
      setOpsNotes(data.campaign.opsNotes || "");
      setOriginalPocNotes(data.campaign.pocNotes || "");
      setOriginalOpsNotes(data.campaign.opsNotes || "");
      setAttachments(data.campaign.attachments || []);
    }
  }, [data]);

  // Mutation to save attachments
  const attachmentMutation = useMutation({
    mutationFn: async (newAttachments: Attachment[]) => {
      const response = await fetch(`/api/order-collection/${campaignId}/attachments`, {
        method: "PATCH",
        body: JSON.stringify({ attachments: newAttachments }),
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw new Error("Failed to save attachments");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/order-collection', campaignId] });
    },
  });

  // Handle file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const result = await uploadFile(file);
    if (result) {
      const newAttachment: Attachment = {
        name: file.name,
        path: result.objectPath,
        size: file.size,
        contentType: file.type || "application/octet-stream",
      };
      const updatedAttachments = [...attachments, newAttachment];
      setAttachments(updatedAttachments);
      await attachmentMutation.mutateAsync(updatedAttachments);
      toast({
        title: "File uploaded",
        description: `${file.name} has been attached.`,
      });
    }
    // Clear the file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Remove an attachment
  const handleRemoveAttachment = async (index: number) => {
    const updatedAttachments = attachments.filter((_, i) => i !== index);
    setAttachments(updatedAttachments);
    await attachmentMutation.mutateAsync(updatedAttachments);
    toast({
      title: "Attachment removed",
    });
  };

  // Get icon for file type
  const getFileIcon = (contentType: string) => {
    if (contentType.startsWith("image/")) return Image;
    return File;
  };

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  interface SavePayload {
    groupsData: OrderGroup[];
    pocNotesData: string;
    opsNotesData: string;
    initialsData: string;
    totalRollers: number;
    totalRevenue: number;
    totalEarnings: number;
    deliveryFeeData: number;
    transportationFeeData: number;
    otherDeductionsData: number;
    isFinalSubmissionData: boolean;
    finalSubmissionCommentData?: string;
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: SavePayload) => {
      const response = await fetch(`/api/order-collection/${campaignId}`, {
        method: "POST",
        body: JSON.stringify({ 
          groups: payload.groupsData, 
          pocNotes: payload.pocNotesData, 
          opsNotes: payload.opsNotesData,
          initials: payload.initialsData,
          totalRollers: payload.totalRollers,
          totalRevenue: payload.totalRevenue,
          totalEarnings: payload.totalEarnings,
          deliveryFee: payload.deliveryFeeData,
          transportationFee: payload.transportationFeeData,
          otherDeductions: payload.otherDeductionsData,
          isFinalSubmission: payload.isFinalSubmissionData,
          finalSubmissionComment: payload.finalSubmissionCommentData,
        }),
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to save orders");
      }
      return response.json();
    },
    onSuccess: (_, variables) => {
      setHasChanges(false);
      // Update original notes to prevent re-flagging as dirty after save
      setOriginalPocNotes(variables.pocNotesData);
      setOriginalOpsNotes(variables.opsNotesData);
      // Clear the notes initials after successful save
      setPocNotesInitials("");
      setOpsNotesInitials("");
      queryClient.invalidateQueries({ queryKey: ['/api/order-collection', campaignId] });
      queryClient.invalidateQueries({ queryKey: [`/api/order-collection/${campaignId}/history`] });
      toast({
        title: "Orders Saved",
        description: `Saved by ${initials.toUpperCase()} at ${new Date().toLocaleTimeString()}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Save Failed",
        description: error.message || "There was an error saving your orders. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Unlock mutation for ops/admin users
  const unlockMutation = useMutation({
    mutationFn: async (payload: { initials: string; unlockReason: string }) => {
      const response = await fetch(`/api/order-collection/${campaignId}/unlock`, {
        method: "POST",
        body: JSON.stringify(payload),
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to unlock form");
      }
      return response.json();
    },
    onSuccess: () => {
      setShowUnlockDialog(false);
      setUnlockReason("");
      setUnlockInitials("");
      queryClient.invalidateQueries({ queryKey: [`/api/order-collection/${campaignId}/history`] });
      toast({
        title: "Form Unlocked",
        description: "The form has been unlocked and can now be edited.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Unlock Failed",
        description: error.message || "There was an error unlocking the form.",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">
            <p>Unable to load order collection form.</p>
            <p className="text-sm">Please check that the campaign link is valid.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const products = data.products;
  const campaign = data.campaign;
  const profitPercentage = parseFloat(campaign.profitPercentage || "40") / 100;

  const addGroup = () => {
    const newIndex = groups.length;
    setGroups([...groups, { groupName: "", lineItems: [] }]);
    setHasChanges(true);
    // Focus the new row's first cell after state update
    setTimeout(() => {
      const newInput = document.querySelector(`[data-testid="input-group-name-${newIndex}"]`) as HTMLInputElement;
      if (newInput) {
        newInput.focus();
      }
    }, 50);
  };

  const removeGroup = (index: number) => {
    if (groups.length > 1) {
      setGroups(groups.filter((_, i) => i !== index));
      setHasChanges(true);
    }
  };

  const updateGroupName = (index: number, name: string) => {
    const updated = [...groups];
    updated[index].groupName = name;
    setGroups(updated);
    setHasChanges(true);
  };

  const updateQuantity = (groupIndex: number, productId: string, quantity: number) => {
    const updated = [...groups];
    const lineItems = [...(updated[groupIndex].lineItems || [])];
    const existingIndex = lineItems.findIndex(li => li.productId === productId);
    
    if (existingIndex >= 0) {
      if (quantity > 0) {
        lineItems[existingIndex].quantity = quantity;
      } else {
        lineItems.splice(existingIndex, 1);
      }
    } else if (quantity > 0) {
      lineItems.push({ productId, quantity });
    }
    
    updated[groupIndex].lineItems = lineItems;
    setGroups(updated);
    setHasChanges(true);
  };

  const getQuantity = (groupIndex: number, productId: string): number => {
    const lineItem = groups[groupIndex]?.lineItems?.find(li => li.productId === productId);
    return lineItem?.quantity || 0;
  };

  const getProductTotal = (productId: string): number => {
    return groups.reduce((sum, group) => {
      const lineItem = group.lineItems?.find(li => li.productId === productId);
      return sum + (lineItem?.quantity || 0);
    }, 0);
  };

  const getGroupTotal = (groupIndex: number): number => {
    return groups[groupIndex]?.lineItems?.reduce((sum, li) => sum + (li.quantity || 0), 0) || 0;
  };

  const getGrandTotal = (): number => {
    return groups.reduce((sum, group) => {
      return sum + (group.lineItems?.reduce((s, li) => s + (li.quantity || 0), 0) || 0);
    }, 0);
  };

  const getGroupRevenue = (groupIndex: number): number => {
    return groups[groupIndex]?.lineItems?.reduce((sum, li) => {
      const product = products.find(p => p.id === li.productId);
      const price = parseFloat(product?.fundraiserPrice || "0");
      return sum + (li.quantity || 0) * price;
    }, 0) || 0;
  };

  const getGroupEarnings = (groupIndex: number): number => {
    return getGroupRevenue(groupIndex) * profitPercentage;
  };

  const getGrandTotalRevenue = (): number => {
    return groups.reduce((sum, group) => {
      return sum + (group.lineItems?.reduce((s, li) => {
        const product = products.find(p => p.id === li.productId);
        const price = parseFloat(product?.fundraiserPrice || "0");
        return s + (li.quantity || 0) * price;
      }, 0) || 0);
    }, 0);
  };

  const getGrandTotalEarnings = (): number => {
    return getGrandTotalRevenue() * profitPercentage;
  };

  const getTotalDeductions = (): number => {
    return deliveryFee + transportationFee + otherDeductions;
  };

  const getNetEarnings = (): number => {
    return getGrandTotalEarnings() - getTotalDeductions();
  };

  const getEstimatedProfit = (): number => {
    return getGrandTotalRevenue() * profitPercentage;
  };

  const handleSave = () => {
    if (!initials.trim()) {
      toast({
        title: "Initials Required",
        description: "Please enter your initials before saving.",
        variant: "destructive",
      });
      return;
    }

    // If final submission is checked, require a comment
    if (isFinalSubmission && !finalSubmissionComment.trim()) {
      toast({
        title: "Comment Required for Final Submission",
        description: "Please provide a comment explaining this final submission.",
        variant: "destructive",
      });
      return;
    }

    // Check if notes are dirty but missing initials
    if (isPocNotesDirty && !pocNotesInitials.trim()) {
      toast({
        title: "Initials Required for Coordinator Notes",
        description: "Please enter your initials to identify your note entry.",
        variant: "destructive",
      });
      return;
    }

    if (isOpsNotesDirty && !opsNotesInitials.trim()) {
      toast({
        title: "Initials Required for Operations Notes",
        description: "Please enter your initials to identify your note entry.",
        variant: "destructive",
      });
      return;
    }

    // Format notes with initials and timestamp if dirty
    // We add attribution header to the entire edited content
    let finalPocNotes = pocNotes;
    let finalOpsNotes = opsNotes;
    const timestamp = new Date().toLocaleString();

    if (isPocNotesDirty && pocNotesInitials.trim()) {
      // Add attribution on same line as content: [Edited by INITIALS - TIMESTAMP] - content
      const attribution = `[Edited by ${pocNotesInitials.trim().toUpperCase()} - ${timestamp}]`;
      // Format: attribution - content (on same line), then existing notes on next lines
      const newContent = pocNotes.trim();
      finalPocNotes = `${attribution} - ${newContent}`;
    }

    if (isOpsNotesDirty && opsNotesInitials.trim()) {
      // Add attribution on same line as content: [Edited by INITIALS - TIMESTAMP] - content
      const attribution = `[Edited by ${opsNotesInitials.trim().toUpperCase()} - ${timestamp}]`;
      // Format: attribution - content (on same line), then existing notes on next lines
      const newContent = opsNotes.trim();
      finalOpsNotes = `${attribution} - ${newContent}`;
    }
    
    const validGroups = groups.filter(g => g.groupName.trim() !== "" || g.lineItems.length > 0);
    saveMutation.mutate({ 
      groupsData: validGroups, 
      pocNotesData: finalPocNotes, 
      opsNotesData: finalOpsNotes,
      initialsData: initials.trim(),
      totalRollers: getGrandTotal(),
      totalRevenue: getGrandTotalRevenue(),
      totalEarnings: getGrandTotalEarnings(),
      deliveryFeeData: deliveryFee,
      transportationFeeData: transportationFee,
      otherDeductionsData: otherDeductions,
      isFinalSubmissionData: isFinalSubmission,
      finalSubmissionCommentData: isFinalSubmission ? finalSubmissionComment.trim() : undefined,
    });
  };

  return (
    <div className="space-y-6">
      {/* Locked Form Banner */}
      {isFormLocked && (
        <Card className="border-amber-500 bg-amber-50 dark:bg-amber-950/30">
          <CardContent className="flex items-center justify-between gap-3 py-4">
            <div className="flex items-center gap-3">
              <Lock className="h-5 w-5 text-amber-600" />
              <div>
                <p className="font-medium text-amber-800 dark:text-amber-200">Form Locked - Final Submission Complete</p>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  This order collection has been marked as final and is now read-only.
                </p>
              </div>
            </div>
            {canUnlock && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowUnlockDialog(true)}
                className="border-amber-600 text-amber-700 hover:bg-amber-100"
                data-testid="button-unlock-form"
              >
                <Unlock className="h-4 w-4 mr-2" />
                Unlock Form
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Unlock Dialog */}
      <Dialog open={showUnlockDialog} onOpenChange={setShowUnlockDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="h-5 w-5" />
              Unlock Order Collection Form
            </DialogTitle>
            <DialogDescription>
              This will reopen the form for editing. Please provide your initials and a reason for unlocking.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="unlock-initials">Your Initials *</Label>
              <Input
                id="unlock-initials"
                value={unlockInitials}
                onChange={(e) => setUnlockInitials(e.target.value.toUpperCase())}
                placeholder="ABC"
                maxLength={5}
                className="w-24 uppercase"
                data-testid="input-unlock-initials"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="unlock-reason">Reason for Unlocking *</Label>
              <Textarea
                id="unlock-reason"
                value={unlockReason}
                onChange={(e) => setUnlockReason(e.target.value)}
                placeholder="Explain why this form needs to be reopened..."
                className="min-h-[100px]"
                data-testid="textarea-unlock-reason"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setShowUnlockDialog(false);
                setUnlockReason("");
                setUnlockInitials("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!unlockInitials.trim() || !unlockReason.trim()) {
                  toast({
                    title: "Required Fields",
                    description: "Please provide both initials and a reason.",
                    variant: "destructive",
                  });
                  return;
                }
                unlockMutation.mutate({
                  initials: unlockInitials.trim(),
                  unlockReason: unlockReason.trim(),
                });
              }}
              disabled={unlockMutation.isPending}
              data-testid="button-confirm-unlock"
            >
              {unlockMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Unlocking...
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4 mr-2" />
                  Unlock Form
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Order Collection - {campaign.name}
          </CardTitle>
          <CardDescription className="space-y-1">
            <div>{campaign.organizationName}</div>
            {campaign.contactName && (
              <div className="flex items-center gap-1">
                <User className="h-3 w-3" />
                <span>POC: {campaign.contactName}</span>
              </div>
            )}
            <div className="text-xs">Enter quantities for each group below</div>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" data-testid="order-collection-table">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2 min-w-[200px]">
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      <span>Group Name</span>
                    </div>
                  </th>
                  {products.map(product => (
                    <th key={product.id} className="text-center p-2 min-w-[100px]">
                      <div className="flex flex-col items-center">
                        <span className="text-sm font-medium">{product.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ${parseFloat(product.fundraiserPrice).toFixed(2)}
                        </span>
                      </div>
                    </th>
                  ))}
                  <th className="text-center p-2 min-w-[80px]">Total Rollers</th>
                  <th className="text-center p-2 min-w-[90px]">$ Earned</th>
                  <th className="text-center p-2 min-w-[100px]">Total Revenue</th>
                  <th className="text-center p-2 min-w-[50px]"></th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group, groupIndex) => (
                  <tr key={groupIndex} className="border-b hover-elevate">
                    <td className="p-2">
                      <Input
                        value={group.groupName}
                        onChange={(e) => updateGroupName(groupIndex, e.target.value)}
                        placeholder="e.g., Grade 1 Room 1A"
                        className="w-full"
                        disabled={isFormLocked}
                        data-testid={`input-group-name-${groupIndex}`}
                      />
                    </td>
                    {products.map(product => (
                      <td key={product.id} className="p-2 text-center">
                        <Input
                          type="number"
                          min="0"
                          value={getQuantity(groupIndex, product.id) || ""}
                          onChange={(e) => updateQuantity(groupIndex, product.id, parseInt(e.target.value) || 0)}
                          className="w-20 mx-auto text-center"
                          disabled={isFormLocked}
                          data-testid={`input-quantity-${groupIndex}-${product.id}`}
                        />
                      </td>
                    ))}
                    <td className="p-2 text-center font-medium">
                      {getGroupTotal(groupIndex)}
                    </td>
                    <td className="p-2 text-center font-medium text-primary">
                      ${getGroupEarnings(groupIndex).toFixed(2)}
                    </td>
                    <td className="p-2 text-center font-medium">
                      ${getGroupRevenue(groupIndex).toFixed(2)}
                    </td>
                    <td className="p-2 text-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeGroup(groupIndex)}
                        disabled={groups.length === 1 || isFormLocked}
                        tabIndex={-1}
                        data-testid={`button-remove-group-${groupIndex}`}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/50">
                  <td className="p-2 font-medium">Product Totals</td>
                  {products.map(product => (
                    <td key={product.id} className="p-2 text-center font-medium">
                      {getProductTotal(product.id)}
                    </td>
                  ))}
                  <td className="p-2 text-center font-bold">
                    {getGrandTotal()}
                  </td>
                  <td className="p-2 text-center font-bold text-primary">
                    ${getGrandTotalEarnings().toFixed(2)}
                  </td>
                  <td className="p-2 text-center font-bold">
                    ${getGrandTotalRevenue().toFixed(2)}
                  </td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <Button
              variant="outline"
              onClick={addGroup}
              className="w-full sm:w-auto"
              disabled={isFormLocked}
              data-testid="button-add-group"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Another Group
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 gap-4 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Comments & Notes
            </CardTitle>
            <CardDescription>
              Add any notes or comments about this order
            </CardDescription>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2">
                <CheckCircle2 className={`h-4 w-4 ${isFinalSubmission ? 'text-primary' : 'text-muted-foreground'}`} />
                <Label htmlFor="final-submission" className="text-sm font-medium whitespace-nowrap">
                  Final Submission
                </Label>
              </div>
              <Switch
                id="final-submission"
                checked={isFinalSubmission}
                onCheckedChange={(checked) => {
                  setIsFinalSubmission(checked);
                  setHasChanges(true);
                  if (!checked) {
                    setFinalSubmissionComment("");
                  }
                }}
                disabled={isFormLocked}
                tabIndex={-1}
                data-testid="switch-final-submission"
              />
            </div>
            {isFinalSubmission && !isFormLocked && (
              <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg space-y-2">
                <Label htmlFor="final-submission-comment" className="text-sm font-medium flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary" />
                  Final Submission Comment *
                </Label>
                <Textarea
                  id="final-submission-comment"
                  value={finalSubmissionComment}
                  onChange={(e) => setFinalSubmissionComment(e.target.value)}
                  placeholder="Describe any notes about this final submission (e.g., 'All orders confirmed with coordinator on 1/15')..."
                  className="min-h-[80px] resize-none"
                  data-testid="textarea-final-submission-comment"
                />
                <p className="text-xs text-muted-foreground">
                  This comment will be recorded with your initials ({initials.toUpperCase() || "---"}) and a timestamp when saved.
                </p>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="poc-notes" className="flex items-center gap-1">
              <User className="h-4 w-4" />
              Coordinator Notes (for {campaign.contactName || "POC"})
            </Label>
            <Textarea
              id="poc-notes"
              placeholder={isFormLocked ? "Form is locked" : "Enter any notes or special instructions from the coordinator..."}
              value={pocNotes}
              onChange={(e) => {
                setPocNotes(e.target.value);
                setHasChanges(true);
              }}
              onFocus={(e) => {
                if (!isFormLocked && pocNotes.trim()) {
                  // Insert newline at start, place cursor at beginning for new entry on top
                  const newValue = "\n" + pocNotes;
                  setPocNotes(newValue);
                  setHasChanges(true);
                  // Move cursor to position 0 (before the newline we just added)
                  setTimeout(() => {
                    e.target.setSelectionRange(0, 0);
                  }, 0);
                }
              }}
              disabled={isFormLocked}
              className="min-h-[100px]"
              data-testid="textarea-poc-notes"
            />
            {isPocNotesDirty && !isFormLocked && (
              <div className="flex items-center justify-between gap-4">
                <p className={`text-xs ${pocNotesInitials.trim() ? 'text-muted-foreground' : 'text-amber-600'}`}>
                  Enter your initials to identify your note entry
                </p>
                <div className="flex items-center gap-2">
                  <Label htmlFor="poc-notes-initials" className="text-xs text-muted-foreground whitespace-nowrap">
                    Your initials:
                  </Label>
                  <Input
                    id="poc-notes-initials"
                    value={pocNotesInitials}
                    onChange={(e) => setPocNotesInitials(e.target.value.toUpperCase())}
                    placeholder="ABC"
                    className="w-16 h-7 text-xs text-center uppercase"
                    maxLength={5}
                    data-testid="input-poc-notes-initials"
                  />
                </div>
              </div>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ops-notes" className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              Operations / Admin Notes
            </Label>
            <Textarea
              id="ops-notes"
              placeholder={isFormLocked ? "Form is locked" : "Enter any internal notes for operations or admin staff..."}
              value={opsNotes}
              onChange={(e) => {
                setOpsNotes(e.target.value);
                setHasChanges(true);
              }}
              onFocus={(e) => {
                if (!isFormLocked && opsNotes.trim()) {
                  // Insert newline at start, place cursor at beginning for new entry on top
                  const newValue = "\n" + opsNotes;
                  setOpsNotes(newValue);
                  setHasChanges(true);
                  // Move cursor to position 0 (before the newline we just added)
                  setTimeout(() => {
                    e.target.setSelectionRange(0, 0);
                  }, 0);
                }
              }}
              disabled={isFormLocked}
              className="min-h-[100px]"
              data-testid="textarea-ops-notes"
            />
            {isOpsNotesDirty && !isFormLocked && (
              <div className="flex items-center justify-between gap-4">
                <p className={`text-xs ${opsNotesInitials.trim() ? 'text-muted-foreground' : 'text-amber-600'}`}>
                  Enter your initials to identify your note entry
                </p>
                <div className="flex items-center gap-2">
                  <Label htmlFor="ops-notes-initials" className="text-xs text-muted-foreground whitespace-nowrap">
                    Your initials:
                  </Label>
                  <Input
                    id="ops-notes-initials"
                    value={opsNotesInitials}
                    onChange={(e) => setOpsNotesInitials(e.target.value.toUpperCase())}
                    placeholder="ABC"
                    className="w-16 h-7 text-xs text-center uppercase"
                    maxLength={5}
                    data-testid="input-ops-notes-initials"
                  />
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Attachments Section */}
      <Card data-testid="attachments-section">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Paperclip className="h-5 w-5" />
            Attachments
          </CardTitle>
          <CardDescription>
            Attach supporting documents, images, or other files to this order form (e.g., tax exemption forms, signed agreements)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Upload button */}
          {!isFormLocked && (
            <div className="flex items-center gap-4">
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileUpload}
                className="hidden"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                data-testid="input-file-upload"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                data-testid="button-upload-attachment"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Uploading... {uploadProgress}%
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload File
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Attachments list */}
          {attachments.length > 0 ? (
            <div className="space-y-2">
              {attachments.map((attachment, index) => {
                const FileIcon = getFileIcon(attachment.contentType);
                const isImage = attachment.contentType.startsWith("image/");
                return (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-md border"
                    data-testid={`attachment-item-${index}`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <FileIcon className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{attachment.name}</p>
                        <p className="text-xs text-muted-foreground">{formatFileSize(attachment.size)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (isImage) {
                            setViewingAttachment(attachment);
                          } else {
                            window.open(attachment.path, "_blank");
                          }
                        }}
                        title={isImage ? "View image" : "Download file"}
                        data-testid={`button-view-attachment-${index}`}
                      >
                        {isImage ? <Eye className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                      </Button>
                      {!isFormLocked && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveAttachment(index)}
                          className="text-destructive hover:text-destructive"
                          title="Remove attachment"
                          tabIndex={-1}
                          data-testid={`button-remove-attachment-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No attachments yet. {!isFormLocked && "Click 'Upload File' to add documents."}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Image Viewer Dialog */}
      <Dialog open={!!viewingAttachment} onOpenChange={(open) => !open && setViewingAttachment(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Image className="h-5 w-5" />
              {viewingAttachment?.name}
            </DialogTitle>
          </DialogHeader>
          {viewingAttachment && (
            <div className="flex flex-col items-center gap-4">
              <div className="max-h-[70vh] overflow-auto">
                <img
                  src={viewingAttachment.path}
                  alt={viewingAttachment.name}
                  className="max-w-full h-auto rounded-md"
                  data-testid="image-viewer"
                />
              </div>
              <Button
                variant="outline"
                onClick={() => window.open(viewingAttachment.path, "_blank")}
                data-testid="button-open-full-size"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Open Full Size
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            Order Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-muted/50 rounded-md">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Package className="h-4 w-4" />
                <Label>Total Items</Label>
              </div>
              <div className="text-2xl font-bold" data-testid="text-total-items">
                {getGrandTotal()}
              </div>
            </div>
            <div className="p-4 bg-muted/50 rounded-md">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <DollarSign className="h-4 w-4" />
                <Label>Total Revenue</Label>
              </div>
              <div className="text-2xl font-bold" data-testid="text-total-revenue">
                ${getGrandTotalRevenue().toFixed(2)}
              </div>
            </div>
            <div className="p-4 bg-primary/10 rounded-md border border-primary/20">
              <div className="flex items-center gap-2 text-primary mb-1">
                <DollarSign className="h-4 w-4" />
                <Label>Estimated Earnings ({(profitPercentage * 100).toFixed(0)}%)</Label>
              </div>
              <div className="text-2xl font-bold text-primary" data-testid="text-estimated-earnings">
                ${getEstimatedProfit().toFixed(2)}
              </div>
            </div>
          </div>

          <div className="p-4 border rounded-md space-y-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <TrendingDown className="h-4 w-4" />
              <Label className="font-medium">Deductions (Optional)</Label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="delivery-fee" className="text-sm flex items-center gap-1">
                  <Truck className="h-3 w-3" />
                  Delivery Fee
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                  <Input
                    id="delivery-fee"
                    type="number"
                    min="0"
                    step="0.01"
                    value={deliveryFee || ""}
                    onChange={(e) => {
                      setDeliveryFee(parseFloat(e.target.value) || 0);
                      setHasChanges(true);
                    }}
                    className="pl-7"
                    placeholder="0.00"
                    disabled={isFormLocked}
                    data-testid="input-delivery-fee"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="transportation-fee" className="text-sm">Transportation</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                  <Input
                    id="transportation-fee"
                    type="number"
                    min="0"
                    step="0.01"
                    value={transportationFee || ""}
                    onChange={(e) => {
                      setTransportationFee(parseFloat(e.target.value) || 0);
                      setHasChanges(true);
                    }}
                    className="pl-7"
                    placeholder="0.00"
                    disabled={isFormLocked}
                    data-testid="input-transportation-fee"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="other-deductions" className="text-sm">Other Deductions</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                  <Input
                    id="other-deductions"
                    type="number"
                    min="0"
                    step="0.01"
                    value={otherDeductions || ""}
                    onChange={(e) => {
                      setOtherDeductions(parseFloat(e.target.value) || 0);
                      setHasChanges(true);
                    }}
                    className="pl-7"
                    placeholder="0.00"
                    disabled={isFormLocked}
                    data-testid="input-other-deductions"
                  />
                </div>
              </div>
            </div>
            {getTotalDeductions() > 0 && (
              <div className="flex justify-between items-center pt-2 border-t text-sm">
                <span className="text-muted-foreground">Total Deductions:</span>
                <span className="font-medium text-destructive">-${getTotalDeductions().toFixed(2)}</span>
              </div>
            )}
          </div>

          {/* West Virginia Tax Documentation Section */}
          {campaign.organizationState && 
           (campaign.organizationState.toUpperCase() === "WV" || 
            campaign.organizationState.toUpperCase() === "WEST VIRGINIA") && (
            <div className="p-4 border-2 border-amber-500 bg-amber-50 dark:bg-amber-950/30 rounded-md space-y-3" data-testid="wv-tax-section">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-6 w-6 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <h3 className="font-bold text-lg text-amber-800 dark:text-amber-300">
                    Attention: Exempt West Virginia Organizations
                  </h3>
                  <p className="text-amber-700 dark:text-amber-400 text-sm">
                    To avoid paying WV sales taxes, your organization must submit the required tax exemption documentation with this order form.
                  </p>
                  <a
                    href={`https://tax.wv.gov/documents/sst/f0003.pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-md transition-colors"
                    data-testid="link-wv-tax-form"
                  >
                    <FileText className="h-4 w-4" />
                    Download WV Tax Exemption Form (F0003)
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <p className="text-amber-600 dark:text-amber-500 text-xs mt-2">
                    Complete and submit this form with your order to claim tax exemption.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="p-4 border rounded-md space-y-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Package className="h-4 w-4" />
              <Label className="font-medium">Product Breakdown</Label>
            </div>
            {/* Column headers */}
            <div className="flex justify-between items-center text-xs text-muted-foreground border-b pb-2">
              <span>Product</span>
              <div className="flex items-center gap-4">
                <span className="w-16 text-center">Units</span>
                <span className="w-20 text-right">Revenue</span>
                <span className="w-20 text-right">Earnings</span>
              </div>
            </div>
            <div className="space-y-2">
              {products.map(product => {
                const qty = getProductTotal(product.id);
                if (qty === 0) return null;
                const revenue = qty * parseFloat(product.fundraiserPrice);
                const earnings = revenue * profitPercentage;
                return (
                  <div key={product.id} className="flex justify-between items-center text-sm">
                    <span>{product.name}</span>
                    <div className="flex items-center gap-4">
                      <span className="w-16 text-center text-muted-foreground">{qty}</span>
                      <span className="w-20 text-right">${revenue.toFixed(2)}</span>
                      <span className="w-20 text-right text-primary">${earnings.toFixed(2)}</span>
                    </div>
                  </div>
                );
              })}
              {getGrandTotal() === 0 && (
                <p className="text-sm text-muted-foreground text-center py-2">No products added yet</p>
              )}
            </div>
            {getGrandTotal() > 0 && (
              <>
                <div className="flex justify-between items-center pt-2 border-t font-medium">
                  <span>Gross Earnings</span>
                  <span className="text-primary">${getGrandTotalEarnings().toFixed(2)}</span>
                </div>
                {getTotalDeductions() > 0 && (
                  <>
                    <div className="flex justify-between items-center text-sm text-destructive">
                      <span>Less: Deductions</span>
                      <span>-${getTotalDeductions().toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t font-bold text-lg">
                      <span>Net Earnings</span>
                      <span className="text-primary">${getNetEarnings().toFixed(2)}</span>
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          {saveHistory.length > 0 && (
            <div className="p-4 border rounded-md space-y-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <History className="h-4 w-4" />
                <Label className="font-medium">Save History</Label>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {saveHistory.slice(0, 5).map((save) => (
                  <div 
                    key={save.id} 
                    className="flex items-center justify-between text-sm py-2 px-2 border-b last:border-0 hover-elevate rounded cursor-pointer"
                    onClick={() => setSelectedHistoryItem(save)}
                    data-testid={`history-item-${save.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <Eye className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium bg-muted px-2 py-0.5 rounded">
                        {save.savedByInitials}
                      </span>
                      {save.isFinalSubmission && (
                        <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">Final</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-muted-foreground">
                      <span>{save.totalRollers || 0} items</span>
                      <span>${parseFloat(save.totalRevenue || "0").toFixed(2)}</span>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span className="text-xs">
                          {save.savedAt ? new Date(save.savedAt).toLocaleString() : "Unknown"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col sm:flex-row gap-3 justify-between">
          <p className="text-sm text-muted-foreground">
            {isFormLocked 
              ? "This form is locked (Final Submission completed)"
              : `Your organization keeps ${(profitPercentage * 100).toFixed(0)}% of all sales`
            }
          </p>
          <div className="flex items-center gap-3">
            {!isFormLocked && (
              <div className="flex items-center gap-2">
                <Label htmlFor="initials" className="text-sm whitespace-nowrap">Your Initials:</Label>
                <Input
                  id="initials"
                  value={initials}
                  onChange={(e) => setInitials(e.target.value.toUpperCase())}
                  placeholder="ABC"
                  className="w-20 text-center uppercase"
                  maxLength={5}
                  data-testid="input-initials"
                />
              </div>
            )}
            <Button
              variant="outline"
              onClick={() => {
                const goBack = () => {
                  if (window.history.length > 1) {
                    window.history.back();
                  } else {
                    window.close();
                  }
                };
                if (hasChanges) {
                  if (window.confirm("You have unsaved changes. Are you sure you want to close?")) {
                    goBack();
                  }
                } else {
                  goBack();
                }
              }}
              data-testid="button-close-orders"
            >
              <X className="h-4 w-4 mr-2" />
              Close
            </Button>
            {!isFormLocked && (
              <Button
                onClick={handleSave}
                disabled={saveMutation.isPending || !hasChanges || !initials.trim()}
                data-testid="button-save-orders"
              >
                <Save className="h-4 w-4 mr-2" />
                {saveMutation.isPending ? "Saving..." : "Save Orders"}
              </Button>
            )}
          </div>
        </CardFooter>
      </Card>

      {/* History Detail Dialog */}
      <Dialog open={!!selectedHistoryItem} onOpenChange={() => setSelectedHistoryItem(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Save History Entry
            </DialogTitle>
            <DialogDescription>
              {selectedHistoryItem && (
                <span>
                  Saved by <span className="font-semibold">{selectedHistoryItem.savedByInitials}</span> on{" "}
                  {selectedHistoryItem.savedAt 
                    ? new Date(selectedHistoryItem.savedAt).toLocaleString() 
                    : "Unknown date"}
                  {selectedHistoryItem.isFinalSubmission && (
                    <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">Final Submission</span>
                  )}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          {selectedHistoryItem && (
            <div className="space-y-6 mt-4">
              {/* Summary Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 border rounded-md">
                  <p className="text-xs text-muted-foreground">Total Rollers</p>
                  <p className="text-lg font-semibold">{selectedHistoryItem.totalRollers || 0}</p>
                </div>
                <div className="p-3 border rounded-md">
                  <p className="text-xs text-muted-foreground">Total Revenue</p>
                  <p className="text-lg font-semibold">${parseFloat(selectedHistoryItem.totalRevenue || "0").toFixed(2)}</p>
                </div>
                <div className="p-3 border rounded-md">
                  <p className="text-xs text-muted-foreground">Total Earnings</p>
                  <p className="text-lg font-semibold text-green-600">${parseFloat(selectedHistoryItem.totalEarnings || "0").toFixed(2)}</p>
                </div>
                <div className="p-3 border rounded-md">
                  <p className="text-xs text-muted-foreground">Net Earnings</p>
                  <p className="text-lg font-semibold text-green-600">
                    ${(
                      parseFloat(selectedHistoryItem.totalEarnings || "0") -
                      parseFloat(selectedHistoryItem.deliveryFee || "0") -
                      parseFloat(selectedHistoryItem.transportationFee || "0") -
                      parseFloat(selectedHistoryItem.otherDeductions || "0")
                    ).toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Deductions if any */}
              {(parseFloat(selectedHistoryItem.deliveryFee || "0") > 0 ||
                parseFloat(selectedHistoryItem.transportationFee || "0") > 0 ||
                parseFloat(selectedHistoryItem.otherDeductions || "0") > 0) && (
                <div className="p-3 border rounded-md bg-muted/50">
                  <p className="text-sm font-medium mb-2">Deductions Applied</p>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Delivery Fee:</span>{" "}
                      <span className="font-medium">${parseFloat(selectedHistoryItem.deliveryFee || "0").toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Transportation:</span>{" "}
                      <span className="font-medium">${parseFloat(selectedHistoryItem.transportationFee || "0").toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Other:</span>{" "}
                      <span className="font-medium">${parseFloat(selectedHistoryItem.otherDeductions || "0").toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Order Groups Table */}
              {selectedHistoryItem.snapshotData && selectedHistoryItem.snapshotData.length > 0 ? (
                <div>
                  <h4 className="font-medium mb-3">Order Groups at Time of Save</h4>
                  <div className="border rounded-md overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[200px]">Group Name</TableHead>
                          {data?.products.map((product) => (
                            <TableHead key={product.id} className="text-center">
                              {product.name}
                            </TableHead>
                          ))}
                          <TableHead className="text-right">Total Items</TableHead>
                          <TableHead className="text-right">Revenue</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedHistoryItem.snapshotData.map((group, idx) => {
                          const groupTotalItems = group.lineItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
                          const groupRevenue = group.lineItems.reduce((sum, item) => {
                            const product = data?.products.find(p => p.id === item.productId);
                            return sum + (item.quantity || 0) * parseFloat(product?.fundraiserPrice || "0");
                          }, 0);
                          return (
                            <TableRow key={idx}>
                              <TableCell className="font-medium">{group.groupName || "(Unnamed)"}</TableCell>
                              {data?.products.map((product) => {
                                const lineItem = group.lineItems.find(li => li.productId === product.id);
                                return (
                                  <TableCell key={product.id} className="text-center">
                                    {lineItem?.quantity || 0}
                                  </TableCell>
                                );
                              })}
                              <TableCell className="text-right font-medium">{groupTotalItems}</TableCell>
                              <TableCell className="text-right font-medium">${groupRevenue.toFixed(2)}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 text-muted-foreground border rounded-md">
                  No order group data available for this save
                </div>
              )}

              <div className="flex justify-end">
                <Button variant="outline" onClick={() => setSelectedHistoryItem(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
