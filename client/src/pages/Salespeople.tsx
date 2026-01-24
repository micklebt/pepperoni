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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { 
  Plus, 
  Edit, 
  Trash2, 
  Loader2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Users,
  ArrowLeft
} from "lucide-react";
import { Link } from "wouter";
import { NavHeader } from "@/components/NavHeader";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

interface Salesperson {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  territory: string | null;
  commissionRate: string | null;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

const salespersonFormSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  territory: z.string().optional().or(z.literal("")),
  commissionRate: z.string().optional().or(z.literal("")),
  isActive: z.boolean(),
  notes: z.string().optional().or(z.literal("")),
});

type SalespersonFormData = z.infer<typeof salespersonFormSchema>;

type SortField = "name" | "territory";
type SortDirection = "asc" | "desc";

export default function Salespeople() {
  const { toast } = useToast();
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedSalesperson, setSelectedSalesperson] = useState<Salesperson | null>(null);
  const [editingSalesperson, setEditingSalesperson] = useState<Salesperson | null>(null);
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const { data: salespeople = [], isLoading } = useQuery<Salesperson[]>({
    queryKey: ["/api/salespeople"],
  });

  const form = useForm<SalespersonFormData>({
    resolver: zodResolver(salespersonFormSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      territory: "",
      commissionRate: "",
      isActive: true,
      notes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: SalespersonFormData) => {
      const payload = {
        ...data,
        email: data.email || null,
        phone: data.phone || null,
        territory: data.territory || null,
        commissionRate: data.commissionRate || null,
        notes: data.notes || null,
      };
      const res = await apiRequest("POST", "/api/salespeople", payload);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Salesperson created successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/salespeople"] });
      handleCloseFormDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: SalespersonFormData }) => {
      const payload = {
        ...data,
        email: data.email || null,
        phone: data.phone || null,
        territory: data.territory || null,
        commissionRate: data.commissionRate || null,
        notes: data.notes || null,
      };
      const res = await apiRequest("PUT", `/api/salespeople/${id}`, payload);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Salesperson updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/salespeople"] });
      handleCloseFormDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/salespeople/${id}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Salesperson deleted successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/salespeople"] });
      setDeleteDialogOpen(false);
      setSelectedSalesperson(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleCloseFormDialog = () => {
    setFormDialogOpen(false);
    setEditingSalesperson(null);
    form.reset({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      territory: "",
      commissionRate: "",
      isActive: true,
      notes: "",
    });
  };

  const handleOpenCreateDialog = () => {
    setEditingSalesperson(null);
    form.reset({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      territory: "",
      commissionRate: "",
      isActive: true,
      notes: "",
    });
    setFormDialogOpen(true);
  };

  const handleOpenEditDialog = (salesperson: Salesperson) => {
    setEditingSalesperson(salesperson);
    form.reset({
      firstName: salesperson.firstName,
      lastName: salesperson.lastName,
      email: salesperson.email || "",
      phone: salesperson.phone || "",
      territory: salesperson.territory || "",
      commissionRate: salesperson.commissionRate || "",
      isActive: salesperson.isActive,
      notes: salesperson.notes || "",
    });
    setFormDialogOpen(true);
  };

  const handleOpenDeleteDialog = (salesperson: Salesperson) => {
    setSelectedSalesperson(salesperson);
    setDeleteDialogOpen(true);
  };

  const onSubmit = (data: SalespersonFormData) => {
    if (editingSalesperson) {
      updateMutation.mutate({ id: editingSalesperson.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const sortedSalespeople = useMemo(() => {
    return [...salespeople].sort((a, b) => {
      let aValue: string;
      let bValue: string;

      if (sortField === "name") {
        aValue = `${a.firstName} ${a.lastName}`.toLowerCase();
        bValue = `${b.firstName} ${b.lastName}`.toLowerCase();
      } else {
        aValue = (a.territory || "").toLowerCase();
        bValue = (b.territory || "").toLowerCase();
      }

      if (sortDirection === "asc") {
        return aValue.localeCompare(bValue);
      } else {
        return bValue.localeCompare(aValue);
      }
    });
  }, [salespeople, sortField, sortDirection]);

  const formatCommissionRate = (rate: string | null): string => {
    if (!rate) return "-";
    const numRate = parseFloat(rate);
    if (isNaN(numRate)) return "-";
    return `${(numRate * 100).toFixed(0)}%`;
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-4 h-4 ml-1" />;
    }
    return sortDirection === "asc" 
      ? <ArrowUp className="w-4 h-4 ml-1" />
      : <ArrowDown className="w-4 h-4 ml-1" />;
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="min-h-screen bg-background">
      <NavHeader />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-4 mb-2">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2" data-testid="button-back">
              <ArrowLeft className="w-4 h-4" />
              Back to Pipeline
            </Button>
          </Link>
        </div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Users className="w-8 h-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">Salespeople</h1>
              <p className="text-sm text-muted-foreground">
                Manage your sales team members
              </p>
            </div>
          </div>
          <Button 
            onClick={handleOpenCreateDialog}
            className="gap-2"
            data-testid="button-add-salesperson"
          >
            <Plus className="w-4 h-4" />
            Add Salesperson
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Sales Team ({salespeople.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : salespeople.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No salespeople found.</p>
                <p className="text-sm">Click "Add Salesperson" to create one.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        className="gap-1 -ml-2"
                        onClick={() => handleSort("name")}
                        data-testid="button-sort-name"
                      >
                        Name
                        {getSortIcon("name")}
                      </Button>
                    </TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        className="gap-1 -ml-2"
                        onClick={() => handleSort("territory")}
                        data-testid="button-sort-territory"
                      >
                        Territory
                        {getSortIcon("territory")}
                      </Button>
                    </TableHead>
                    <TableHead>Commission Rate</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedSalespeople.map((salesperson) => (
                    <TableRow key={salesperson.id} data-testid={`row-salesperson-${salesperson.id}`}>
                      <TableCell className="font-medium" data-testid={`text-name-${salesperson.id}`}>
                        {salesperson.firstName} {salesperson.lastName}
                      </TableCell>
                      <TableCell data-testid={`text-email-${salesperson.id}`}>
                        {salesperson.email || "-"}
                      </TableCell>
                      <TableCell data-testid={`text-phone-${salesperson.id}`}>
                        {salesperson.phone || "-"}
                      </TableCell>
                      <TableCell data-testid={`text-territory-${salesperson.id}`}>
                        {salesperson.territory || "-"}
                      </TableCell>
                      <TableCell data-testid={`text-commission-${salesperson.id}`}>
                        {formatCommissionRate(salesperson.commissionRate)}
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant={salesperson.isActive ? "default" : "secondary"}
                          className={salesperson.isActive ? "bg-green-500 hover:bg-green-600" : ""}
                          data-testid={`badge-status-${salesperson.id}`}
                        >
                          {salesperson.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenEditDialog(salesperson)}
                            data-testid={`button-edit-${salesperson.id}`}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenDeleteDialog(salesperson)}
                            data-testid={`button-delete-${salesperson.id}`}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>

      <Dialog open={formDialogOpen} onOpenChange={setFormDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingSalesperson ? "Edit Salesperson" : "Add Salesperson"}
            </DialogTitle>
            <DialogDescription>
              {editingSalesperson 
                ? "Update the salesperson's information." 
                : "Add a new salesperson to your team."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="John" 
                          {...field} 
                          data-testid="input-first-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last Name *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Doe" 
                          {...field} 
                          data-testid="input-last-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input 
                        type="email"
                        placeholder="john.doe@example.com" 
                        {...field} 
                        data-testid="input-email"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="(555) 123-4567" 
                        {...field} 
                        data-testid="input-phone"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="territory"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Territory</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., North Ohio" 
                        {...field} 
                        data-testid="input-territory"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="commissionRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Commission Rate (%)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number"
                        step="0.01"
                        min="0"
                        max="1"
                        placeholder="0.10 (for 10%)" 
                        {...field} 
                        data-testid="input-commission-rate"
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
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel>Active</FormLabel>
                      <p className="text-sm text-muted-foreground">
                        Active salespeople can be assigned to campaigns
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-is-active"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Additional notes about this salesperson..."
                        className="resize-none"
                        rows={3}
                        {...field} 
                        data-testid="textarea-notes"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={handleCloseFormDialog}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={isPending}
                  data-testid="button-submit"
                >
                  {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {editingSalesperson ? "Save Changes" : "Add Salesperson"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Salesperson</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedSalesperson?.firstName} {selectedSalesperson?.lastName}? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => selectedSalesperson && deleteMutation.mutate(selectedSalesperson.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
