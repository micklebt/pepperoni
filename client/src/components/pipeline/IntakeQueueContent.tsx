import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/contexts/AuthContext";
import type { FormSubmission } from "@shared/schema";
import { 
  ClipboardList, 
  CheckCircle2, 
  XCircle, 
  Eye,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Truck,
  FileText,
  RefreshCw,
  ExternalLink,
  Copy,
  LinkIcon,
  Search,
  X,
  MessageSquare,
  AlertTriangle,
  Pencil,
  Send,
  Trash2,
  Save,
  Filter,
  ChevronDown
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";

interface IntakeNote {
  id: string;
  submissionId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  content: string;
  noteType: string;
  createdAt: string;
  updatedAt: string;
}

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  needs_review: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
};

const statusDotColors: Record<string, string> = {
  pending: "bg-yellow-500",
  approved: "bg-green-500",
  rejected: "bg-red-500",
  needs_review: "bg-blue-500",
};

const statusLabels: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  needs_review: "Needs Review",
};

const intakeStatusOrder = ["pending", "needs_review", "approved", "rejected"];

const intakeLegendItems = intakeStatusOrder.map((status) => ({
  key: status,
  label: statusLabels[status],
  colorClass: statusDotColors[status],
}));

const noteTypeColors: Record<string, string> = {
  comment: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  concern: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  edit_note: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  status_change: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
};

const noteTypeLabels: Record<string, string> = {
  comment: "Comment",
  concern: "Concern",
  edit_note: "Edit",
  status_change: "Status Change",
};

