import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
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
  Loader2
} from "lucide-react";
import { NavHeader } from "@/components/NavHeader";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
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
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const templateFormSchema = z.object({
  name: z.string().min(2, "Name is required"),
  type: z.enum(["email", "sms"]),
  subject: z.string().optional().nullable(),
  content: z.string().min(1, "Content is required"),
  description: z.string().optional().nullable(),
  variables: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  isActive: z.boolean(),
});

type TemplateFormData = z.infer<typeof templateFormSchema>;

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

export default function Templates() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);

  const { data: templates = [], isLoading } = useQuery<Template[]>({
    queryKey: ["/api/templates"],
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
      isActive: true,
    },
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

  const watchType = form.watch("type");

  return (
    <div className="min-h-screen bg-background">
      <NavHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Templates</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage email and SMS communication templates
            </p>
          </div>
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
