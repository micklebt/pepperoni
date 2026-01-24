import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { NavHeader } from "@/components/NavHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { FormSubmission } from "@shared/schema";
import { 
  ClipboardList, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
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
  LinkIcon
} from "lucide-react";
import { format } from "date-fns";
import { Link } from "wouter";

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  needs_review: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
};

const statusLabels: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  needs_review: "Needs Review",
};

export default function IntakeApprovalQueue() {
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedSubmission, setSelectedSubmission] = useState<FormSubmission | null>(null);
  const [showDetailSheet, setShowDetailSheet] = useState(false);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");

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
    queryKey: ["/api/intake/submissions", statusFilter !== "all" ? `?status=${statusFilter}` : ""],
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
      queryClient.invalidateQueries({ queryKey: ["/api/intake/submissions"] });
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
      queryClient.invalidateQueries({ queryKey: ["/api/intake/submissions"] });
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
      queryClient.invalidateQueries({ queryKey: ["/api/intake/submissions"] });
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

  const handleViewSubmission = (submission: FormSubmission) => {
    setSelectedSubmission(submission);
    setShowDetailSheet(true);
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return "—";
    return format(new Date(date), "MMM d, yyyy h:mm a");
  };

  return (
    <div className="min-h-screen bg-background">
      <NavHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                <ClipboardList className="w-6 h-6" />
                Intake Approval Queue
              </h1>
              <p className="text-muted-foreground mt-1">
                Review and approve customer intake form submissions
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/intake">
                <Button variant="default" className="gap-2" data-testid="button-open-intake-form">
                  <ExternalLink className="w-4 h-4" />
                  Open Intake Form
                </Button>
              </Link>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[180px]" data-testid="select-status-filter">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="needs_review">Needs Review</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="icon" onClick={() => refetch()} data-testid="button-refresh">
                <RefreshCw className="w-4 h-4" />
              </Button>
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
              ) : !submissions || submissions.length === 0 ? (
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
                    {submissions.map((submission) => (
                      <TableRow key={submission.id} data-testid={`row-submission-${submission.id}`}>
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
                          <div className="flex justify-end gap-2">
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
        </div>
      </main>

      <Sheet open={showDetailSheet} onOpenChange={setShowDetailSheet}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Submission Details
            </SheetTitle>
            <SheetDescription>
              Review all information from this intake form
            </SheetDescription>
          </SheetHeader>

          {selectedSubmission && (
            <div className="mt-6 space-y-6">
              <div className="flex items-center justify-between">
                <Badge className={statusColors[selectedSubmission.status || 'pending']}>
                  {statusLabels[selectedSubmission.status || 'pending']}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  {formatDate(selectedSubmission.submittedAt)}
                </span>
              </div>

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
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Phone</span>
                      <a href={`tel:${selectedSubmission.primaryContactPhone}`} className="text-primary hover:underline flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {selectedSubmission.primaryContactPhone}
                      </a>
                    </div>
                    {selectedSubmission.preferredContactMethod && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Preferred Method</span>
                        <span>{selectedSubmission.preferredContactMethod}</span>
                      </div>
                    )}
                  </div>
                </div>

                {selectedSubmission.secondaryContactFirstName && (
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
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Email</span>
                        <span>{selectedSubmission.secondaryContactEmail}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Phone</span>
                        <span>{selectedSubmission.secondaryContactPhone}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="font-medium flex items-center gap-2 mb-3">
                    <Calendar className="w-4 h-4" />
                    Campaign Details
                  </h4>
                  <div className="grid gap-2 text-sm">
                    {selectedSubmission.participantCount && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Participants</span>
                        <span>{selectedSubmission.participantCount}</span>
                      </div>
                    )}
                    {selectedSubmission.fundraisingGoal && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Goal</span>
                        <span>{selectedSubmission.fundraisingGoal}</span>
                      </div>
                    )}
                    {selectedSubmission.paymentPayableTo && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Payment Payable To</span>
                        <span>{selectedSubmission.paymentPayableTo}</span>
                      </div>
                    )}
                    {selectedSubmission.saleLengthPreference && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Sale Length</span>
                        <span>{selectedSubmission.saleLengthPreference}</span>
                      </div>
                    )}
                    {selectedSubmission.preferredStartDate && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Preferred Start</span>
                        <span>{format(new Date(selectedSubmission.preferredStartDate), "MMM d, yyyy")}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium flex items-center gap-2 mb-3">
                    <Truck className="w-4 h-4" />
                    Delivery
                  </h4>
                  <div className="grid gap-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Address</span>
                      <span className="text-right">
                        {selectedSubmission.deliveryAddress}
                        <br />
                        {selectedSubmission.city}, {selectedSubmission.state} {selectedSubmission.zipCode}
                      </span>
                    </div>
                    {selectedSubmission.preferredDeliveryDays && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Preferred Days</span>
                        <span>{selectedSubmission.preferredDeliveryDays}</span>
                      </div>
                    )}
                    {selectedSubmission.preferredDeliveryTime && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Preferred Time</span>
                        <span>{selectedSubmission.preferredDeliveryTime}</span>
                      </div>
                    )}
                    {selectedSubmission.specificDeliveryRequirement && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Special Requirements</span>
                        <span className="text-right max-w-[200px]">{selectedSubmission.specificDeliveryRequirement}</span>
                      </div>
                    )}
                  </div>
                </div>

                {selectedSubmission.additionalNotes && (
                  <div>
                    <h4 className="font-medium mb-2">Additional Notes</h4>
                    <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-md">
                      {selectedSubmission.additionalNotes}
                    </p>
                  </div>
                )}

                {selectedSubmission.reviewNotes && (
                  <div>
                    <h4 className="font-medium mb-2">Review Notes</h4>
                    <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-md">
                      {selectedSubmission.reviewNotes}
                    </p>
                  </div>
                )}
              </div>

              {selectedSubmission.status === 'pending' && (
                <div className="flex gap-3 pt-4 border-t">
                  <Button
                    className="flex-1"
                    onClick={() => setShowApproveDialog(true)}
                    data-testid="button-approve-detail"
                  >
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => needsReviewMutation.mutate({ 
                      id: selectedSubmission.id,
                      reviewNotes: "Flagged for additional review" 
                    })}
                    disabled={needsReviewMutation.isPending}
                    data-testid="button-needs-review-detail"
                  >
                    <AlertCircle className="w-4 h-4 mr-2" />
                    Needs Review
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setShowRejectDialog(true)}
                    data-testid="button-reject-detail"
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Reject
                  </Button>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Submission</DialogTitle>
            <DialogDescription>
              This will create an organization, contact(s), and optionally a campaign from this submission.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="text-sm">
              <p><strong>Organization:</strong> {selectedSubmission?.organizationName}</p>
              <p><strong>Primary Contact:</strong> {selectedSubmission?.primaryContactFirstName} {selectedSubmission?.primaryContactLastName}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="review-notes">Review Notes (optional)</Label>
              <Textarea
                id="review-notes"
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
              onClick={() => {
                if (selectedSubmission) {
                  approveMutation.mutate({
                    id: selectedSubmission.id,
                    createCampaign: true,
                    reviewNotes,
                  });
                }
              }}
              disabled={approveMutation.isPending}
              data-testid="button-confirm-approve"
            >
              {approveMutation.isPending ? "Approving..." : "Approve & Create Entities"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Submission</DialogTitle>
            <DialogDescription>
              This will reject the submission. Please provide a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reject-notes">Reason for Rejection</Label>
              <Textarea
                id="reject-notes"
                placeholder="Explain why this submission is being rejected..."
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
              onClick={() => {
                if (selectedSubmission) {
                  rejectMutation.mutate({
                    id: selectedSubmission.id,
                    reviewNotes,
                  });
                }
              }}
              disabled={rejectMutation.isPending}
              data-testid="button-confirm-reject"
            >
              {rejectMutation.isPending ? "Rejecting..." : "Reject Submission"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
