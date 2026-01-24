import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Building2, 
  DollarSign, 
  Package, 
  Truck, 
  Mail, 
  GitBranch,
  Loader2,
  Save,
  Plus,
  Trash2,
  RefreshCw,
  Settings as SettingsIcon,
  ArrowLeft,
  MessageSquare,
  Clock,
  Zap,
  Timer,
  Calendar,
  Edit2,
  Check,
  X
} from "lucide-react";
import { Link } from "wouter";
import { NavHeader } from "@/components/NavHeader";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { AppConfig } from "@shared/config";

const brandingFormSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  tagline: z.string(),
  supportEmail: z.string().email("Valid email required"),
  supportPhone: z.string(),
  websiteUrl: z.string().url().optional().or(z.literal("")),
});

const businessRulesFormSchema = z.object({
  profitMarginPercent: z.coerce.number().min(0).max(100),
  minimumOrderAmount: z.coerce.number().min(0),
  maximumOrderAmount: z.coerce.number().positive().optional(),
  defaultDeliveryLeadDays: z.coerce.number().int().positive(),
  orderDeadlineLeadDays: z.coerce.number().int().positive(),
  paymentTermsDays: z.coerce.number().int().positive(),
  allowPartialPayments: z.boolean(),
  requireSignatureOnDelivery: z.boolean(),
});

const taxRuleSchema = z.object({
  stateCode: z.string().length(2),
  stateName: z.string().min(1),
  rate: z.coerce.number().min(0).max(1),
  isRequired: z.boolean(),
  description: z.string().optional(),
});

const taxConfigFormSchema = z.object({
  defaultTaxExempt: z.boolean(),
  rules: z.array(taxRuleSchema),
});

const productSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  pricePerUnit: z.coerce.number().positive(),
  costPerUnit: z.coerce.number().positive(),
  unitsPerCase: z.coerce.number().int().positive(),
  description: z.string().optional(),
  isActive: z.boolean(),
});

const productsFormSchema = z.array(productSchema);

const deliveryFeesFormSchema = z.object({
  defaultTripFee: z.coerce.number().min(0),
  mileageRatePerMile: z.coerce.number().min(0),
  freeDeliveryThreshold: z.coerce.number().min(0).optional(),
});

const communicationFormSchema = z.object({
  senderName: z.string().min(1),
  senderEmail: z.string().email(),
  enableEmailNotifications: z.boolean(),
  enableSmsNotifications: z.boolean(),
  reminderDaysBeforeDeadline: z.coerce.number().int().min(0),
  followUpDaysAfterDelivery: z.coerce.number().int().min(0),
});

const statusSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  order: z.coerce.number().int().optional(),
  isTerminal: z.boolean().optional(),
});

const workflowFormSchema = z.object({
  leadStatuses: z.array(statusSchema),
  campaignStatuses: z.array(statusSchema),
  orderStatuses: z.array(z.object({
    id: z.string(),
    label: z.string(),
    color: z.string(),
  })),
  deliveryStatuses: z.array(z.object({
    id: z.string(),
    label: z.string(),
    color: z.string(),
  })),
});

const tabConfig = [
  { id: "branding", label: "Branding", icon: Building2 },
  { id: "businessRules", label: "Business Rules", icon: DollarSign },
  { id: "taxes", label: "Tax Rules", icon: DollarSign },
  { id: "products", label: "Products", icon: Package },
  { id: "deliveryFees", label: "Delivery Fees", icon: Truck },
  { id: "leadTimeTemplates", label: "Milestones", icon: Calendar },
  { id: "communication", label: "Communication", icon: Mail },
  { id: "smsAutomation", label: "SMS Automation", icon: MessageSquare },
  { id: "workflow", label: "Workflow", icon: GitBranch },
];

