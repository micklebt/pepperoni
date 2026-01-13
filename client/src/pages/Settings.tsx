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
  Settings as SettingsIcon
} from "lucide-react";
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
  { id: "communication", label: "Communication", icon: Mail },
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

          <TabsContent value="communication">
            <CommunicationSection config={config.communication} />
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