export function IntakeQueueContent() {
  const { toast } = useToast();
  const { isAuthenticated, user } = useAuth();
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubmission, setSelectedSubmission] = useState<FormSubmission | null>(null);
  const [showDetailSheet, setShowDetailSheet] = useState(false);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  const [activeTab, setActiveTab] = useState("details");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [newNoteType, setNewNoteType] = useState<string>("comment");
  const [editFormData, setEditFormData] = useState<Partial<FormSubmission>>({});
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editNote, setEditNote] = useState("");

  const getShareableLink = (token: string) => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/intake?ref=${token}`;
  };

  const copyShareableLink = (token: string) => {
    const link = getShareableLink(token);
    navigator.clipboard.writeText(link).then(() => {
      toast({
        title: "Link Copied",
        description: "Shareable intake form link copied to clipboard.",
      });
    }).catch(() => {
      toast({
        title: "Copy Failed",
        description: "Could not copy to clipboard. Please copy manually.",
        variant: "destructive",
      });
    });
  };

  const { data: submissions, isLoading, refetch } = useQuery<FormSubmission[]>({
    queryKey: ["/api/intake/submissions"],
    enabled: isAuthenticated,
  });

  const filteredSubmissions = (submissions || []).filter(sub => {
    // Status filter - empty array means show all
    if (selectedStatuses.length > 0) {
      const status = sub.status || 'pending';
      if (!selectedStatuses.includes(status)) return false;
    }
    
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        sub.organizationName?.toLowerCase().includes(query) ||
        sub.primaryContactFirstName?.toLowerCase().includes(query) ||
        sub.primaryContactLastName?.toLowerCase().includes(query) ||
        sub.primaryContactEmail?.toLowerCase().includes(query)
      );
    }
    return true;
  });

  const approveMutation = useMutation({
    mutationFn: async ({ id, createCampaign, reviewNotes }: { id: string; createCampaign: boolean; reviewNotes?: string }) => {
      const response = await apiRequest("PUT", `/api/intake/submissions/${id}/approve`, { 
        createCampaign, 
        reviewNotes 
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Submission Approved",
        description: `Created organization: ${data.organization?.name}`,
      });
      queryClient.invalidateQueries({ predicate: (query) => (query.queryKey[0] as string)?.startsWith("/api/intake/submissions") });
      setShowApproveDialog(false);
      setShowDetailSheet(false);
      setSelectedSubmission(null);
      setReviewNotes("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to approve submission",
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reviewNotes }: { id: string; reviewNotes?: string }) => {
      const response = await apiRequest("PUT", `/api/intake/submissions/${id}/reject`, { reviewNotes });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Submission Rejected",
        description: "The submission has been rejected.",
      });
      queryClient.invalidateQueries({ predicate: (query) => (query.queryKey[0] as string)?.startsWith("/api/intake/submissions") });
      setShowRejectDialog(false);
      setShowDetailSheet(false);
      setSelectedSubmission(null);
      setReviewNotes("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to reject submission",
        variant: "destructive",
      });
    },
  });

  const needsReviewMutation = useMutation({
    mutationFn: async ({ id, reviewNotes }: { id: string; reviewNotes?: string }) => {
      const response = await apiRequest("PUT", `/api/intake/submissions/${id}/needs-review`, { reviewNotes });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Flagged for Review",
        description: "The submission has been flagged for further review.",
      });
      queryClient.invalidateQueries({ predicate: (query) => (query.queryKey[0] as string)?.startsWith("/api/intake/submissions") });
      setShowDetailSheet(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to flag submission",
        variant: "destructive",
      });
    },
  });

  // Notes query - only fetch when a submission is selected
  const { data: notes, refetch: refetchNotes } = useQuery<IntakeNote[]>({
    queryKey: ["/api/intake/submissions", selectedSubmission?.id, "notes"],
    queryFn: async () => {
      if (!selectedSubmission?.id) return [];
      const res = await fetch(`/api/intake/submissions/${selectedSubmission.id}/notes`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch notes");
      return res.json();
    },
    enabled: !!selectedSubmission?.id && showDetailSheet,
  });

  // Add note mutation
  const addNoteMutation = useMutation({
    mutationFn: async ({ submissionId, content, noteType }: { submissionId: string; content: string; noteType: string }) => {
      const response = await apiRequest("POST", `/api/intake/submissions/${submissionId}/notes`, { content, noteType });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Note Added", description: "Your note has been added." });
      refetchNotes();
      setNewNoteContent("");
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to add note", variant: "destructive" });
    },
  });

  // Delete note mutation
  const deleteNoteMutation = useMutation({
    mutationFn: async ({ submissionId, noteId }: { submissionId: string; noteId: string }) => {
      const response = await apiRequest("DELETE", `/api/intake/submissions/${submissionId}/notes/${noteId}`);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Note Deleted" });
      refetchNotes();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to delete note", variant: "destructive" });
    },
  });

  // Update submission mutation
  const updateSubmissionMutation = useMutation({
    mutationFn: async ({ id, data, editNote }: { id: string; data: Partial<FormSubmission>; editNote?: string }) => {
      const response = await apiRequest("PUT", `/api/intake/submissions/${id}`, { ...data, editNote });
      return response.json();
    },
    onSuccess: (updatedSubmission) => {
      toast({ title: "Submission Updated", description: "Changes have been saved." });
      queryClient.invalidateQueries({ predicate: (query) => (query.queryKey[0] as string)?.startsWith("/api/intake/submissions") });
      setSelectedSubmission(updatedSubmission);
      setShowEditDialog(false);
      setEditNote("");
      refetchNotes();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update submission", variant: "destructive" });
    },
  });

  // Initialize edit form when opening edit dialog
  useEffect(() => {
    if (showEditDialog && selectedSubmission) {
      setEditFormData({
        organizationName: selectedSubmission.organizationName,
        reasonForFundraiser: selectedSubmission.reasonForFundraiser,
        leadSource: selectedSubmission.leadSource,
        primaryContactFirstName: selectedSubmission.primaryContactFirstName,
        primaryContactLastName: selectedSubmission.primaryContactLastName,
        primaryContactPhone: selectedSubmission.primaryContactPhone,
        primaryContactEmail: selectedSubmission.primaryContactEmail,
        city: selectedSubmission.city,
        state: selectedSubmission.state,
        zipCode: selectedSubmission.zipCode,
        deliveryAddress: selectedSubmission.deliveryAddress,
        additionalNotes: selectedSubmission.additionalNotes,
      });
    }
  }, [showEditDialog, selectedSubmission]);

  const handleViewSubmission = (submission: FormSubmission) => {
    setSelectedSubmission(submission);
    setActiveTab("details");
    setShowDetailSheet(true);
  };

  const handleAddNote = () => {
    if (!selectedSubmission || !newNoteContent.trim()) return;
    addNoteMutation.mutate({
      submissionId: selectedSubmission.id,
      content: newNoteContent.trim(),
      noteType: newNoteType,
    });
  };

  const handleSaveEdit = () => {
    if (!selectedSubmission) return;
    updateSubmissionMutation.mutate({
      id: selectedSubmission.id,
      data: editFormData,
      editNote: editNote.trim() || undefined,
    });
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return "—";
    return format(new Date(date), "MMM d, yyyy h:mm a");
  };

  return (
    <div className="space-y-4">
      {/* Interactive status filter legend */}
      <Card className="bg-muted/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Intake status guide</CardTitle>
          <p className="text-xs text-muted-foreground">Click to filter by status. Each colored dot matches an intake stage.</p>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-wrap gap-2">
            {intakeLegendItems.map((item) => {
              const isSelected = selectedStatuses.length === 0 || selectedStatuses.includes(item.key);
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setSelectedStatuses(prev => {
                      if (prev.length === 0) {
                        // Currently showing all - deselect this one
                        return intakeStatusOrder.filter(s => s !== item.key);
                      }
                      return prev.includes(item.key)
                        ? prev.filter(s => s !== item.key)
                        : [...prev, item.key];
                    });
                  }}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-all ${
                    isSelected 
                      ? 'border-primary bg-primary/10 hover:bg-primary/20' 
                      : 'border-border bg-background opacity-50 hover:opacity-75'
                  }`}
                  data-testid={`filter-intake-status-${item.key}`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${item.colorClass}`} />
                  <span className={isSelected ? 'text-foreground' : 'text-muted-foreground'}>{item.label}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search submissions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 w-48"
              data-testid="input-queue-search"
            />
            {searchQuery && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1 h-6 w-6"
                onClick={() => setSearchQuery("")}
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
                data-testid="button-queue-status-filter"
              >
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4" />
                  <span>
                    {selectedStatuses.length === 0 
                      ? "All Statuses" 
                      : selectedStatuses.includes("__none__")
                        ? "None Selected"
                        : `${selectedStatuses.length} Selected`}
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
                      onClick={() => setSelectedStatuses([])}
                      data-testid="button-queue-select-all-statuses"
                    >
                      All
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs px-2"
                      onClick={() => setSelectedStatuses(["__none__"])}
                      data-testid="button-queue-clear-all-statuses"
                    >
                      None
                    </Button>
                  </div>
                </div>
                {intakeStatusOrder.map(status => (
                  <div key={status} className="flex items-center gap-2">
                    <Checkbox
                      id={`queue-status-${status}`}
                      checked={selectedStatuses.length === 0 || selectedStatuses.includes(status)}
                      onCheckedChange={(checked) => {
                        setSelectedStatuses(prev => {
                          if (prev.length === 0) {
                            // Currently showing all - deselect this one
                            return intakeStatusOrder.filter(s => s !== status);
                          }
                          return checked
                            ? [...prev, status]
                            : prev.filter(s => s !== status);
                        });
                      }}
                      data-testid={`checkbox-queue-status-${status}`}
                    />
                    <label
                      htmlFor={`queue-status-${status}`}
                      className="flex items-center gap-2 text-sm cursor-pointer flex-1"
                    >
                      <div className={`w-2 h-2 rounded-full ${statusDotColors[status]}`} />
                      {statusLabels[status]}
                    </label>
                  </div>
                ))}
              </div>
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="icon" onClick={() => refetch()} data-testid="button-queue-refresh">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{filteredSubmissions.length} submissions</span>
          <Link href="/intake">
            <Button variant="outline" size="sm" className="gap-2" data-testid="button-open-intake-form">
              <ExternalLink className="w-4 h-4" />
              Open Intake Form
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <ClipboardList className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No submissions found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Primary Contact</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSubmissions.map((submission) => (
                  <TableRow 
                    key={submission.id} 
                    data-testid={`row-submission-${submission.id}`}
                    className="cursor-pointer hover-elevate"
                    onClick={() => handleViewSubmission(submission)}
                  >
                    <TableCell className="font-medium">
                      {submission.organizationName}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div>{submission.primaryContactFirstName} {submission.primaryContactLastName}</div>
                        <div className="text-muted-foreground">{submission.primaryContactEmail}</div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(submission.submittedAt)}
                    </TableCell>
                    <TableCell>
                      <Badge className={statusColors[submission.status || 'pending']}>
                        {statusLabels[submission.status || 'pending']}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewSubmission(submission)}
                          data-testid={`button-view-${submission.id}`}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View
                        </Button>
                        {submission.status === 'pending' && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-green-600 hover:text-green-700 hover:bg-green-50"
                              onClick={() => {
                                setSelectedSubmission(submission);
                                setShowApproveDialog(true);
                              }}
                              data-testid={`button-approve-${submission.id}`}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => {
                                setSelectedSubmission(submission);
                                setShowRejectDialog(true);
                              }}
                              data-testid={`button-reject-${submission.id}`}
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet open={showDetailSheet} onOpenChange={setShowDetailSheet}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <div className="flex items-center justify-between">
              <SheetTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Submission Details
              </SheetTitle>
              {selectedSubmission && (selectedSubmission.status === 'pending' || selectedSubmission.status === 'needs_review') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowEditDialog(true)}
                  data-testid="button-edit-submission"
                >
                  <Pencil className="w-4 h-4 mr-1" />
                  Edit
                </Button>
              )}
            </div>
            <SheetDescription>
              Review information, add notes, and manage this intake form
            </SheetDescription>
          </SheetHeader>

          {selectedSubmission && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-4">
                <Badge className={statusColors[selectedSubmission.status || 'pending']}>
                  {statusLabels[selectedSubmission.status || 'pending']}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  {formatDate(selectedSubmission.submittedAt)}
                </span>
              </div>

              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="details" data-testid="tab-details">Details</TabsTrigger>
                  <TabsTrigger value="notes" data-testid="tab-notes" className="gap-1">
                    Notes
                    {notes && notes.length > 0 && (
                      <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                        {notes.length}
                      </Badge>
                    )}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="mt-4 space-y-4">
                  <Card className="bg-muted/50">
                    <CardContent className="pt-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <LinkIcon className="w-4 h-4 text-muted-foreground" />
                          <span className="text-sm font-medium">Submission Reference</span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyShareableLink(selectedSubmission.token)}
                          data-testid="button-copy-link"
                        >
                          <Copy className="w-3 h-3 mr-1" />
                          Copy Link
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2 font-mono break-all">
                        {getShareableLink(selectedSubmission.token)}
                      </p>
                    </CardContent>
                  </Card>

                  {selectedSubmission.status === 'approved' && (
                    <Card className="bg-green-50 dark:bg-green-900/20 border-green-200">
                      <CardContent className="pt-4 space-y-2">
                        <h4 className="font-medium text-green-800 dark:text-green-200">Created Entities</h4>
                        {selectedSubmission.createdOrganizationId && (
                          <div className="flex items-center gap-2 text-sm">
                            <Building2 className="w-4 h-4" />
                            <span>Organization created</span>
                            <Link href="/" className="text-primary hover:underline inline-flex items-center gap-1">
                              View <ExternalLink className="w-3 h-3" />
                            </Link>
                          </div>
                        )}
                        {selectedSubmission.createdContactId && (
                          <div className="flex items-center gap-2 text-sm">
                            <User className="w-4 h-4" />
                            <span>Contact created</span>
                          </div>
                        )}
                        {selectedSubmission.createdCampaignId && (
                          <div className="flex items-center gap-2 text-sm">
                            <Calendar className="w-4 h-4" />
                            <span>Campaign created</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  <div className="space-y-4">
                    <div>
                      <h4 className="font-medium flex items-center gap-2 mb-3">
                        <Building2 className="w-4 h-4" />
                        Organization
                      </h4>
                      <div className="grid gap-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Name</span>
                          <span className="font-medium">{selectedSubmission.organizationName}</span>
                        </div>
                        {selectedSubmission.reasonForFundraiser && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Reason</span>
                            <span>{selectedSubmission.reasonForFundraiser}</span>
                          </div>
                        )}
                        {selectedSubmission.leadSource && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Lead Source</span>
                            <span>{selectedSubmission.leadSource}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-medium flex items-center gap-2 mb-3">
                        <User className="w-4 h-4" />
                        Primary Contact
                      </h4>
                      <div className="grid gap-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Name</span>
                          <span className="font-medium">{selectedSubmission.primaryContactFirstName} {selectedSubmission.primaryContactLastName}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground">Email</span>
                          <a href={`mailto:${selectedSubmission.primaryContactEmail}`} className="text-primary hover:underline flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            {selectedSubmission.primaryContactEmail}
                          </a>
                        </div>
                        {selectedSubmission.primaryContactPhone && (
                          <div className="flex justify-between items-center">
                            <span className="text-muted-foreground">Phone</span>
                            <a href={`tel:${selectedSubmission.primaryContactPhone}`} className="text-primary hover:underline flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {selectedSubmission.primaryContactPhone}
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    {(selectedSubmission.secondaryContactFirstName || selectedSubmission.secondaryContactLastName) && (
                      <div>
                        <h4 className="font-medium flex items-center gap-2 mb-3">
                          <User className="w-4 h-4" />
                          Secondary Contact
                        </h4>
                        <div className="grid gap-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Name</span>
                            <span className="font-medium">{selectedSubmission.secondaryContactFirstName} {selectedSubmission.secondaryContactLastName}</span>
                          </div>
                          {selectedSubmission.secondaryContactEmail && (
                            <div className="flex justify-between items-center">
                              <span className="text-muted-foreground">Email</span>
                              <a href={`mailto:${selectedSubmission.secondaryContactEmail}`} className="text-primary hover:underline flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                {selectedSubmission.secondaryContactEmail}
                              </a>
                            </div>
                          )}
                          {selectedSubmission.secondaryContactPhone && (
                            <div className="flex justify-between items-center">
                              <span className="text-muted-foreground">Phone</span>
                              <a href={`tel:${selectedSubmission.secondaryContactPhone}`} className="text-primary hover:underline flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {selectedSubmission.secondaryContactPhone}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {(selectedSubmission.city || selectedSubmission.deliveryAddress) && (
                      <div>
                        <h4 className="font-medium flex items-center gap-2 mb-3">
                          <Truck className="w-4 h-4" />
                          Delivery Info
                        </h4>
                        <div className="grid gap-2 text-sm">
                          {selectedSubmission.deliveryAddress && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Address</span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {selectedSubmission.deliveryAddress}
                              </span>
                            </div>
                          )}
                          {(selectedSubmission.city || selectedSubmission.state || selectedSubmission.zipCode) && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Location</span>
                              <span>{[selectedSubmission.city, selectedSubmission.state, selectedSubmission.zipCode].filter(Boolean).join(", ")}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {selectedSubmission.reviewNotes && (
                      <div>
                        <h4 className="font-medium flex items-center gap-2 mb-3">
                          <FileText className="w-4 h-4" />
                          Review Notes
                        </h4>
                        <p className="text-sm bg-muted p-3 rounded-md">{selectedSubmission.reviewNotes}</p>
                      </div>
                    )}
                  </div>

                  {(selectedSubmission.status === 'pending' || selectedSubmission.status === 'needs_review') && (
                    <div className="flex gap-2 pt-4 border-t">
                      <Button
                        variant="default"
                        className="flex-1 gap-2"
                        onClick={() => setShowApproveDialog(true)}
                        data-testid="button-approve"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Approve
                      </Button>
                      {selectedSubmission.status === 'pending' && (
                        <Button
                          variant="outline"
                          className="flex-1 gap-2"
                          onClick={() => needsReviewMutation.mutate({ id: selectedSubmission.id })}
                          disabled={needsReviewMutation.isPending}
                          data-testid="button-flag-review"
                        >
                          Flag for Review
                        </Button>
                      )}
                      <Button
                        variant="destructive"
                        className="flex-1 gap-2"
                        onClick={() => setShowRejectDialog(true)}
                        data-testid="button-reject"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </Button>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="notes" className="mt-4 space-y-4">
                  <Card>
                    <CardContent className="pt-4">
                      <h4 className="font-medium mb-3">Add Staff Note</h4>
                      <div className="space-y-3">
                        <div className="flex gap-2">
                          <Select value={newNoteType} onValueChange={setNewNoteType}>
                            <SelectTrigger className="w-32" data-testid="select-note-type">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="comment">
                                <span className="flex items-center gap-1">
                                  <MessageSquare className="w-3 h-3" />
                                  Comment
                                </span>
                              </SelectItem>
                              <SelectItem value="concern">
                                <span className="flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" />
                                  Concern
                                </span>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Textarea
                          placeholder="Add a note, comment, or concern about this submission..."
                          value={newNoteContent}
                          onChange={(e) => setNewNoteContent(e.target.value)}
                          className="min-h-[80px]"
                          data-testid="input-new-note"
                        />
                        <Button
                          onClick={handleAddNote}
                          disabled={!newNoteContent.trim() || addNoteMutation.isPending}
                          className="gap-2"
                          data-testid="button-add-note"
                        >
                          <Send className="w-4 h-4" />
                          {addNoteMutation.isPending ? "Adding..." : "Add Note"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="space-y-3">
                    <h4 className="font-medium flex items-center gap-2">
                      <MessageSquare className="w-4 h-4" />
                      Staff Notes ({notes?.length || 0})
                    </h4>
                    {!notes || notes.length === 0 ? (
                      <Card className="bg-muted/50">
                        <CardContent className="pt-4 text-center text-muted-foreground">
                          <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
                          <p className="text-sm">No notes yet. Add your first note above.</p>
                        </CardContent>
                      </Card>
                    ) : (
                      notes.map((note) => (
                        <Card key={note.id} data-testid={`note-${note.id}`}>
                          <CardContent className="pt-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <Badge className={noteTypeColors[note.noteType] || noteTypeColors.comment}>
                                    {noteTypeLabels[note.noteType] || "Note"}
                                  </Badge>
                                  <span className="text-sm font-medium">
                                    {note.authorName || note.authorUsername}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {formatDistanceToNow(new Date(note.createdAt), { addSuffix: true })}
                                  </span>
                                </div>
                                <p className="text-sm whitespace-pre-wrap">{note.content}</p>
                              </div>
                              {(note.authorId === user?.id || user?.role === 'admin') && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-muted-foreground hover:text-destructive"
                                  onClick={() => deleteNoteMutation.mutate({
                                    submissionId: selectedSubmission.id,
                                    noteId: note.id,
                                  })}
                                  disabled={deleteNoteMutation.isPending}
                                  data-testid={`button-delete-note-${note.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Submission</DialogTitle>
            <DialogDescription>
              This will create an organization and contact from this submission.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Review Notes (optional)</Label>
              <Textarea
                placeholder="Add any notes about this approval..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                data-testid="input-approve-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApproveDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => selectedSubmission && approveMutation.mutate({ 
                id: selectedSubmission.id, 
                createCampaign: true,
                reviewNotes 
              })}
              disabled={approveMutation.isPending}
              data-testid="button-confirm-approve"
            >
              {approveMutation.isPending ? "Approving..." : "Approve & Create Campaign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Submission</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject this submission?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Reason for Rejection</Label>
              <Textarea
                placeholder="Add a reason for rejecting this submission..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                data-testid="input-reject-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedSubmission && rejectMutation.mutate({ 
                id: selectedSubmission.id, 
                reviewNotes 
              })}
              disabled={rejectMutation.isPending}
              data-testid="button-confirm-reject"
            >
              {rejectMutation.isPending ? "Rejecting..." : "Reject Submission"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Submission</DialogTitle>
            <DialogDescription>
              Make changes to this intake submission. An edit note will be recorded.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Organization Name</Label>
              <Input
                value={editFormData.organizationName || ""}
                onChange={(e) => setEditFormData(prev => ({ ...prev, organizationName: e.target.value }))}
                data-testid="input-edit-org-name"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>First Name</Label>
                <Input
                  value={editFormData.primaryContactFirstName || ""}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, primaryContactFirstName: e.target.value }))}
                  data-testid="input-edit-first-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Last Name</Label>
                <Input
                  value={editFormData.primaryContactLastName || ""}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, primaryContactLastName: e.target.value }))}
                  data-testid="input-edit-last-name"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={editFormData.primaryContactEmail || ""}
                onChange={(e) => setEditFormData(prev => ({ ...prev, primaryContactEmail: e.target.value }))}
                data-testid="input-edit-email"
              />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input
                value={editFormData.primaryContactPhone || ""}
                onChange={(e) => setEditFormData(prev => ({ ...prev, primaryContactPhone: e.target.value }))}
                data-testid="input-edit-phone"
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>City</Label>
                <Input
                  value={editFormData.city || ""}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, city: e.target.value }))}
                  data-testid="input-edit-city"
                />
              </div>
              <div className="space-y-2">
                <Label>State</Label>
                <Input
                  value={editFormData.state || ""}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, state: e.target.value }))}
                  data-testid="input-edit-state"
                />
              </div>
              <div className="space-y-2">
                <Label>ZIP</Label>
                <Input
                  value={editFormData.zipCode || ""}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, zipCode: e.target.value }))}
                  data-testid="input-edit-zip"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Delivery Address</Label>
              <Input
                value={editFormData.deliveryAddress || ""}
                onChange={(e) => setEditFormData(prev => ({ ...prev, deliveryAddress: e.target.value }))}
                data-testid="input-edit-address"
              />
            </div>
            <div className="space-y-2">
              <Label>Additional Notes</Label>
              <Textarea
                value={editFormData.additionalNotes || ""}
                onChange={(e) => setEditFormData(prev => ({ ...prev, additionalNotes: e.target.value }))}
                data-testid="input-edit-notes"
              />
            </div>
            <div className="space-y-2 pt-2 border-t">
              <Label>Edit Note (optional)</Label>
              <Textarea
                placeholder="Describe what you changed and why..."
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                data-testid="input-edit-reason"
              />
              <p className="text-xs text-muted-foreground">This note will be recorded in the submission history.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveEdit}
              disabled={updateSubmissionMutation.isPending}
              className="gap-2"
              data-testid="button-save-edit"
            >
              <Save className="w-4 h-4" />
              {updateSubmissionMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