export default function Settings() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("branding");

  const { data: config, isLoading, error } = useQuery<AppConfig>({
    queryKey: ["/api/config"],
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <NavHeader />
        <div className="flex items-center justify-center h-[calc(100vh-56px)]">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" data-testid="loading-config" />
        </div>
      </div>
    );
  }

  if (error || !config) {
    return (
      <div className="min-h-screen bg-background">
        <NavHeader />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Card>
            <CardContent className="pt-6">
              <p className="text-destructive" data-testid="text-config-error">Failed to load configuration</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <NavHeader />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
            <div className="p-2 rounded-lg bg-primary/10">
              <SettingsIcon className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-foreground" data-testid="text-settings-title">Settings</h1>
              <p className="text-sm text-muted-foreground">
                Manage application configuration (v{config.version})
              </p>
            </div>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6 flex-wrap h-auto gap-1" data-testid="tabs-settings">
            {tabConfig.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger 
                  key={tab.id} 
                  value={tab.id} 
                  className="gap-2"
                  data-testid={`tab-${tab.id}`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          <TabsContent value="branding">
            <BrandingSection config={config.branding} />
          </TabsContent>

          <TabsContent value="businessRules">
            <BusinessRulesSection config={config.businessRules} />
          </TabsContent>

          <TabsContent value="taxes">
            <TaxRulesSection config={config.taxes} />
          </TabsContent>

          <TabsContent value="products">
            <ProductsSection products={config.products} />
          </TabsContent>

          <TabsContent value="deliveryFees">
            <DeliveryFeesSection config={config.deliveryFees} />
          </TabsContent>

          <TabsContent value="leadTimeTemplates">
            <LeadTimeTemplatesSection />
          </TabsContent>

          <TabsContent value="communication">
            <CommunicationSection config={config.communication} />
          </TabsContent>

          <TabsContent value="smsAutomation">
            <SmsAutomationSection config={(config as any).smsAutomation} />
          </TabsContent>

          <TabsContent value="workflow">
            <WorkflowSection config={config.workflow} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function BrandingSection({ config }: { config: AppConfig["branding"] }) {
  const { toast } = useToast();
  
  const form = useForm({
    resolver: zodResolver(brandingFormSchema),
    defaultValues: {
      companyName: config.companyName,
      tagline: config.tagline,
      supportEmail: config.supportEmail,
      supportPhone: config.supportPhone,
      websiteUrl: config.websiteUrl || "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof brandingFormSchema>) => {
      const res = await apiRequest("PUT", "/api/config/branding", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Branding settings saved." });
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Branding</CardTitle>
        <CardDescription>Company name, contact information, and branding details</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <FormField
              control={form.control}
              name="companyName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company Name</FormLabel>
                  <FormControl>
                    <Input {...field} data-testid="input-company-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="tagline"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tagline</FormLabel>
                  <FormControl>
                    <Input {...field} data-testid="input-tagline" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="supportEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Support Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} data-testid="input-support-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="supportPhone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Support Phone</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-support-phone" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="websiteUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Website URL</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="https://example.com" data-testid="input-website-url" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={mutation.isPending} data-testid="button-save-branding">
              {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function BusinessRulesSection({ config }: { config: AppConfig["businessRules"] }) {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(businessRulesFormSchema),
    defaultValues: {
      profitMarginPercent: config.profitMarginPercent,
      minimumOrderAmount: config.minimumOrderAmount,
      maximumOrderAmount: config.maximumOrderAmount,
      defaultDeliveryLeadDays: config.defaultDeliveryLeadDays,
      orderDeadlineLeadDays: config.orderDeadlineLeadDays,
      paymentTermsDays: config.paymentTermsDays,
      allowPartialPayments: config.allowPartialPayments,
      requireSignatureOnDelivery: config.requireSignatureOnDelivery,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof businessRulesFormSchema>) => {
      const res = await apiRequest("PUT", "/api/config/businessRules", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Business rules saved." });
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Business Rules</CardTitle>
        <CardDescription>Order limits, payment terms, and operational settings</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="profitMarginPercent"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Profit Margin (%)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} data-testid="input-profit-margin" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="minimumOrderAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Minimum Order ($)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} data-testid="input-min-order" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="maximumOrderAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Maximum Order ($)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} data-testid="input-max-order" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Separator />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="defaultDeliveryLeadDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Delivery Lead Days</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} data-testid="input-delivery-lead-days" />
                    </FormControl>
                    <FormDescription>Days before delivery date</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="orderDeadlineLeadDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Order Deadline Lead Days</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} data-testid="input-order-deadline-days" />
                    </FormControl>
                    <FormDescription>Days before order cutoff</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="paymentTermsDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Terms (Days)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} data-testid="input-payment-terms" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Separator />
            <div className="flex flex-wrap gap-6">
              <FormField
                control={form.control}
                name="allowPartialPayments"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-partial-payments" />
                    </FormControl>
                    <FormLabel className="!mt-0">Allow Partial Payments</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="requireSignatureOnDelivery"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-require-signature" />
                    </FormControl>
                    <FormLabel className="!mt-0">Require Signature on Delivery</FormLabel>
                  </FormItem>
                )}
              />
            </div>
            <Button type="submit" disabled={mutation.isPending} data-testid="button-save-business-rules">
              {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function TaxRulesSection({ config }: { config: AppConfig["taxes"] }) {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(taxConfigFormSchema),
    defaultValues: {
      defaultTaxExempt: config.defaultTaxExempt,
      rules: config.rules,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "rules",
  });

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof taxConfigFormSchema>) => {
      const res = await apiRequest("PUT", "/api/config/taxes", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Tax rules saved." });
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tax Rules</CardTitle>
        <CardDescription>Configure state tax rates and requirements</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <FormField
              control={form.control}
              name="defaultTaxExempt"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-tax-exempt" />
                  </FormControl>
                  <FormLabel className="!mt-0">Default Tax Exempt</FormLabel>
                </FormItem>
              )}
            />
            <Separator />
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium">Tax Rules by State</h4>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => append({ stateCode: "", stateName: "", rate: 0, isRequired: false, description: "" })}
                  data-testid="button-add-tax-rule"
                >
                  <Plus className="w-4 h-4 mr-1" /> Add Rule
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>State Code</TableHead>
                    <TableHead>State Name</TableHead>
                    <TableHead>Rate (%)</TableHead>
                    <TableHead>Required</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id}>
                      <TableCell>
                        <Input
                          {...form.register(`rules.${index}.stateCode`)}
                          className="w-16"
                          maxLength={2}
                          data-testid={`input-tax-state-code-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          {...form.register(`rules.${index}.stateName`)}
                          className="w-32"
                          data-testid={`input-tax-state-name-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.001"
                          {...form.register(`rules.${index}.rate`, { valueAsNumber: true })}
                          className="w-20"
                          data-testid={`input-tax-rate-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={form.watch(`rules.${index}.isRequired`)}
                          onCheckedChange={(v) => form.setValue(`rules.${index}.isRequired`, v)}
                          data-testid={`switch-tax-required-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          {...form.register(`rules.${index}.description`)}
                          className="w-48"
                          data-testid={`input-tax-description-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(index)}
                          data-testid={`button-remove-tax-rule-${index}`}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Button type="submit" disabled={mutation.isPending} data-testid="button-save-taxes">
              {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function ProductsSection({ products }: { products: AppConfig["products"] }) {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(z.object({ products: productsFormSchema })),
    defaultValues: { products },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "products",
  });

  const mutation = useMutation({
    mutationFn: async (data: { products: z.infer<typeof productsFormSchema> }) => {
      const res = await apiRequest("PUT", "/api/config/products", data.products);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Products saved." });
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Products</CardTitle>
        <CardDescription>Manage product catalog, pricing, and availability</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({
                  id: `product-${Date.now()}`,
                  name: "",
                  pricePerUnit: 0,
                  costPerUnit: 0,
                  unitsPerCase: 1,
                  description: "",
                  isActive: true,
                })}
                data-testid="button-add-product"
              >
                <Plus className="w-4 h-4 mr-1" /> Add Product
              </Button>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Units/Case</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id}>
                      <TableCell>
                        <Input
                          {...form.register(`products.${index}.id`)}
                          className="w-32"
                          data-testid={`input-product-id-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          {...form.register(`products.${index}.name`)}
                          className="w-40"
                          data-testid={`input-product-name-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          {...form.register(`products.${index}.pricePerUnit`, { valueAsNumber: true })}
                          className="w-20"
                          data-testid={`input-product-price-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          {...form.register(`products.${index}.costPerUnit`, { valueAsNumber: true })}
                          className="w-20"
                          data-testid={`input-product-cost-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          {...form.register(`products.${index}.unitsPerCase`, { valueAsNumber: true })}
                          className="w-16"
                          data-testid={`input-product-units-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          {...form.register(`products.${index}.description`)}
                          className="w-48"
                          data-testid={`input-product-description-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={form.watch(`products.${index}.isActive`)}
                          onCheckedChange={(v) => form.setValue(`products.${index}.isActive`, v)}
                          data-testid={`switch-product-active-${index}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(index)}
                          data-testid={`button-remove-product-${index}`}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Button type="submit" disabled={mutation.isPending} data-testid="button-save-products">
              {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function DeliveryFeesSection({ config }: { config: AppConfig["deliveryFees"] }) {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(deliveryFeesFormSchema),
    defaultValues: {
      defaultTripFee: config.defaultTripFee,
      mileageRatePerMile: config.mileageRatePerMile,
      freeDeliveryThreshold: config.freeDeliveryThreshold,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof deliveryFeesFormSchema>) => {
      const res = await apiRequest("PUT", "/api/config/deliveryFees", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Delivery fees saved." });
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Delivery Fees</CardTitle>
        <CardDescription>Configure delivery pricing and thresholds</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="defaultTripFee"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default Trip Fee ($)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} data-testid="input-trip-fee" />
                    </FormControl>
                    <FormDescription>Base fee per delivery trip</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="mileageRatePerMile"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mileage Rate ($/mile)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} data-testid="input-mileage-rate" />
                    </FormControl>
                    <FormDescription>Per-mile charge</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="freeDeliveryThreshold"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Free Delivery Threshold ($)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} data-testid="input-free-delivery-threshold" />
                    </FormControl>
                    <FormDescription>Order amount for free delivery</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Button type="submit" disabled={mutation.isPending} data-testid="button-save-delivery-fees">
              {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function CommunicationSection({ config }: { config: AppConfig["communication"] }) {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(communicationFormSchema),
    defaultValues: {
      senderName: config.senderName,
      senderEmail: config.senderEmail,
      enableEmailNotifications: config.enableEmailNotifications,
      enableSmsNotifications: config.enableSmsNotifications,
      reminderDaysBeforeDeadline: config.reminderDaysBeforeDeadline,
      followUpDaysAfterDelivery: config.followUpDaysAfterDelivery,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof communicationFormSchema>) => {
      const res = await apiRequest("PUT", "/api/config/communication", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Communication settings saved." });
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Communication</CardTitle>
        <CardDescription>Email and notification settings</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="senderName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sender Name</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-sender-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="senderEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sender Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} data-testid="input-sender-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Separator />
            <div className="flex flex-wrap gap-6">
              <FormField
                control={form.control}
                name="enableEmailNotifications"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-email-notifications" />
                    </FormControl>
                    <FormLabel className="!mt-0">Enable Email Notifications</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="enableSmsNotifications"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-sms-notifications" />
                    </FormControl>
                    <FormLabel className="!mt-0">Enable SMS Notifications</FormLabel>
                  </FormItem>
                )}
              />
            </div>
            <Separator />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="reminderDaysBeforeDeadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reminder Days Before Deadline</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} data-testid="input-reminder-days" />
                    </FormControl>
                    <FormDescription>Days before deadline to send reminders</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="followUpDaysAfterDelivery"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Follow-up Days After Delivery</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} data-testid="input-followup-days" />
                    </FormControl>
                    <FormDescription>Days after delivery to send follow-up</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Button type="submit" disabled={mutation.isPending} data-testid="button-save-communication">
              {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function WorkflowSection({ config }: { config: AppConfig["workflow"] }) {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(workflowFormSchema),
    defaultValues: {
      leadStatuses: config.leadStatuses,
      campaignStatuses: config.campaignStatuses,
      orderStatuses: config.orderStatuses,
      deliveryStatuses: config.deliveryStatuses,
    },
  });

  const leadFields = useFieldArray({ control: form.control, name: "leadStatuses" });
  const campaignFields = useFieldArray({ control: form.control, name: "campaignStatuses" });
  const orderFields = useFieldArray({ control: form.control, name: "orderStatuses" });
  const deliveryFields = useFieldArray({ control: form.control, name: "deliveryStatuses" });

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof workflowFormSchema>) => {
      const res = await apiRequest("PUT", "/api/config/workflow", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Workflow configuration saved." });
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const renderStatusTable = (
    title: string,
    fields: any[],
    fieldArrayMethods: { append: (value: any) => void; remove: (index: number) => void },
    fieldName: "leadStatuses" | "campaignStatuses" | "orderStatuses" | "deliveryStatuses",
    hasExtendedFields: boolean
  ) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">{title}</h4>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fieldArrayMethods.append({
            id: "",
            label: "",
            color: "#94a3b8",
            ...(hasExtendedFields ? { order: fields.length + 1, isTerminal: false } : {}),
          })}
          data-testid={`button-add-${fieldName}`}
        >
          <Plus className="w-4 h-4 mr-1" /> Add
        </Button>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>Label</TableHead>
            <TableHead>Color</TableHead>
            {hasExtendedFields && <TableHead>Order</TableHead>}
            {hasExtendedFields && <TableHead>Terminal</TableHead>}
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fields.map((field, index) => (
            <TableRow key={field.id}>
              <TableCell>
                <Input
                  {...form.register(`${fieldName}.${index}.id` as any)}
                  className="w-24"
                  data-testid={`input-${fieldName}-id-${index}`}
                />
              </TableCell>
              <TableCell>
                <Input
                  {...form.register(`${fieldName}.${index}.label` as any)}
                  className="w-32"
                  data-testid={`input-${fieldName}-label-${index}`}
                />
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    {...form.register(`${fieldName}.${index}.color` as any)}
                    className="w-8 h-8 rounded cursor-pointer border-0"
                    data-testid={`input-${fieldName}-color-${index}`}
                  />
                  <Badge style={{ backgroundColor: form.watch(`${fieldName}.${index}.color` as any) }} className="text-white">
                    Preview
                  </Badge>
                </div>
              </TableCell>
              {hasExtendedFields && (
                <TableCell>
                  <Input
                    type="number"
                    {...form.register(`${fieldName}.${index}.order` as any, { valueAsNumber: true })}
                    className="w-16"
                    data-testid={`input-${fieldName}-order-${index}`}
                  />
                </TableCell>
              )}
              {hasExtendedFields && (
                <TableCell>
                  <Switch
                    checked={form.watch(`${fieldName}.${index}.isTerminal` as any) as boolean}
                    onCheckedChange={(v) => form.setValue(`${fieldName}.${index}.isTerminal` as any, v)}
                    data-testid={`switch-${fieldName}-terminal-${index}`}
                  />
                </TableCell>
              )}
              <TableCell>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => fieldArrayMethods.remove(index)}
                  data-testid={`button-remove-${fieldName}-${index}`}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Workflow</CardTitle>
        <CardDescription>Configure status options for leads, campaigns, orders, and deliveries</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-6">
            {renderStatusTable("Lead Statuses", leadFields.fields, leadFields, "leadStatuses", true)}
            <Separator />
            {renderStatusTable("Campaign Statuses", campaignFields.fields, campaignFields, "campaignStatuses", true)}
            <Separator />
            {renderStatusTable("Order Statuses", orderFields.fields, orderFields, "orderStatuses", false)}
            <Separator />
            {renderStatusTable("Delivery Statuses", deliveryFields.fields, deliveryFields, "deliveryStatuses", false)}
            <Button type="submit" disabled={mutation.isPending} data-testid="button-save-workflow">
              {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

interface SmsAutomationConfig {
  businessHours?: {
    enabled: boolean;
    timezone: string;
    startTime: string;
    endTime: string;
    activeDays: string[];
    afterHoursMessage: string;
  };
  keywordTriggers?: {
    enabled: boolean;
    triggers: Array<{
      pattern: string;
      action: string;
      response: string;
      priority: number;
      caseSensitive: boolean;
    }>;
  };
  inactivityFollowUp?: {
    enabled: boolean;
    rules: Array<{
      name: string;
      inactivityHours: number;
      message: string;
      maxFollowUps: number;
    }>;
  };
}

function SmsAutomationSection({ config }: { config: SmsAutomationConfig | undefined }) {
  const { toast } = useToast();
  const [businessHoursEnabled, setBusinessHoursEnabled] = useState(config?.businessHours?.enabled || false);
  const [keywordTriggersEnabled, setKeywordTriggersEnabled] = useState(config?.keywordTriggers?.enabled || false);
  const [followUpEnabled, setFollowUpEnabled] = useState(config?.inactivityFollowUp?.enabled || false);
  
  const { data: automationStatus } = useQuery<{
    businessHours: { enabled: boolean; currentlyOpen: boolean; timezone: string; startTime: string; endTime: string; activeDays: string[] };
    keywordTriggers: { enabled: boolean; count: number };
    inactivityFollowUp: { enabled: boolean; rulesCount: number };
  }>({
    queryKey: ["/api/sms-automation/status"],
    refetchInterval: 30000,
  });

  const mutation = useMutation({
    mutationFn: async (updates: Partial<SmsAutomationConfig>) => {
      const currentConfig = await apiRequest("/api/config");
      const updatedSmsAutomation = {
        ...(currentConfig as any).smsAutomation,
        ...updates,
      };
      return apiRequest("/api/config", {
        method: "PATCH",
        body: JSON.stringify({ smsAutomation: updatedSmsAutomation }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sms-automation/status"] });
      toast({ title: "Success", description: "SMS automation settings updated" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update settings", variant: "destructive" });
    },
  });

  const toggleBusinessHours = () => {
    const newEnabled = !businessHoursEnabled;
    setBusinessHoursEnabled(newEnabled);
    mutation.mutate({
      businessHours: {
        ...config?.businessHours,
        enabled: newEnabled,
        timezone: config?.businessHours?.timezone || 'America/New_York',
        startTime: config?.businessHours?.startTime || '09:00',
        endTime: config?.businessHours?.endTime || '17:00',
        activeDays: config?.businessHours?.activeDays || ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
        afterHoursMessage: config?.businessHours?.afterHoursMessage || "Thanks for reaching out! We're currently outside business hours. We'll respond when we're back.",
      }
    });
  };

  const toggleKeywordTriggers = () => {
    const newEnabled = !keywordTriggersEnabled;
    setKeywordTriggersEnabled(newEnabled);
    mutation.mutate({
      keywordTriggers: {
        ...config?.keywordTriggers,
        enabled: newEnabled,
        triggers: config?.keywordTriggers?.triggers || [],
      }
    });
  };

  const toggleFollowUp = () => {
    const newEnabled = !followUpEnabled;
    setFollowUpEnabled(newEnabled);
    mutation.mutate({
      inactivityFollowUp: {
        ...config?.inactivityFollowUp,
        enabled: newEnabled,
        rules: config?.inactivityFollowUp?.rules || [],
      }
    });
  };

  const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-primary" />
            <div>
              <CardTitle>Business Hours Auto-Reply</CardTitle>
              <CardDescription>
                Automatically respond to customers when your team is offline
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">Enable Business Hours</div>
              <div className="text-sm text-muted-foreground">
                Send automatic replies outside of business hours
              </div>
            </div>
            <Switch
              checked={businessHoursEnabled}
              onCheckedChange={toggleBusinessHours}
              data-testid="switch-business-hours"
            />
          </div>
          
          {automationStatus && (
            <div className="flex items-center gap-2 text-sm">
              <Badge variant={automationStatus.businessHours.currentlyOpen ? "default" : "secondary"}>
                {automationStatus.businessHours.currentlyOpen ? "Currently Open" : "Currently Closed"}
              </Badge>
              <span className="text-muted-foreground">
                {automationStatus.businessHours.startTime} - {automationStatus.businessHours.endTime} ({automationStatus.businessHours.timezone})
              </span>
            </div>
          )}
          
          {businessHoursEnabled && config?.businessHours && (
            <div className="border rounded-lg p-4 space-y-4 bg-muted/30">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Start Time</label>
                  <Input
                    type="time"
                    defaultValue={config.businessHours.startTime}
                    data-testid="input-start-time"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">End Time</label>
                  <Input
                    type="time"
                    defaultValue={config.businessHours.endTime}
                    data-testid="input-end-time"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium">Active Days</label>
                <div className="flex flex-wrap gap-2">
                  {daysOfWeek.map((day) => (
                    <Badge
                      key={day}
                      variant={config.businessHours.activeDays?.includes(day) ? "default" : "outline"}
                      className="cursor-pointer capitalize"
                      data-testid={`badge-day-${day}`}
                    >
                      {day.slice(0, 3)}
                    </Badge>
                  ))}
                </div>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium">After-Hours Message</label>
                <Input
                  defaultValue={config.businessHours.afterHoursMessage}
                  placeholder="Message to send outside business hours"
                  data-testid="input-after-hours-message"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Zap className="w-5 h-5 text-primary" />
            <div>
              <CardTitle>Keyword Triggers</CardTitle>
              <CardDescription>
                Automatically respond or take action when customers text specific keywords
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">Enable Keyword Triggers</div>
              <div className="text-sm text-muted-foreground">
                Auto-reply based on keywords like STOP, HELP, etc.
              </div>
            </div>
            <Switch
              checked={keywordTriggersEnabled}
              onCheckedChange={toggleKeywordTriggers}
              data-testid="switch-keyword-triggers"
            />
          </div>
          
          {keywordTriggersEnabled && config?.keywordTriggers?.triggers && (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Keyword</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Response</TableHead>
                    <TableHead className="w-10">Priority</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {config.keywordTriggers.triggers.map((trigger, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        <Badge variant="outline">{trigger.pattern}</Badge>
                      </TableCell>
                      <TableCell className="capitalize">{trigger.action.replace('_', ' ')}</TableCell>
                      <TableCell className="max-w-xs truncate text-muted-foreground">
                        {trigger.response}
                      </TableCell>
                      <TableCell>{trigger.priority}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Timer className="w-5 h-5 text-primary" />
            <div>
              <CardTitle>Inactivity Follow-Up</CardTitle>
              <CardDescription>
                Automatically follow up when customers haven't responded
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">Enable Follow-Up Automation</div>
              <div className="text-sm text-muted-foreground">
                Send reminders after periods of customer inactivity
              </div>
            </div>
            <Switch
              checked={followUpEnabled}
              onCheckedChange={toggleFollowUp}
              data-testid="switch-follow-up"
            />
          </div>
          
          {followUpEnabled && config?.inactivityFollowUp?.rules && (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rule Name</TableHead>
                    <TableHead>After</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead className="w-10">Max</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {config.inactivityFollowUp.rules.map((rule, index) => (
                    <TableRow key={index}>
                      <TableCell>{rule.name}</TableCell>
                      <TableCell>{rule.inactivityHours} hours</TableCell>
                      <TableCell className="max-w-xs truncate text-muted-foreground">
                        {rule.message}
                      </TableCell>
                      <TableCell>{rule.maxFollowUps}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Milestone type options
const milestoneTypeOptions = [
  { value: 'campaign_start', label: 'Campaign Start' },
  { value: 'order_deadline', label: 'Order Deadline' },
  { value: 'payment_due', label: 'Payment Due' },
  { value: 'final_order_due', label: 'Final Order Due' },
  { value: 'production_start', label: 'Production Start' },
  { value: 'production_complete', label: 'Production Complete' },
  { value: 'delivery_scheduled', label: 'Delivery Scheduled' },
  { value: 'delivery_date', label: 'Delivery Date' },
  { value: 'followup_due', label: 'Follow-up Due' },
  { value: 'custom', label: 'Custom' },
];

interface LeadTimeTemplate {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  createdAt: string;
  milestones?: LeadTimeMilestone[];
}

interface LeadTimeMilestone {
  id: string;
  templateId: string;
  milestoneType: string;
  customLabel: string | null;
  offsetDays: number;
  offsetDirection: string;
  isBusinessDays: boolean;
  color: string | null;
  sortOrder: number;
}

function LeadTimeTemplatesSection() {
  const { toast } = useToast();
  const [editingTemplate, setEditingTemplate] = useState<LeadTimeTemplate | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDescription, setNewTemplateDescription] = useState("");
  const [editingMilestone, setEditingMilestone] = useState<string | null>(null);
  const [expandedTemplates, setExpandedTemplates] = useState<Set<string>>(new Set());

  const { data: templates = [], isLoading } = useQuery<LeadTimeTemplate[]>({
    queryKey: ["/api/lead-time-templates"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; description: string }) => {
      return apiRequest("POST", "/api/lead-time-templates", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      toast({ title: "Template created successfully" });
      setIsCreating(false);
      setNewTemplateName("");
      setNewTemplateDescription("");
    },
    onError: () => {
      toast({ title: "Failed to create template", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<LeadTimeTemplate> }) => {
      return apiRequest("PUT", `/api/lead-time-templates/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      toast({ title: "Template updated successfully" });
      setEditingTemplate(null);
    },
    onError: () => {
      toast({ title: "Failed to update template", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/lead-time-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      toast({ title: "Template deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete template", variant: "destructive" });
    },
  });

  const createMilestoneMutation = useMutation({
    mutationFn: async ({ templateId, data }: { templateId: string; data: any }) => {
      return apiRequest("POST", `/api/lead-time-templates/${templateId}/milestones`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      toast({ title: "Milestone added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add milestone", variant: "destructive" });
    },
  });

  const updateMilestoneMutation = useMutation({
    mutationFn: async ({ templateId, milestoneId, data }: { templateId: string; milestoneId: string; data: any }) => {
      return apiRequest("PUT", `/api/lead-time-templates/${templateId}/milestones/${milestoneId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      toast({ title: "Milestone updated successfully" });
      setEditingMilestone(null);
    },
    onError: () => {
      toast({ title: "Failed to update milestone", variant: "destructive" });
    },
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: async ({ templateId, milestoneId }: { templateId: string; milestoneId: string }) => {
      return apiRequest("DELETE", `/api/lead-time-templates/${templateId}/milestones/${milestoneId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-time-templates"] });
      toast({ title: "Milestone deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete milestone", variant: "destructive" });
    },
  });

  const toggleExpanded = (templateId: string) => {
    setExpandedTemplates(prev => {
      const next = new Set(prev);
      if (next.has(templateId)) {
        next.delete(templateId);
      } else {
        next.add(templateId);
      }
      return next;
    });
  };

  const handleCreateTemplate = () => {
    if (!newTemplateName.trim()) return;
    createMutation.mutate({
      name: newTemplateName.trim(),
      description: newTemplateDescription.trim(),
    });
  };

  const handleAddMilestone = (templateId: string) => {
    createMilestoneMutation.mutate({
      templateId,
      data: {
        milestoneType: "campaign_start",
        offsetDays: 0,
        offsetDirection: "before",
        isBusinessDays: false,
        sortOrder: 0,
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Lead Time Templates</CardTitle>
              <CardDescription>
                Define milestone schedules relative to the delivery date
              </CardDescription>
            </div>
            <Button onClick={() => setIsCreating(true)} data-testid="button-add-template">
              <Plus className="w-4 h-4 mr-2" />
              Add Template
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isCreating && (
            <div className="mb-4 p-4 border rounded-lg space-y-3">
              <Input
                placeholder="Template name"
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                data-testid="input-new-template-name"
              />
              <Input
                placeholder="Description (optional)"
                value={newTemplateDescription}
                onChange={(e) => setNewTemplateDescription(e.target.value)}
                data-testid="input-new-template-description"
              />
              <div className="flex gap-2">
                <Button onClick={handleCreateTemplate} disabled={createMutation.isPending}>
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create"}
                </Button>
                <Button variant="outline" onClick={() => setIsCreating(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {templates.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No lead time templates created yet. Add one to get started.
            </p>
          ) : (
            <div className="space-y-4">
              {templates.map((template) => (
                <div key={template.id} className="border rounded-lg overflow-hidden">
                  <div 
                    className="p-4 bg-muted/30 flex items-center justify-between cursor-pointer"
                    onClick={() => toggleExpanded(template.id)}
                  >
                    <div className="flex items-center gap-3">
                      <Calendar className="w-5 h-5 text-primary" />
                      <div>
                        <div className="font-medium flex items-center gap-2">
                          {editingTemplate?.id === template.id ? (
                            <Input
                              value={editingTemplate.name}
                              onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                              onClick={(e) => e.stopPropagation()}
                              className="w-48"
                            />
                          ) : (
                            template.name
                          )}
                          {template.isDefault && (
                            <Badge variant="secondary">Default</Badge>
                          )}
                        </div>
                        {template.description && (
                          <p className="text-sm text-muted-foreground">{template.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {editingTemplate?.id === template.id ? (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateMutation.mutate({ id: template.id, data: { name: editingTemplate.name } });
                            }}
                          >
                            <Check className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTemplate(null);
                            }}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTemplate(template);
                            }}
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          {!template.isDefault && (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateMutation.mutate({ id: template.id, data: { isDefault: true } });
                              }}
                            >
                              <Check className="w-4 h-4 text-muted-foreground" title="Set as default" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm("Delete this template?")) {
                                deleteMutation.mutate(template.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {expandedTemplates.has(template.id) && (
                    <div className="p-4 border-t">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium">Milestones</h4>
                        <Button size="sm" variant="outline" onClick={() => handleAddMilestone(template.id)}>
                          <Plus className="w-3 h-3 mr-1" />
                          Add Milestone
                        </Button>
                      </div>

                      {template.milestones && template.milestones.length > 0 ? (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Type</TableHead>
                              <TableHead>Offset</TableHead>
                              <TableHead>Direction</TableHead>
                              <TableHead>Business Days</TableHead>
                              <TableHead className="w-20">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {template.milestones
                              .sort((a, b) => a.sortOrder - b.sortOrder)
                              .map((milestone) => (
                                <TableRow key={milestone.id}>
                                  <TableCell>
                                    {editingMilestone === milestone.id ? (
                                      <select
                                        className="border rounded px-2 py-1 text-sm"
                                        defaultValue={milestone.milestoneType}
                                        data-milestone-type={milestone.id}
                                      >
                                        {milestoneTypeOptions.map((opt) => (
                                          <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      milestoneTypeOptions.find((o) => o.value === milestone.milestoneType)?.label ||
                                      milestone.customLabel ||
                                      milestone.milestoneType
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingMilestone === milestone.id ? (
                                      <Input
                                        type="number"
                                        defaultValue={milestone.offsetDays}
                                        className="w-20"
                                        data-offset-days={milestone.id}
                                      />
                                    ) : (
                                      `${milestone.offsetDays} days`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingMilestone === milestone.id ? (
                                      <select
                                        className="border rounded px-2 py-1 text-sm"
                                        defaultValue={milestone.offsetDirection}
                                        data-offset-direction={milestone.id}
                                      >
                                        <option value="before">Before</option>
                                        <option value="after">After</option>
                                      </select>
                                    ) : (
                                      milestone.offsetDirection
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingMilestone === milestone.id ? (
                                      <input
                                        type="checkbox"
                                        defaultChecked={milestone.isBusinessDays}
                                        data-business-days={milestone.id}
                                      />
                                    ) : (
                                      milestone.isBusinessDays ? "Yes" : "No"
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex gap-1">
                                      {editingMilestone === milestone.id ? (
                                        <>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => {
                                              const typeEl = document.querySelector(`[data-milestone-type="${milestone.id}"]`) as HTMLSelectElement;
                                              const offsetEl = document.querySelector(`[data-offset-days="${milestone.id}"]`) as HTMLInputElement;
                                              const directionEl = document.querySelector(`[data-offset-direction="${milestone.id}"]`) as HTMLSelectElement;
                                              const businessDaysEl = document.querySelector(`[data-business-days="${milestone.id}"]`) as HTMLInputElement;
                                              
                                              updateMilestoneMutation.mutate({
                                                templateId: template.id,
                                                milestoneId: milestone.id,
                                                data: {
                                                  milestoneType: typeEl?.value,
                                                  offsetDays: parseInt(offsetEl?.value || "0"),
                                                  offsetDirection: directionEl?.value,
                                                  isBusinessDays: businessDaysEl?.checked,
                                                },
                                              });
                                            }}
                                          >
                                            <Check className="w-4 h-4" />
                                          </Button>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => setEditingMilestone(null)}
                                          >
                                            <X className="w-4 h-4" />
                                          </Button>
                                        </>
                                      ) : (
                                        <>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => setEditingMilestone(milestone.id)}
                                          >
                                            <Edit2 className="w-4 h-4" />
                                          </Button>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => {
                                              if (confirm("Delete this milestone?")) {
                                                deleteMilestoneMutation.mutate({
                                                  templateId: template.id,
                                                  milestoneId: milestone.id,
                                                });
                                              }
                                            }}
                                          >
                                            <Trash2 className="w-4 h-4 text-destructive" />
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              ))}
                          </TableBody>
                        </Table>
                      ) : (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          No milestones defined. Add milestones to define the schedule.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
