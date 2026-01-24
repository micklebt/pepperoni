import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { 
  Plus, 
  Search, 
  Mail, 
  MessageSquare, 
  Edit, 
  Trash2, 
  Eye,
  FileText,
  Loader2,
  Clock,
  Star,
  Calendar,
  ArrowLeft
} from "lucide-react";
import { Link } from "wouter";
import { NavHeader } from "@/components/NavHeader";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

interface Template {
  id: string;
  name: string;
  type: "email" | "sms";
  subject: string | null;
  content: string;
  description: string | null;
  variables: string | null;
  category: string | null;
  isHtml: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface LeadTimeTemplate {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

interface LeadTimeMilestone {
  id?: string;
  templateId?: string;
  milestoneType: string;
  customLabel: string | null;
  offsetDays: number;
  useBusinessDays: boolean;
  color: string;
  sortOrder: number;
  isRequired: boolean;
}

interface LeadTimeTemplateWithMilestones extends LeadTimeTemplate {
  milestones: LeadTimeMilestone[];
}

const templateFormSchema = z.object({
  name: z.string().min(2, "Name is required"),
  type: z.enum(["email", "sms"]),
  subject: z.string().optional().nullable(),
  content: z.string().min(1, "Content is required"),
  description: z.string().optional().nullable(),
  variables: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  isHtml: z.boolean().default(false),
  isActive: z.boolean(),
});

type TemplateFormData = z.infer<typeof templateFormSchema>;

const milestoneSchema = z.object({
  id: z.string().optional(),
  milestoneType: z.string().min(1, "Type is required"),
  customLabel: z.string().optional().nullable(),
  offsetDays: z.coerce.number(),
  useBusinessDays: z.boolean().default(false),
  color: z.string().default('#3b82f6'),
  sortOrder: z.coerce.number().default(0),
  isRequired: z.boolean().default(true),
});

const leadTimeFormSchema = z.object({
  name: z.string().min(2, "Name is required"),
  description: z.string().optional().nullable(),
  isDefault: z.boolean().default(false),
  milestones: z.array(milestoneSchema),
});

type LeadTimeFormData = z.infer<typeof leadTimeFormSchema>;

const categoryLabels: Record<string, string> = {
  lead_nurture: "Lead Nurture",
  campaign_kickoff: "Campaign Kickoff",
  order_confirmation: "Order Confirmation",
  delivery_notification: "Delivery Notification",
  feedback_request: "Feedback Request",
  campaign_reminder: "Campaign Reminder",
};

const categories = [
  "lead_nurture",
  "campaign_kickoff", 
  "order_confirmation",
  "delivery_notification",
  "feedback_request",
  "campaign_reminder",
];

const milestoneTypes = [
  { value: "campaign_start", label: "Campaign Start" },
  { value: "order_deadline", label: "Order Deadline" },
  { value: "payment_due", label: "Payment Due" },
  { value: "final_order_due", label: "Final Order Due" },
  { value: "production_start", label: "Production Start" },
  { value: "production_complete", label: "Production Complete" },
  { value: "delivery_scheduled", label: "Delivery Scheduled" },
  { value: "delivery_date", label: "Delivery Date" },
  { value: "followup_due", label: "Follow-up Due" },
  { value: "custom", label: "Custom" },
];

const milestoneColors = [
  "#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6",
  "#06b6d4", "#ec4899", "#f97316", "#84cc16", "#6366f1"
];

export default function Templates() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("communication");
  const [searchQuery, setSearchQuery] = useState("");
  const [leadTimeSearchQuery, setLeadTimeSearchQuery] = useState("");
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  
  const [leadTimeFormOpen, setLeadTimeFormOpen] = useState(false);
  const [leadTimeDeleteOpen, setLeadTimeDeleteOpen] = useState(false);
  const [selectedLeadTime, setSelectedLeadTime] = useState<LeadTimeTemplate | null>(null);
  const [editingLeadTime, setEditingLeadTime] = useState<LeadTimeTemplateWithMilestones | null>(null);

  const { data: templates = [], isLoading } = useQuery<Template[]>({
    queryKey: ["/api/templates"],
  });

  const { data: leadTimeTemplates = [], isLoading: isLoadingLeadTime } = useQuery<LeadTimeTemplate[]>({
    queryKey: ["/api/lead-time-templates"],
  });

  const form = useForm<TemplateFormData>({
    resolver: zodResolver(templateFormSchema),
    defaultValues: {
      name: "",
      type: "email",
      subject: "",
      content: "",
      description: "",
      variables: "",
      category: "",
      isHtml: false,
      isActive: true,
    },
  });

  const leadTimeForm = useForm<LeadTimeFormData>({
    resolver: zodResolver(leadTimeFormSchema),
    defaultValues: {
      name: "",
      description: "",
      isDefault: false,
      milestones: [],
    },
  });

  const { fields: milestoneFields, append: appendMilestone, remove: removeMilestone } = useFieldArray({
    control: leadTimeForm.control,
    name: "milestones",
  });

  const createMutation = useMutation({
    mutationFn: async (data: TemplateFormData) => {
      const res = await apiRequest("POST", "/api/templates", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Template created successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      handleCloseFormDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: TemplateFormData }) => {
      const res = await apiRequest("PUT", `/api/templates/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Template updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      handleCloseFormDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/templates/${id}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Template deleted successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      setDeleteDialogOpen(false);
      setSelectedTemplate(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const createLeadTimeMutation = useMutation({
    mutationFn: async (data: LeadTimeFormData) => {
      const res = await apiRequest("POST", "/api/lead-time-templates", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Lead time template created successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      handleCloseLeadTimeForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateLeadTimeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: LeadTimeFormData }) => {
      const res = await apiRequest("PUT", `/api/lead-time-templates/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Lead time template updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      handleCloseLeadTimeForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteLeadTimeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/lead-time-templates/${id}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Lead time template deleted successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      setLeadTimeDeleteOpen(false);
      setSelectedLeadTime(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("PUT", `/api/lead-time-templates/${id}`, { isDefault: true });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Default template updated." });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const filteredTemplates = useMemo(() => {
    if (!searchQuery.trim()) return templates;
    const query = searchQuery.toLowerCase();
    return templates.filter(
      (t) =>
        t.name.toLowerCase().includes(query) ||
        (t.category && categoryLabels[t.category]?.toLowerCase().includes(query)) ||
        (t.category && t.category.toLowerCase().includes(query))
    );
  }, [templates, searchQuery]);

  const filteredLeadTimeTemplates = useMemo(() => {
    if (!leadTimeSearchQuery.trim()) return leadTimeTemplates;
    const query = leadTimeSearchQuery.toLowerCase();
    return leadTimeTemplates.filter(
      (t) =>
        t.name.toLowerCase().includes(query) ||
        (t.description && t.description.toLowerCase().includes(query))
    );
  }, [leadTimeTemplates, leadTimeSearchQuery]);

  const handleOpenCreate = () => {
    setEditingTemplate(null);
    form.reset({
      name: "",
      type: "email",
      subject: "",
      content: "",
      description: "",
      variables: "",
      category: "",
      isActive: true,
    });
    setFormDialogOpen(true);
  };

  const handleOpenEdit = (template: Template) => {
    setEditingTemplate(template);
    form.reset({
      name: template.name,
      type: template.type,
      subject: template.subject || "",
      content: template.content,
      description: template.description || "",
      variables: template.variables || "",
      category: template.category || "",
      isHtml: template.isHtml ?? false,
      isActive: template.isActive,
    });
    setFormDialogOpen(true);
  };

  const handleCloseFormDialog = () => {
    setFormDialogOpen(false);
    setEditingTemplate(null);
    form.reset();
  };

  const handleOpenDelete = (template: Template, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedTemplate(template);
    setDeleteDialogOpen(true);
  };

  const handleOpenPreview = (template: Template, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedTemplate(template);
    setPreviewDialogOpen(true);
  };

  const onSubmit = (data: TemplateFormData) => {
    const cleanData = {
      ...data,
      subject: data.subject || null,
      description: data.description || null,
      variables: data.variables || null,
      category: data.category || null,
    };

    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: cleanData });
    } else {
      createMutation.mutate(cleanData);
    }
  };

  const handleOpenCreateLeadTime = () => {
    setEditingLeadTime(null);
    leadTimeForm.reset({
      name: "",
      description: "",
      isDefault: false,
      milestones: [
        { milestoneType: "delivery_date", customLabel: null, offsetDays: 0, useBusinessDays: false, color: "#22c55e", sortOrder: 0, isRequired: true }
      ],
    });
    setLeadTimeFormOpen(true);
  };

  const handleOpenEditLeadTime = async (template: LeadTimeTemplate) => {
    try {
      const res = await fetch(`/api/lead-time-templates/${template.id}`, { credentials: "include" });
      const data = await res.json();
      
      const milestonesRes = await fetch(`/api/lead-time-templates/${template.id}/milestones`, { credentials: "include" });
      const milestonesData = await milestonesRes.json();
      
      const templateWithMilestones: LeadTimeTemplateWithMilestones = {
        ...data,
        milestones: milestonesData || [],
      };
      
      setEditingLeadTime(templateWithMilestones);
      leadTimeForm.reset({
        name: templateWithMilestones.name,
        description: templateWithMilestones.description || "",
        isDefault: templateWithMilestones.isDefault,
        milestones: templateWithMilestones.milestones.map(m => ({
          id: m.id,
          milestoneType: m.milestoneType,
          customLabel: m.customLabel,
          offsetDays: m.offsetDays,
          useBusinessDays: m.useBusinessDays,
          color: m.color,
          sortOrder: m.sortOrder,
          isRequired: m.isRequired,
        })),
      });
      setLeadTimeFormOpen(true);
    } catch (error) {
      toast({ title: "Error", description: "Failed to load template details", variant: "destructive" });
    }
  };

  const handleCloseLeadTimeForm = () => {
    setLeadTimeFormOpen(false);
    setEditingLeadTime(null);
    leadTimeForm.reset();
  };

  const handleOpenDeleteLeadTime = (template: LeadTimeTemplate, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedLeadTime(template);
    setLeadTimeDeleteOpen(true);
  };

  const onSubmitLeadTime = (data: LeadTimeFormData) => {
    const cleanData = {
      ...data,
      description: data.description || null,
      milestones: data.milestones.map((m, idx) => ({
        ...m,
        customLabel: m.customLabel || null,
        sortOrder: idx,
      })),
    };

    if (editingLeadTime) {
      updateLeadTimeMutation.mutate({ id: editingLeadTime.id, data: cleanData });
    } else {
      createLeadTimeMutation.mutate(cleanData);
    }
  };

  const watchType = form.watch("type");

  return (
    <div className="min-h-screen bg-background">
      <NavHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex items-center gap-4 mb-2">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2" data-testid="button-back">
              <ArrowLeft className="w-4 h-4" />
              Back to Pipeline
            </Button>
          </Link>
        </div>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Templates</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage communication and lead time templates
            </p>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} data-testid="templates-tabs">
          <TabsList className="mb-4">
            <TabsTrigger value="communication" data-testid="tab-communication" className="gap-2">
              <Mail className="w-4 h-4" />
              Communication
            </TabsTrigger>
            <TabsTrigger value="lead-time" data-testid="tab-lead-time" className="gap-2">
              <Clock className="w-4 h-4" />
              Lead Time
            </TabsTrigger>
          </TabsList>

          <TabsContent value="communication">
            <div className="flex justify-end mb-4">
              <Button onClick={handleOpenCreate} className="gap-2" data-testid="button-create-template">
                <Plus className="w-4 h-4" />
                Create Template
              </Button>
            </div>

            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center gap-4">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name or category..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                      data-testid="input-search-templates"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredTemplates.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p className="text-lg font-medium">No templates found</p>
                    <p className="text-sm">
                      {searchQuery ? "Try adjusting your search" : "Create your first template to get started"}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Format</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead className="hidden md:table-cell">Description</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="w-[120px]">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredTemplates.map((template) => (
                          <TableRow
                            key={template.id}
                            className="cursor-pointer hover-elevate"
                            onClick={() => handleOpenEdit(template)}
                            data-testid={`template-row-${template.id}`}
                          >
                            <TableCell className="font-medium">{template.name}</TableCell>
                            <TableCell>
                              <Badge
                                variant="secondary"
                                className={
                                  template.type === "email"
                                    ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                                    : "bg-green-500/10 text-green-600 dark:text-green-400"
                                }
                                data-testid={`badge-type-${template.id}`}
                              >
                                {template.type === "email" ? (
                                  <Mail className="w-3 h-3 mr-1" />
                                ) : (
                                  <MessageSquare className="w-3 h-3 mr-1" />
                                )}
                                {template.type.toUpperCase()}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {template.type === "email" ? (
                                <Badge
                                  variant="outline"
                                  className={
                                    template.isHtml
                                      ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-300"
                                      : "bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-300"
                                  }
                                  data-testid={`badge-format-${template.id}`}
                                >
                                  {template.isHtml ? "HTML" : "Plain Text"}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground text-sm">N/A</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {template.category ? (
                                <Badge variant="outline" data-testid={`badge-category-${template.id}`}>
                                  {categoryLabels[template.category] || template.category}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="hidden md:table-cell max-w-[200px] truncate text-muted-foreground">
                              {template.description || "—"}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={template.isActive ? "default" : "secondary"}
                                className={
                                  template.isActive
                                    ? "bg-green-500 text-white"
                                    : "bg-gray-400 text-white"
                                }
                                data-testid={`badge-status-${template.id}`}
                              >
                                {template.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => handleOpenPreview(template, e)}
                                  data-testid={`button-preview-${template.id}`}
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEdit(template);
                                  }}
                                  data-testid={`button-edit-${template.id}`}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => handleOpenDelete(template, e)}
                                  data-testid={`button-delete-${template.id}`}
                                >
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="lead-time">
            <div className="flex justify-end mb-4">
              <Button onClick={handleOpenCreateLeadTime} className="gap-2" data-testid="button-create-lead-time-template">
                <Plus className="w-4 h-4" />
                Create Lead Time Template
              </Button>
            </div>

            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center gap-4">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search templates..."
                      value={leadTimeSearchQuery}
                      onChange={(e) => setLeadTimeSearchQuery(e.target.value)}
                      className="pl-9"
                      data-testid="input-search-lead-time-templates"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingLeadTime ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredLeadTimeTemplates.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p className="text-lg font-medium">No lead time templates found</p>
                    <p className="text-sm">
                      {leadTimeSearchQuery ? "Try adjusting your search" : "Create your first lead time template to get started"}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead className="hidden md:table-cell">Description</TableHead>
                          <TableHead>Default</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="w-[160px]">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredLeadTimeTemplates.map((template) => (
                          <TableRow
                            key={template.id}
                            className="cursor-pointer hover-elevate"
                            onClick={() => handleOpenEditLeadTime(template)}
                            data-testid={`lead-time-row-${template.id}`}
                          >
                            <TableCell className="font-medium">{template.name}</TableCell>
                            <TableCell className="hidden md:table-cell max-w-[200px] truncate text-muted-foreground">
                              {template.description || "—"}
                            </TableCell>
                            <TableCell>
                              {template.isDefault && (
                                <Badge className="bg-amber-500 text-white" data-testid={`badge-default-${template.id}`}>
                                  <Star className="w-3 h-3 mr-1" />
                                  Default
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={template.isActive ? "default" : "secondary"}
                                className={
                                  template.isActive
                                    ? "bg-green-500 text-white"
                                    : "bg-gray-400 text-white"
                                }
                                data-testid={`lead-time-badge-status-${template.id}`}
                              >
                                {template.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEditLeadTime(template);
                                  }}
                                  data-testid={`button-edit-lead-time-${template.id}`}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                {!template.isDefault && (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDefaultMutation.mutate(template.id);
                                    }}
                                    title="Set as default"
                                    data-testid={`button-set-default-${template.id}`}
                                  >
                                    <Star className="w-4 h-4" />
                                  </Button>
                                )}
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => handleOpenDeleteLeadTime(template, e)}
                                  data-testid={`button-delete-lead-time-${template.id}`}
                                >
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={formDialogOpen} onOpenChange={setFormDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="template-form-dialog">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Edit Template" : "Create Template"}</DialogTitle>
            <DialogDescription>
              {editingTemplate
                ? "Update the template details below"
                : "Fill in the details to create a new communication template"}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Welcome Email"
                        {...field}
                        data-testid="input-template-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-template-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="email">Email</SelectItem>
                          <SelectItem value="sms">SMS</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value || ""}
                        value={field.value || ""}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-template-category">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categories.map((cat) => (
                            <SelectItem key={cat} value={cat}>
                              {categoryLabels[cat]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {watchType === "email" && (
                <>
                  <FormField
                    control={form.control}
                    name="subject"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Subject</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Email subject line"
                            {...field}
                            value={field.value || ""}
                            data-testid="input-template-subject"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="isHtml"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>HTML Format</FormLabel>
                          <FormDescription>
                            Enable for rich HTML emails, disable for plain text
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-template-html"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </>
              )}

              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Content *</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Template content..."
                        className="min-h-[150px]"
                        {...field}
                        data-testid="textarea-template-content"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="variables"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Variables</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., {{firstName}}, {{organizationName}}"
                        {...field}
                        value={field.value || ""}
                        data-testid="input-template-variables"
                      />
                    </FormControl>
                    <FormDescription>
                      Comma-separated list of merge fields available in this template
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Brief description of when to use this template"
                        {...field}
                        value={field.value || ""}
                        data-testid="input-template-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Active</FormLabel>
                      <FormDescription>
                        Enable this template for use in communications
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-template-active"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseFormDialog}
                  data-testid="button-cancel-template"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-save-template"
                >
                  {(createMutation.isPending || updateMutation.isPending) && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  {editingTemplate ? "Save Changes" : "Create Template"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={leadTimeFormOpen} onOpenChange={setLeadTimeFormOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="lead-time-form-dialog">
          <DialogHeader>
            <DialogTitle>{editingLeadTime ? "Edit Lead Time Template" : "Create Lead Time Template"}</DialogTitle>
            <DialogDescription>
              Configure milestone offsets from the delivery date. Negative days are before delivery, positive days are after.
            </DialogDescription>
          </DialogHeader>
          <Form {...leadTimeForm}>
            <form onSubmit={leadTimeForm.handleSubmit(onSubmitLeadTime)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={leadTimeForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Template Name *</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., Standard 4-Week Lead"
                          {...field}
                          data-testid="input-lead-time-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={leadTimeForm.control}
                  name="isDefault"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-3 pt-8">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="checkbox-lead-time-default"
                        />
                      </FormControl>
                      <FormLabel className="!mt-0">Set as default template</FormLabel>
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={leadTimeForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe when to use this template..."
                        className="min-h-[60px]"
                        {...field}
                        value={field.value || ""}
                        data-testid="textarea-lead-time-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-medium">Milestone Rules</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => appendMilestone({
                      milestoneType: "custom",
                      customLabel: "",
                      offsetDays: 0,
                      useBusinessDays: false,
                      color: milestoneColors[milestoneFields.length % milestoneColors.length],
                      sortOrder: milestoneFields.length,
                      isRequired: false,
                    })}
                    className="gap-2"
                    data-testid="button-add-milestone"
                  >
                    <Plus className="w-4 h-4" />
                    Add Milestone
                  </Button>
                </div>

                {milestoneFields.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground border rounded-lg border-dashed">
                    <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>No milestones added yet</p>
                    <p className="text-sm">Click "Add Milestone" to create one</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {milestoneFields.map((field, index) => {
                      const watchMilestoneType = leadTimeForm.watch(`milestones.${index}.milestoneType`);
                      
                      return (
                        <div
                          key={field.id}
                          className="p-4 border rounded-lg space-y-4"
                          data-testid={`milestone-row-${index}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div
                                className="w-4 h-4 rounded-full"
                                style={{ backgroundColor: leadTimeForm.watch(`milestones.${index}.color`) }}
                              />
                              <span className="font-medium text-sm">Milestone {index + 1}</span>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeMilestone(index)}
                              data-testid={`button-remove-milestone-${index}`}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <FormField
                              control={leadTimeForm.control}
                              name={`milestones.${index}.milestoneType`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Type</FormLabel>
                                  <Select
                                    onValueChange={field.onChange}
                                    value={field.value}
                                  >
                                    <FormControl>
                                      <SelectTrigger data-testid={`select-milestone-type-${index}`}>
                                        <SelectValue placeholder="Select type" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      {milestoneTypes.map((type) => (
                                        <SelectItem key={type.value} value={type.value}>
                                          {type.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {watchMilestoneType === "custom" && (
                              <FormField
                                control={leadTimeForm.control}
                                name={`milestones.${index}.customLabel`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Custom Label</FormLabel>
                                    <FormControl>
                                      <Input
                                        placeholder="e.g., Team Meeting"
                                        {...field}
                                        value={field.value || ""}
                                        data-testid={`input-milestone-label-${index}`}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            )}

                            <FormField
                              control={leadTimeForm.control}
                              name={`milestones.${index}.offsetDays`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Offset Days</FormLabel>
                                  <FormControl>
                                    <Input
                                      type="number"
                                      placeholder="-7"
                                      {...field}
                                      data-testid={`input-milestone-offset-${index}`}
                                    />
                                  </FormControl>
                                  <FormDescription className="text-xs">
                                    Negative = before delivery
                                  </FormDescription>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <FormField
                              control={leadTimeForm.control}
                              name={`milestones.${index}.color`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Color</FormLabel>
                                  <div className="flex items-center gap-2">
                                    <FormControl>
                                      <Input
                                        type="color"
                                        className="w-12 h-9 p-1 cursor-pointer"
                                        {...field}
                                        data-testid={`input-milestone-color-${index}`}
                                      />
                                    </FormControl>
                                    <div className="flex gap-1 flex-wrap">
                                      {milestoneColors.slice(0, 5).map((color) => (
                                        <button
                                          key={color}
                                          type="button"
                                          className="w-5 h-5 rounded-full border border-border"
                                          style={{ backgroundColor: color }}
                                          onClick={() => field.onChange(color)}
                                        />
                                      ))}
                                    </div>
                                  </div>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <FormField
                              control={leadTimeForm.control}
                              name={`milestones.${index}.sortOrder`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Sort Order</FormLabel>
                                  <FormControl>
                                    <Input
                                      type="number"
                                      {...field}
                                      data-testid={`input-milestone-sort-${index}`}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>

                          <div className="flex items-center gap-6">
                            <FormField
                              control={leadTimeForm.control}
                              name={`milestones.${index}.useBusinessDays`}
                              render={({ field }) => (
                                <FormItem className="flex items-center gap-2">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value}
                                      onCheckedChange={field.onChange}
                                      data-testid={`checkbox-milestone-business-days-${index}`}
                                    />
                                  </FormControl>
                                  <FormLabel className="!mt-0 text-sm">Use Business Days</FormLabel>
                                </FormItem>
                              )}
                            />

                            <FormField
                              control={leadTimeForm.control}
                              name={`milestones.${index}.isRequired`}
                              render={({ field }) => (
                                <FormItem className="flex items-center gap-2">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value}
                                      onCheckedChange={field.onChange}
                                      data-testid={`checkbox-milestone-required-${index}`}
                                    />
                                  </FormControl>
                                  <FormLabel className="!mt-0 text-sm">Required</FormLabel>
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseLeadTimeForm}
                  data-testid="button-cancel-lead-time"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createLeadTimeMutation.isPending || updateLeadTimeMutation.isPending}
                  data-testid="button-save-lead-time"
                >
                  {(createLeadTimeMutation.isPending || updateLeadTimeMutation.isPending) && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  {editingLeadTime ? "Save Changes" : "Create Template"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent data-testid="delete-template-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Template?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{selectedTemplate?.name}". This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-template">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => selectedTemplate && deleteMutation.mutate(selectedTemplate.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-template"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={leadTimeDeleteOpen} onOpenChange={setLeadTimeDeleteOpen}>
        <AlertDialogContent data-testid="delete-lead-time-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Lead Time Template?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{selectedLeadTime?.name}" and all its milestones. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-lead-time">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => selectedLeadTime && deleteLeadTimeMutation.mutate(selectedLeadTime.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-lead-time"
            >
              {deleteLeadTimeMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="template-preview-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="w-5 h-5" />
              Template Preview
            </DialogTitle>
            <DialogDescription>{selectedTemplate?.name}</DialogDescription>
          </DialogHeader>
          {selectedTemplate && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge
                  variant="secondary"
                  className={
                    selectedTemplate.type === "email"
                      ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                      : "bg-green-500/10 text-green-600 dark:text-green-400"
                  }
                >
                  {selectedTemplate.type === "email" ? (
                    <Mail className="w-3 h-3 mr-1" />
                  ) : (
                    <MessageSquare className="w-3 h-3 mr-1" />
                  )}
                  {selectedTemplate.type.toUpperCase()}
                </Badge>
                {selectedTemplate.category && (
                  <Badge variant="outline">
                    {categoryLabels[selectedTemplate.category] || selectedTemplate.category}
                  </Badge>
                )}
                <Badge
                  variant={selectedTemplate.isActive ? "default" : "secondary"}
                  className={
                    selectedTemplate.isActive
                      ? "bg-green-500 text-white"
                      : "bg-gray-400 text-white"
                  }
                >
                  {selectedTemplate.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>

              {selectedTemplate.type === "email" && selectedTemplate.subject && (
                <div>
                  <Label className="text-xs text-muted-foreground">Subject</Label>
                  <p className="font-medium">{selectedTemplate.subject}</p>
                </div>
              )}

              {selectedTemplate.description && (
                <div>
                  <Label className="text-xs text-muted-foreground">Description</Label>
                  <p className="text-sm text-muted-foreground">{selectedTemplate.description}</p>
                </div>
              )}

              {selectedTemplate.variables && (
                <div>
                  <Label className="text-xs text-muted-foreground">Available Variables</Label>
                  <p className="text-sm font-mono text-muted-foreground">
                    {selectedTemplate.variables}
                  </p>
                </div>
              )}

              <div>
                <Label className="text-xs text-muted-foreground">Content</Label>
                <div className="mt-2 p-4 bg-muted rounded-lg whitespace-pre-wrap text-sm">
                  {selectedTemplate.content}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPreviewDialogOpen(false)}
              data-testid="button-close-preview"
            >
              Close
            </Button>
            <Button
              onClick={() => {
                setPreviewDialogOpen(false);
                if (selectedTemplate) handleOpenEdit(selectedTemplate);
              }}
              data-testid="button-edit-from-preview"
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
