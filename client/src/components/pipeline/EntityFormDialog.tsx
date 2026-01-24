import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const contactFormSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().optional(),
  role: z.string().optional(),
  organizationId: z.string().optional(),
  leadStatus: z.string().optional(),
  leadSource: z.string().optional(),
  notes: z.string().optional(),
});

const campaignFormSchema = z.object({
  name: z.string().min(1, "Campaign name is required"),
  organizationId: z.string().min(1, "Organization is required"),
  contactId: z.string().optional(),
  salespersonId: z.string().optional(),
  goalAmount: z.string().optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  cutoffDate: z.string().optional(),
  expectedDeliveryDate: z.string().optional(),
  leadTimeTemplateId: z.string().optional(),
  participantCount: z.coerce.number().optional(),
  notes: z.string().optional(),
});

const organizationFormSchema = z.object({
  name: z.string().min(1, "Organization name is required"),
  type: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  notes: z.string().optional(),
});

interface EntityFormDialogProps {
  entityType: "contact" | "campaign" | "organization";
  entityId?: string | null;
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  presetOrganizationId?: string | null;
}

interface LeadTimeMilestone {
  id: string;
  templateId: string;
  milestoneType: string;
  customLabel: string | null;
  offsetDays: number;
  useBusinessDays: boolean;
  color: string | null;
  sortOrder: number;
}

interface LeadTimeTemplate {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  milestones?: LeadTimeMilestone[];
}

export function EntityFormDialog({
  entityType,
  entityId,
  open,
  onClose,
  onSuccess,
  presetOrganizationId,
}: EntityFormDialogProps) {
  const { toast } = useToast();
  const isEditing = !!entityId;

  const { data: existingData, isLoading: loadingExisting } = useQuery({
    queryKey: [`/api/${entityType}s`, entityId],
    queryFn: () => fetch(`/api/${entityType}s/${entityId}`).then(r => r.json()),
    enabled: isEditing && open,
  });

  const { data: organizations = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["/api/organizations"],
    enabled: entityType === "contact" || entityType === "campaign",
  });

  const { data: contacts = [] } = useQuery<{ id: string; firstName: string; lastName: string }[]>({
    queryKey: ["/api/contacts"],
    enabled: entityType === "campaign",
  });

  const { data: salespeople = [] } = useQuery<{ id: string; firstName: string; lastName: string; isActive: boolean }[]>({
    queryKey: ["/api/salespeople/active"],
    enabled: entityType === "campaign",
  });

  const { data: leadTimeTemplates = [] } = useQuery<LeadTimeTemplate[]>({
    queryKey: ["/api/lead-time-templates"],
    enabled: entityType === "campaign",
  });

  const [calculationDirection, setCalculationDirection] = useState<"forward" | "backward">("forward");
  const [showAllMilestones, setShowAllMilestones] = useState(false);
  const [milestoneDates, setMilestoneDates] = useState<Record<string, string>>({});

  const addBusinessDays = (date: Date, days: number): Date => {
    const result = new Date(date);
    let remaining = Math.abs(days);
    const direction = days >= 0 ? 1 : -1;
    while (remaining > 0) {
      result.setDate(result.getDate() + direction);
      const dayOfWeek = result.getDay();
      if (dayOfWeek !== 0 && dayOfWeek !== 6) remaining--;
    }
    return result;
  };

  const calculateDatesFromStart = (startDateStr: string, templateId: string) => {
    const template = leadTimeTemplates.find(t => t.id === templateId);
    if (!template?.milestones || !startDateStr) return;

    const startDate = new Date(startDateStr);
    const milestones = template.milestones;
    const newMilestoneDates: Record<string, string> = { campaign_start: startDateStr };

    // For forward calculation from start: we need to find the delivery date first
    const deliveryMilestone = milestones.find(m => m.milestoneType === "delivery_date");
    if (deliveryMilestone) {
      // offsetDays is relative to start for delivery_date (e.g., -14 means delivery is 14 days BEFORE start in the offset sense)
      // But actually for "Start → Delivery" mode, we need to ADD days to get to delivery
      // The schema stores offsetDays as negative (before delivery) - so delivery_date with offset 0 means same day
      // We need to negate: delivery is startDate + (-offsetDays) = startDate + 14 days if offsetDays was -14
      const daysToDelivery = -deliveryMilestone.offsetDays; // Negate because offsets are relative to delivery
      let deliveryResultDate: Date;
      if (deliveryMilestone.useBusinessDays) {
        deliveryResultDate = addBusinessDays(startDate, daysToDelivery);
      } else {
        deliveryResultDate = new Date(startDate);
        deliveryResultDate.setDate(deliveryResultDate.getDate() + daysToDelivery);
      }
      const deliveryDateStr = deliveryResultDate.toISOString().split('T')[0];
      newMilestoneDates.delivery_date = deliveryDateStr;

      // Now calculate other milestones relative to this delivery date
      milestones.forEach(milestone => {
        if (milestone.milestoneType === "delivery_date") return; // Already set
        
        // offsetDays is days before delivery (negative) or after (positive)
        let resultDate: Date;
        if (milestone.useBusinessDays) {
          resultDate = addBusinessDays(deliveryResultDate, milestone.offsetDays);
        } else {
          resultDate = new Date(deliveryResultDate);
          resultDate.setDate(resultDate.getDate() + milestone.offsetDays);
        }
        newMilestoneDates[milestone.milestoneType] = resultDate.toISOString().split('T')[0];
      });
    }

    setMilestoneDates(newMilestoneDates);

    if (newMilestoneDates.delivery_date) form.setValue("expectedDeliveryDate", newMilestoneDates.delivery_date);
    if (newMilestoneDates.order_deadline) form.setValue("endDate", newMilestoneDates.order_deadline);
    if (newMilestoneDates.final_order_due) form.setValue("cutoffDate", newMilestoneDates.final_order_due);
  };

  const calculateDatesFromDelivery = (deliveryDateStr: string, templateId: string) => {
    const template = leadTimeTemplates.find(t => t.id === templateId);
    if (!template?.milestones || !deliveryDateStr) return;

    const deliveryDate = new Date(deliveryDateStr);
    const milestones = template.milestones;
    const newMilestoneDates: Record<string, string> = { delivery_date: deliveryDateStr };

    // For backward calculation from delivery: all offsets are relative to delivery date
    milestones.forEach(milestone => {
      if (milestone.milestoneType === "delivery_date") return; // Already set
      
      // offsetDays is days before delivery (negative) or after (positive)
      let resultDate: Date;
      if (milestone.useBusinessDays) {
        resultDate = addBusinessDays(deliveryDate, milestone.offsetDays);
      } else {
        resultDate = new Date(deliveryDate);
        resultDate.setDate(resultDate.getDate() + milestone.offsetDays);
      }
      newMilestoneDates[milestone.milestoneType] = resultDate.toISOString().split('T')[0];
    });

    // Calculate start date from campaign_start milestone
    if (newMilestoneDates.campaign_start) {
      form.setValue("startDate", newMilestoneDates.campaign_start);
    }

    setMilestoneDates(newMilestoneDates);

    if (newMilestoneDates.order_deadline) form.setValue("endDate", newMilestoneDates.order_deadline);
    if (newMilestoneDates.final_order_due) form.setValue("cutoffDate", newMilestoneDates.final_order_due);
  };

  const getMilestoneLabel = (type: string): string => {
    const labels: Record<string, string> = {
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
    return labels[type] || type;
  };

  const getSchema = () => {
    switch (entityType) {
      case "contact":
        return contactFormSchema;
      case "campaign":
        return campaignFormSchema;
      case "organization":
        return organizationFormSchema;
      default:
        return contactFormSchema;
    }
  };

  const getDefaultValues = () => {
    switch (entityType) {
      case "contact":
        return {
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          role: "",
          organizationId: presetOrganizationId || "",
          leadStatus: "new",
          leadSource: "",
          notes: "",
        };
      case "campaign":
        return {
          name: "",
          organizationId: "",
          contactId: "",
          salespersonId: "",
          goalAmount: "",
          status: "pending",
          startDate: "",
          endDate: "",
          cutoffDate: "",
          expectedDeliveryDate: "",
          leadTimeTemplateId: "",
          participantCount: 0,
          notes: "",
        };
      case "organization":
        return {
          name: "",
          type: "",
          address: "",
          city: "",
          state: "",
          zipCode: "",
          phone: "",
          email: "",
          notes: "",
        };
      default:
        return {};
    }
  };

  const form = useForm<any>({
    resolver: zodResolver(getSchema()),
    defaultValues: getDefaultValues(),
  });

  useEffect(() => {
    if (existingData && isEditing) {
      const values: any = { ...getDefaultValues() };
      Object.keys(values).forEach((key) => {
        if (existingData[key] !== undefined && existingData[key] !== null) {
          values[key] = existingData[key];
        }
      });
      form.reset(values);
    } else if (!isEditing && open) {
      form.reset(getDefaultValues());
    }
  }, [existingData, isEditing, open, presetOrganizationId]);

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const url = isEditing
        ? `/api/${entityType}s/${entityId}`
        : `/api/${entityType}s`;
      const method = isEditing ? "PUT" : "POST";
      const response = await apiRequest(method, url, data);
      return response.json();
    },
    onSuccess: async (result: any) => {
      // Save campaign milestones if this is a campaign and we have milestone dates
      if (entityType === "campaign" && Object.keys(milestoneDates).length > 0) {
        const campaignId = isEditing ? entityId : result.id;
        if (campaignId) {
          try {
            const milestones = Object.entries(milestoneDates).map(([type, date], index) => ({
              campaignId,
              milestoneType: type,
              scheduledDate: date,
              sortOrder: index,
            }));
            await apiRequest("POST", `/api/campaigns/${campaignId}/milestones`, { milestones });
          } catch (error) {
            console.error("Failed to save campaign milestones:", error);
          }
        }
      }
      
      toast({
        title: isEditing ? "Updated" : "Created",
        description: `${entityType.charAt(0).toUpperCase() + entityType.slice(1)} has been ${isEditing ? "updated" : "created"} successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: [`/api/${entityType}s`] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/metrics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pipeline/campaigns"] });
      onSuccess?.();
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to ${isEditing ? "update" : "create"} ${entityType}. Please try again.`,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: any) => {
    mutation.mutate(data);
  };

  const renderContactForm = () => (
    <>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="firstName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>First Name</FormLabel>
              <FormControl>
                <Input {...field} data-testid="input-firstName" />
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
              <FormLabel>Last Name</FormLabel>
              <FormControl>
                <Input {...field} data-testid="input-lastName" />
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
              <Input type="email" {...field} data-testid="input-email" />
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
              <Input {...field} data-testid="input-phone" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="organizationId"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Organization</FormLabel>
            <Select onValueChange={field.onChange} value={field.value || ""}>
              <FormControl>
                <SelectTrigger data-testid="select-organization">
                  <SelectValue placeholder="Select organization" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {organizations.map((org: any) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="role"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Role</FormLabel>
              <FormControl>
                <Input {...field} value={field.value || ""} placeholder="e.g., Coordinator" data-testid="input-role" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="leadStatus"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Status</FormLabel>
              <Select onValueChange={field.onChange} value={field.value || ""}>
                <FormControl>
                  <SelectTrigger data-testid="select-leadStatus">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="contacted">Contacted</SelectItem>
                  <SelectItem value="qualified">Qualified</SelectItem>
                  <SelectItem value="converted">Converted</SelectItem>
                  <SelectItem value="lost">Lost</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <FormField
        control={form.control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes</FormLabel>
            <FormControl>
              <Textarea {...field} value={field.value || ""} data-testid="input-notes" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );

  const renderCampaignForm = () => (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Campaign Name</FormLabel>
            <FormControl>
              <Input {...field} data-testid="input-name" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="organizationId"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Organization</FormLabel>
            <Select onValueChange={field.onChange} value={field.value || ""}>
              <FormControl>
                <SelectTrigger data-testid="select-organization">
                  <SelectValue placeholder="Select organization" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {organizations.map((org: any) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="contactId"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Primary Contact</FormLabel>
            <Select onValueChange={field.onChange} value={field.value || ""}>
              <FormControl>
                <SelectTrigger data-testid="select-contact">
                  <SelectValue placeholder="Select contact" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {contacts.map((contact: any) => (
                  <SelectItem key={contact.id} value={contact.id}>
                    {contact.firstName} {contact.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="salespersonId"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Salesperson</FormLabel>
            <Select 
                onValueChange={(value) => field.onChange(value === "none" ? null : value)} 
                value={field.value || "none"}
              >
              <FormControl>
                <SelectTrigger data-testid="select-salesperson">
                  <SelectValue placeholder="Select salesperson (optional)" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {salespeople.map((sp: any) => (
                  <SelectItem key={sp.id} value={sp.id}>
                    {sp.firstName} {sp.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="goalAmount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Goal Amount ($)</FormLabel>
              <FormControl>
                <Input type="number" step="0.01" {...field} data-testid="input-goalAmount" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="participantCount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Participants</FormLabel>
              <FormControl>
                <Input type="number" {...field} data-testid="input-participantCount" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <div className="p-4 bg-muted/30 rounded-lg space-y-4">
        <div className="flex items-center justify-between">
          <FormLabel className="text-base font-medium">Milestone Schedule</FormLabel>
          <div className="flex items-center gap-2">
            <span className={`text-xs ${calculationDirection === "forward" ? "font-semibold text-primary" : "text-muted-foreground"}`}>
              Start → Delivery
            </span>
            <button
              type="button"
              onClick={() => setCalculationDirection(d => d === "forward" ? "backward" : "forward")}
              className="relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none bg-muted"
              data-testid="button-toggle-direction"
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-primary shadow ring-0 transition duration-200 ease-in-out ${
                  calculationDirection === "backward" ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
            <span className={`text-xs ${calculationDirection === "backward" ? "font-semibold text-primary" : "text-muted-foreground"}`}>
              Delivery → Start
            </span>
          </div>
        </div>

        <FormField
          control={form.control}
          name="leadTimeTemplateId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Lead Time Template</FormLabel>
              <Select 
                onValueChange={(value) => {
                  field.onChange(value);
                  const startDate = form.getValues("startDate");
                  const deliveryDate = form.getValues("expectedDeliveryDate");
                  if (calculationDirection === "forward" && startDate) {
                    calculateDatesFromStart(startDate, value);
                  } else if (calculationDirection === "backward" && deliveryDate) {
                    calculateDatesFromDelivery(deliveryDate, value);
                  }
                }} 
                value={field.value || ""}
              >
                <FormControl>
                  <SelectTrigger data-testid="select-leadTimeTemplate">
                    <SelectValue placeholder="Select template for date calculation" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {leadTimeTemplates.map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      {template.name} {template.isDefault && "(Default)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={calculationDirection === "forward" ? "text-primary font-medium" : ""}>
                  Start Date {calculationDirection === "forward" && "✎"}
                </FormLabel>
                <FormControl>
                  <Input 
                    type="date" 
                    {...field} 
                    data-testid="input-startDate"
                    onChange={(e) => {
                      field.onChange(e);
                      const templateId = form.getValues("leadTimeTemplateId");
                      if (calculationDirection === "forward" && templateId) {
                        calculateDatesFromStart(e.target.value, templateId);
                      }
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="expectedDeliveryDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={calculationDirection === "backward" ? "text-primary font-medium" : ""}>
                  Delivery Date {calculationDirection === "backward" && "✎"}
                </FormLabel>
                <FormControl>
                  <Input 
                    type="date" 
                    {...field} 
                    data-testid="input-expectedDeliveryDate"
                    onChange={(e) => {
                      field.onChange(e);
                      const templateId = form.getValues("leadTimeTemplateId");
                      if (calculationDirection === "backward" && templateId) {
                        calculateDatesFromDelivery(e.target.value, templateId);
                      }
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Order Deadline</FormLabel>
                <FormControl>
                  <Input type="date" {...field} data-testid="input-endDate" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="cutoffDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Final Cutoff</FormLabel>
                <FormControl>
                  <Input type="date" {...field} data-testid="input-cutoffDate" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {Object.keys(milestoneDates).length > 0 && (
          <div className="border-t pt-3 mt-3">
            <button
              type="button"
              onClick={() => setShowAllMilestones(!showAllMilestones)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              data-testid="button-toggle-all-milestones"
            >
              <span className={`transition-transform ${showAllMilestones ? "rotate-90" : ""}`}>▶</span>
              {showAllMilestones ? "Hide" : "Show"} All Milestones ({Object.keys(milestoneDates).length})
            </button>
            
            {showAllMilestones && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-muted-foreground mb-2">
                  Adjust individual milestone dates as needed. Changes will be saved with the campaign.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(milestoneDates)
                    .sort(([, a], [, b]) => new Date(a).getTime() - new Date(b).getTime())
                    .map(([type, date]) => (
                    <div key={type} className="flex flex-col gap-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        {getMilestoneLabel(type)}
                      </label>
                      <Input
                        type="date"
                        value={date}
                        onChange={(e) => {
                          setMilestoneDates(prev => ({ ...prev, [type]: e.target.value }));
                          if (type === "campaign_start") form.setValue("startDate", e.target.value);
                          if (type === "delivery_date") form.setValue("expectedDeliveryDate", e.target.value);
                          if (type === "order_deadline") form.setValue("endDate", e.target.value);
                          if (type === "final_order_due") form.setValue("cutoffDate", e.target.value);
                        }}
                        className="h-8 text-sm"
                        data-testid={`input-milestone-${type}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <FormField
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Status</FormLabel>
            <Select onValueChange={field.onChange} value={field.value || ""}>
              <FormControl>
                <SelectTrigger data-testid="select-status">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="collecting">Collecting Orders</SelectItem>
                <SelectItem value="submitted">Orders Submitted</SelectItem>
                <SelectItem value="production">In Production</SelectItem>
                <SelectItem value="scheduled">Delivery Scheduled</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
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
              <Textarea {...field} value={field.value || ""} data-testid="input-notes" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );

  const renderOrganizationForm = () => (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Organization Name</FormLabel>
            <FormControl>
              <Input {...field} data-testid="input-name" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="type"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Type</FormLabel>
            <Select onValueChange={field.onChange} value={field.value || ""}>
              <FormControl>
                <SelectTrigger data-testid="select-type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="School">School</SelectItem>
                <SelectItem value="Church">Church</SelectItem>
                <SelectItem value="Sports Team">Sports Team</SelectItem>
                <SelectItem value="Nonprofit">Nonprofit</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="address"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Address</FormLabel>
            <FormControl>
              <Input {...field} data-testid="input-address" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="grid grid-cols-3 gap-4">
        <FormField
          control={form.control}
          name="city"
          render={({ field }) => (
            <FormItem>
              <FormLabel>City</FormLabel>
              <FormControl>
                <Input {...field} data-testid="input-city" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="state"
          render={({ field }) => (
            <FormItem>
              <FormLabel>State</FormLabel>
              <FormControl>
                <Input {...field} data-testid="input-state" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="zipCode"
          render={({ field }) => (
            <FormItem>
              <FormLabel>ZIP</FormLabel>
              <FormControl>
                <Input {...field} data-testid="input-zipCode" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone</FormLabel>
              <FormControl>
                <Input {...field} data-testid="input-phone" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" {...field} data-testid="input-email" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <FormField
        control={form.control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes</FormLabel>
            <FormControl>
              <Textarea {...field} value={field.value || ""} data-testid="input-notes" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );

  const getTitle = () => {
    const action = isEditing ? "Edit" : "New";
    const type = entityType.charAt(0).toUpperCase() + entityType.slice(1);
    return `${action} ${type}`;
  };

  return (
    <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" data-testid="entity-form-dialog">
        <DialogHeader>
          <DialogTitle>{getTitle()}</DialogTitle>
          <DialogDescription>
            {isEditing ? "Update the information below." : "Fill in the details to create a new entry."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {entityType === "contact" && renderContactForm()}
            {entityType === "campaign" && renderCampaignForm()}
            {entityType === "organization" && renderOrganizationForm()}

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel">
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending} data-testid="button-submit">
                {mutation.isPending ? "Saving..." : isEditing ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
