import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useDevMode } from "@/contexts/DevModeContext";
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  Package,
  DollarSign,
  Users,
  Calculator,
  CheckCircle2,
  Sparkles,
  MapPin,
  Truck,
  Car,
  FileEdit,
  RefreshCw
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Order, OrderLineItem } from "@shared/schema";

const lineItemSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.number().min(0),
  unitPrice: z.number(),
  participantName: z.string().optional(),
});

// Default tax config (used as fallback if config API fails)
const DEFAULT_TAX_CONFIG: Record<string, { rate: number; required: boolean; label: string }> = {
  WV: { rate: 0.075, required: true, label: "West Virginia (7.5% required)" },
  OH: { rate: 0.065, required: false, label: "Ohio (6.5% optional)" },
  PA: { rate: 0.06, required: false, label: "Pennsylvania (6% optional)" },
  OTHER: { rate: 0, required: false, label: "Other State (no tax)" },
};

// Type for config API response
interface AppConfig {
  taxes?: {
    rules: Array<{
      stateCode: string;
      stateName: string;
      rate: number;
      isRequired: boolean;
    }>;
  };
  businessRules?: {
    profitMarginPercent: number;
    minimumOrderAmount: number;
    maximumOrderAmount: number;
  };
  deliveryFees?: {
    defaultTripFee: number;
    mileageRatePerMile: number;
    freeDeliveryThreshold: number;
  };
  products?: Array<{
    id: string;
    name: string;
    pricePerUnit: number;
    costPerUnit: number;
    unitsPerCase: number;
    description: string;
    isActive: boolean;
  }>;
}

// Helper to convert config tax rules to the format used in the form
function buildTaxConfigFromApi(config: AppConfig | undefined): Record<string, { rate: number; required: boolean; label: string }> {
  if (!config?.taxes?.rules) {
    return DEFAULT_TAX_CONFIG;
  }
  
  const taxConfig: Record<string, { rate: number; required: boolean; label: string }> = {};
  
  for (const rule of config.taxes.rules) {
    const ratePercent = (rule.rate * 100).toFixed(1).replace(/\.0$/, '');
    const requiredText = rule.isRequired ? 'required' : 'optional';
    taxConfig[rule.stateCode] = {
      rate: rule.rate,
      required: rule.isRequired,
      label: `${rule.stateName} (${ratePercent}% ${requiredText})`,
    };
  }
  
  // Always include OTHER for unknown states
  if (!taxConfig.OTHER) {
    taxConfig.OTHER = { rate: 0, required: false, label: "Other State (no tax)" };
  }
  
  return taxConfig;
}

const createFormSchema = (isDevMode: boolean) => {
  return z.object({
    campaignId: z.string().optional(),
    organizationName: isDevMode 
      ? z.string().optional() 
      : z.string().min(2, "Organization name is required"),
    contactName: isDevMode 
      ? z.string().optional() 
      : z.string().min(2, "Contact name is required"),
    contactEmail: isDevMode 
      ? z.string().optional() 
      : z.string().email("Valid email is required"),
    contactPhone: z.string().optional(),
    deliveryState: z.string().default("WV"),
    taxOptIn: z.boolean().default(false),
    tripFee: z.number().min(0).optional(),
    mileageFee: z.number().min(0).optional(),
    items: z.array(lineItemSchema),
    notes: z.string().optional(),
  });
};

type FormData = z.infer<ReturnType<typeof createFormSchema>>;

interface CampaignDetails {
  id: string;
  name: string;
  organizationName: string;
  organizationCity: string | null;
  organizationState: string | null;
  contactName: string;
  contactEmail: string | null;
  contactPhone: string | null;
}

interface OrderWithLineItems extends Order {
  lineItems: OrderLineItem[];
}

// Products will be loaded from config API - this is a fallback only
const fallbackProducts = [
  { id: "prod-1", name: "Pepperoni & Cheese", price: 2.50, description: "Classic pepperoni roller with cheese" },
  { id: "prod-2", name: "Cheese Only", price: 2.50, description: "Delicious cheese roller without pepperoni" },
  { id: "prod-3", name: "Pepperoni Only", price: 2.50, description: "Savory pepperoni roller" },
  { id: "prod-4", name: "Pepper Jack", price: 3.00, description: "Specialty roller with pepper jack cheese" },
  { id: "prod-5", name: "Jalapeno Cheddar", price: 3.00, description: "Specialty roller with jalapeno and cheddar" },
  { id: "prod-6", name: "Apple Pie", price: 3.00, description: "Sweet dessert roller" },
];

interface OrderCollectionFormProps {
  campaignId?: string | null;
  initialOrderId?: string | null;
}

export function OrderCollectionForm({ campaignId: propCampaignId, initialOrderId }: OrderCollectionFormProps) {
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(initialOrderId || null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(propCampaignId || null);
  const { toast } = useToast();
  const { devModeState, getSampleData } = useDevMode();
  
  // Use selected campaign or prop campaign
  const campaignId = selectedCampaignId || propCampaignId;
  
  // Update selected campaign when prop changes
  useEffect(() => {
    if (propCampaignId) {
      setSelectedCampaignId(propCampaignId);
    }
  }, [propCampaignId]);
  
  // Fetch all campaigns for the selector (only when no campaign is provided)
  const { data: allCampaigns = [] } = useQuery<Array<{ id: string; name: string; organizationName: string; status: string }>>({
    queryKey: ['/api/campaigns'],
    enabled: !propCampaignId,
  });

  // Fetch application configuration (tax rules, business rules, delivery fees)
  const { data: appConfig } = useQuery<AppConfig>({
    queryKey: ['/api/config'],
  });

  // Build tax config from API response (with fallback to defaults)
  const STATE_TAX_CONFIG = buildTaxConfigFromApi(appConfig);

  // Get business rules from config (with fallbacks)
  const profitMarginPercent = appConfig?.businessRules?.profitMarginPercent ?? 40;
  const minimumOrderAmount = appConfig?.businessRules?.minimumOrderAmount ?? 0;
  const maximumOrderAmount = appConfig?.businessRules?.maximumOrderAmount ?? Infinity;
  
  // Get delivery fees from config (with fallbacks)
  const defaultTripFee = appConfig?.deliveryFees?.defaultTripFee ?? 25;
  const mileageRatePerMile = appConfig?.deliveryFees?.mileageRatePerMile ?? 0.58;
  const freeDeliveryThreshold = appConfig?.deliveryFees?.freeDeliveryThreshold ?? 500;
  
  // Get products from config (with fallback)
  const products = appConfig?.products?.filter(p => p.isActive)?.map(p => ({
    id: p.id,
    name: p.name,
    price: p.pricePerUnit,
    description: p.description || "",
  })) ?? fallbackProducts;

  // Fetch campaign details when campaignId is provided
  const { data: campaignDetails, isLoading: campaignLoading } = useQuery<CampaignDetails>({
    queryKey: ['/api/campaigns', campaignId, 'details'],
    queryFn: async () => {
      const response = await fetch(`/api/campaigns/${campaignId}/details`);
      if (!response.ok) throw new Error('Failed to fetch campaign');
      return response.json();
    },
    enabled: !!campaignId,
  });

  // Fetch existing orders for the campaign
  const { data: existingOrders = [], isLoading: ordersLoading } = useQuery<Order[]>({
    queryKey: ['/api/orders/campaign', campaignId],
    enabled: !!campaignId,
  });

  // Fetch order details when editing
  const { data: orderDetails, isLoading: orderDetailsLoading } = useQuery<OrderWithLineItems>({
    queryKey: ['/api/orders', editingOrderId, 'details'],
    queryFn: async () => {
      const response = await fetch(`/api/orders/${editingOrderId}/details`);
      if (!response.ok) throw new Error('Failed to fetch order');
      return response.json();
    },
    enabled: !!editingOrderId,
  });

  // Filter to show only draft/submitted orders that can be edited
  const editableOrders = existingOrders.filter(order => 
    order.status === 'draft' || order.status === 'submitted'
  );

  // Set editingOrderId from initialOrderId prop when provided
  useEffect(() => {
    if (initialOrderId) {
      setEditingOrderId(initialOrderId);
    }
  }, [initialOrderId]);

  // Auto-select the first existing order when orders are loaded (only if no initialOrderId)
  useEffect(() => {
    if (editableOrders.length > 0 && !editingOrderId && !ordersLoading && !initialOrderId) {
      // Automatically load the first editable order
      setEditingOrderId(editableOrders[0].id);
    }
  }, [editableOrders, editingOrderId, ordersLoading, initialOrderId]);

  const formSchema = createFormSchema(devModeState.enabled);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      campaignId: "",
      organizationName: "",
      contactName: "",
      contactEmail: "",
      contactPhone: "",
      deliveryState: "WV",
      taxOptIn: false,
      tripFee: 0,
      mileageFee: 0,
      items: products.map((p) => ({
        productId: p.id,
        productName: p.name,
        quantity: 0,
        unitPrice: p.price,
        participantName: "",
      })),
      notes: "",
    },
  });

  // Populate form with sample data when dev mode preset changes
  useEffect(() => {
    if (devModeState.enabled && devModeState.selectedPreset) {
      const sampleData = getSampleData('orderCollection');
      if (sampleData) {
        form.reset({
          campaignId: sampleData.campaignId || "",
          organizationName: sampleData.organizationName || "",
          contactName: sampleData.contactName || "",
          contactEmail: sampleData.contactEmail || "",
          contactPhone: sampleData.contactPhone || "",
          deliveryState: sampleData.deliveryState || "WV",
          taxOptIn: sampleData.taxOptIn || false,
          tripFee: sampleData.tripFee || 0,
          mileageFee: sampleData.mileageFee || 0,
          items: sampleData.items || products.map((p) => ({
            productId: p.id,
            productName: p.name,
            quantity: 0,
            unitPrice: p.price,
            participantName: "",
          })),
          notes: sampleData.notes || "",
        });
      }
    }
  }, [devModeState.enabled, devModeState.selectedPreset, getSampleData, form]);

  // Populate form with campaign details when loaded
  useEffect(() => {
    if (campaignDetails && !editingOrderId) {
      form.setValue("campaignId", campaignDetails.id);
      form.setValue("organizationName", campaignDetails.organizationName || "");
      form.setValue("contactName", campaignDetails.contactName || "");
      form.setValue("contactEmail", campaignDetails.contactEmail || "");
      form.setValue("contactPhone", campaignDetails.contactPhone || "");
      // Set state based on organization location
      if (campaignDetails.organizationState) {
        const stateUpper = campaignDetails.organizationState.toUpperCase();
        if (["WV", "OH", "PA"].includes(stateUpper)) {
          form.setValue("deliveryState", stateUpper);
        }
      }
    }
  }, [campaignDetails, editingOrderId, form]);

  // Populate form when loading an existing order for editing
  useEffect(() => {
    if (orderDetails) {
      const lineItemMap = new Map(
        orderDetails.lineItems.map(item => [item.productId, item])
      );
      
      // Preserve organization/contact info from campaign details if available
      const orgName = campaignDetails?.organizationName || form.getValues("organizationName") || "";
      const contactN = campaignDetails?.contactName || form.getValues("contactName") || "";
      const contactE = campaignDetails?.contactEmail || form.getValues("contactEmail") || "";
      const contactP = campaignDetails?.contactPhone || form.getValues("contactPhone") || "";
      
      form.reset({
        campaignId: orderDetails.campaignId || campaignId || "",
        organizationName: orgName,
        contactName: contactN,
        contactEmail: contactE,
        contactPhone: contactP,
        deliveryState: orderDetails.deliveryState || "WV",
        taxOptIn: orderDetails.taxOptIn || false,
        tripFee: parseFloat(orderDetails.tripFee || "0"),
        mileageFee: parseFloat(orderDetails.mileageFee || "0"),
        items: products.map((p) => {
          const existingItem = lineItemMap.get(p.id);
          return {
            productId: p.id,
            productName: p.name,
            quantity: existingItem?.quantity || 0,
            unitPrice: p.price,
            participantName: existingItem?.participantName || "",
          };
        }),
        notes: orderDetails.notes || "",
      });
      
      toast({
        title: "Order loaded",
        description: `Editing order ${orderDetails.orderNumber || orderDetails.id.slice(0, 8)}`,
      });
    }
  }, [orderDetails, campaignId, campaignDetails, form, toast]);

  // Helper to clear editing mode and start fresh
  const handleNewOrder = () => {
    setEditingOrderId(null);
    form.reset({
      campaignId: campaignId || "",
      organizationName: campaignDetails?.organizationName || "",
      contactName: campaignDetails?.contactName || "",
      contactEmail: campaignDetails?.contactEmail || "",
      contactPhone: campaignDetails?.contactPhone || "",
      deliveryState: campaignDetails?.organizationState?.toUpperCase() || "WV",
      taxOptIn: false,
      tripFee: 0,
      mileageFee: 0,
      items: products.map((p) => ({
        productId: p.id,
        productName: p.name,
        quantity: 0,
        unitPrice: p.price,
        participantName: "",
      })),
      notes: "",
    });
  };

  // Helper to safely parse number with NaN guard
  const safeParseFloat = (value: string): number => {
    const parsed = parseFloat(value);
    return isNaN(parsed) ? 0 : parsed;
  };

  const { fields } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const watchedItems = form.watch("items");
  const watchedState = form.watch("deliveryState");
  const watchedTaxOptIn = form.watch("taxOptIn");
  const watchedTripFee = form.watch("tripFee") || 0;
  const watchedMileageFee = form.watch("mileageFee") || 0;
  
  const subtotal = watchedItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
  const itemCount = watchedItems.reduce((sum, item) => sum + item.quantity, 0);
  
  // Calculate tax based on state
  const stateConfig = STATE_TAX_CONFIG[watchedState] || STATE_TAX_CONFIG.OTHER;
  const shouldApplyTax = stateConfig.required || (watchedTaxOptIn && !stateConfig.required);
  const taxRate = shouldApplyTax ? stateConfig.rate : 0;
  const taxableAmount = subtotal; // Tax only applies to products, not fees
  const tax = taxableAmount * taxRate;
  
  // Calculate total with fees
  const feesTotal = watchedTripFee + watchedMileageFee;
  const total = subtotal + tax + feesTotal;
  
  // Calculate amount raised per product (fundraiser profit from config)
  const getAmountRaised = (unitPrice: number, quantity: number) => {
    // Use profit margin from YAML config (converted from percent to decimal)
    const profitMargin = profitMarginPercent / 100;
    return unitPrice * quantity * profitMargin;
  };
  
  const totalRaised = watchedItems.reduce((sum, item) => sum + getAmountRaised(item.unitPrice, item.quantity), 0);

  const submitMutation = useMutation({
    mutationFn: async (data: FormData & { isUpdate?: boolean; orderId?: string }) => {
      const { isUpdate, orderId, ...payload } = data;
      if (isUpdate && orderId) {
        const response = await apiRequest("PUT", `/api/orders/${orderId}`, payload);
        return { ...response, isUpdate: true };
      } else {
        const response = await apiRequest("POST", "/api/orders", payload);
        return { ...response, isUpdate: false };
      }
    },
    onSuccess: (response) => {
      // Invalidate order queries to refresh data
      if (campaignId) {
        queryClient.invalidateQueries({ queryKey: ['/api/orders/campaign', campaignId] });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
      if (editingOrderId) {
        queryClient.invalidateQueries({ queryKey: ['/api/orders', editingOrderId, 'details'] });
      }
      
      if (response.isUpdate) {
        // For updates, show success toast but stay on form for continued editing
        toast({
          title: "Order Updated!",
          description: "Your order has been saved successfully.",
        });
      } else {
        // For new orders, show success screen
        setIsSubmitted(true);
        toast({
          title: "Order Submitted!",
          description: "Your order has been received.",
        });
      }
    },
    onError: (error: any) => {
      console.error("Order mutation error:", error);
      console.error("Full error object:", JSON.stringify(error, null, 2));
      let errorMessage = "Please try again or contact us directly.";
      if (error?.message) {
        // Parse the error message if it contains JSON
        try {
          const parsed = JSON.parse(error.message.replace(/^\d+:\s*/, ''));
          errorMessage = parsed.message || parsed.error || error.message;
        } catch {
          errorMessage = error.message;
        }
      }
      toast({
        title: "Something went wrong",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const updateQuantity = (index: number, delta: number) => {
    const currentValue = form.getValues(`items.${index}.quantity`);
    const newValue = Math.max(0, currentValue + delta);
    form.setValue(`items.${index}.quantity`, newValue);
  };

  const onSubmit = (data: FormData) => {
    const filteredItems = data.items.filter((item) => item.quantity > 0);
    
    if (filteredItems.length === 0) {
      toast({
        title: "No items selected",
        description: "Please add at least one item to your order.",
        variant: "destructive",
      });
      return;
    }

    // Validate order amount against configured limits
    if (minimumOrderAmount > 0 && subtotal < minimumOrderAmount) {
      toast({
        title: "Order minimum not met",
        description: `Order subtotal must be at least $${minimumOrderAmount.toFixed(2)}. Current subtotal: $${subtotal.toFixed(2)}.`,
        variant: "destructive",
      });
      return;
    }

    if (maximumOrderAmount < Infinity && subtotal > maximumOrderAmount) {
      toast({
        title: "Order exceeds maximum",
        description: `Order subtotal cannot exceed $${maximumOrderAmount.toFixed(2)}. Current subtotal: $${subtotal.toFixed(2)}. Please contact us for large orders.`,
        variant: "destructive",
      });
      return;
    }
    
    submitMutation.mutate({
      ...data,
      items: filteredItems,
      isUpdate: !!editingOrderId,
      orderId: editingOrderId || undefined,
    });
  };

  if (isSubmitted) {
    return (
      <Card className="max-w-3xl mx-auto" data-testid="order-success">
        <CardContent className="pt-12 pb-12 text-center space-y-6">
          <div className="w-20 h-20 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10 text-primary" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">Order Received!</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              Your order for {itemCount} items totaling ${total.toFixed(2)} has been submitted. 
              You'll receive a confirmation email shortly with payment instructions.
            </p>
          </div>
          <div className="bg-muted/30 rounded-lg p-4 inline-block">
            <div className="text-sm text-muted-foreground">Order Reference</div>
            <div className="text-lg font-mono font-bold text-foreground">
              ORD-{Date.now().toString(36).toUpperCase()}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show campaign selector when no campaign is pre-selected
  if (!propCampaignId && !selectedCampaignId) {
    const activeCampaigns = allCampaigns.filter(c => 
      c.status === 'active' || c.status === 'collecting' || c.status === 'pending' || c.status === 'scheduled'
    );
    
    return (
      <Card className="max-w-2xl mx-auto" data-testid="campaign-selector">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Select a Campaign
          </CardTitle>
          <CardDescription>
            Choose a campaign to view or create orders
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activeCampaigns.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No active campaigns found.</p>
              <p className="text-sm mt-1">Create a campaign from the Pipeline to start collecting orders.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <Select onValueChange={(value) => setSelectedCampaignId(value)}>
                <SelectTrigger data-testid="select-campaign">
                  <SelectValue placeholder="Select a campaign..." />
                </SelectTrigger>
                <SelectContent>
                  {activeCampaigns.map((campaign) => (
                    <SelectItem key={campaign.id} value={campaign.id}>
                      <div className="flex items-center gap-2">
                        <span>{campaign.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({campaign.organizationName})
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Campaign change button - shown when campaign was selected (not passed as prop) */}
      {!propCampaignId && selectedCampaignId && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedCampaignId(null)}
            data-testid="button-change-campaign"
          >
            Change Campaign
          </Button>
        </div>
      )}
      
      {/* Existing Orders Panel - shown when campaign has orders */}
      {campaignId && editableOrders.length > 0 && (
        <Card className="border-primary/20 bg-primary/5" data-testid="existing-orders-panel">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileEdit className="w-5 h-5 text-primary" />
                <CardTitle className="text-base">Existing Orders for this Campaign</CardTitle>
              </div>
              {editingOrderId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleNewOrder}
                  data-testid="button-new-order"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Start New Order
                </Button>
              )}
            </div>
            <CardDescription>
              {editingOrderId 
                ? "You are editing an existing order. Changes will be saved to this order."
                : "Select an order to continue editing, or start a new one below."
              }
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              {editableOrders.map((order) => (
                <Button
                  key={order.id}
                  type="button"
                  variant={editingOrderId === order.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setEditingOrderId(order.id)}
                  disabled={orderDetailsLoading && editingOrderId === order.id}
                  data-testid={`button-load-order-${order.id}`}
                >
                  {orderDetailsLoading && editingOrderId === order.id ? (
                    <RefreshCw className="w-4 h-4 mr-1 animate-spin" />
                  ) : (
                    <FileEdit className="w-4 h-4 mr-1" />
                  )}
                  {order.orderNumber || `Order ${order.id.slice(0, 8)}`}
                  <Badge variant="secondary" className="ml-2 text-xs">
                    {order.status}
                  </Badge>
                  <span className="ml-1 text-xs opacity-70">
                    ${parseFloat(order.total || "0").toFixed(2)}
                  </span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Campaign context banner */}
      {campaignDetails && (
        <Card className="border-muted bg-muted/30" data-testid="campaign-context">
          <CardContent className="py-3">
            <div className="flex items-center gap-3 text-sm">
              <Badge variant="outline">Campaign</Badge>
              <span className="font-medium">{campaignDetails.name}</span>
              <span className="text-muted-foreground">-</span>
              <span className="text-muted-foreground">{campaignDetails.organizationName}</span>
              {campaignDetails.organizationCity && campaignDetails.organizationState && (
                <>
                  <span className="text-muted-foreground">-</span>
                  <span className="text-muted-foreground flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {campaignDetails.organizationCity}, {campaignDetails.organizationState}
                  </span>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card data-testid="order-collection-form">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center">
              <ShoppingCart className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <CardTitle className="text-xl">
                {editingOrderId ? "Edit Order" : "Order Collection Form"}
              </CardTitle>
              <CardDescription>
                {editingOrderId 
                  ? "Update the quantities and details for this order"
                  : "Aggregate orders from your fundraiser participants"
                }
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4 p-4 bg-muted/30 rounded-lg">
                <FormField
                  control={form.control}
                  name="organizationName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Organization Name {!devModeState.enabled && "*"}</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Lincoln Elementary PTA" 
                          {...field}
                          data-testid="input-org-name" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact Name {!devModeState.enabled && "*"}</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="John Smith" 
                          {...field}
                          data-testid="input-contact-name" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email {!devModeState.enabled && "*"}</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="john@example.com" 
                          {...field}
                          data-testid="input-contact-email" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="(555) 123-4567" 
                          {...field}
                          data-testid="input-contact-phone" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Package className="w-5 h-5 text-primary" />
                    Select Products
                  </h3>
                  <Badge variant="secondary">
                    {itemCount} items selected
                  </Badge>
                </div>

                <div className="space-y-3">
                  {fields.map((field, index) => {
                    const product = products.find((p) => p.id === field.productId);
                    const quantity = watchedItems[index]?.quantity || 0;
                    const lineTotal = quantity * (product?.price || 0);
                    
                    return (
                      <div
                        key={field.id}
                        className={`flex items-center gap-4 p-4 rounded-lg border transition-colors ${
                          quantity > 0 
                            ? "border-primary/30 bg-primary/5" 
                            : "border-border bg-card"
                        }`}
                        data-testid={`product-row-${index}`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium text-sm">{product?.name}</h4>
                            {quantity > 0 && (
                              <Badge variant="secondary" className="text-xs">
                                ${lineTotal.toFixed(2)}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">{product?.description}</p>
                          <p className="text-sm font-semibold text-primary mt-1">
                            ${product?.price.toFixed(2)} each
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => updateQuantity(index, -1)}
                            disabled={quantity === 0}
                            data-testid={`button-decrease-${index}`}
                          >
                            <Minus className="w-4 h-4" />
                          </Button>
                          
                          <Input
                            type="number"
                            min="0"
                            className="w-16 text-center h-8"
                            {...form.register(`items.${index}.quantity`, { valueAsNumber: true })}
                            data-testid={`input-quantity-${index}`}
                          />
                          
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => updateQuantity(index, 1)}
                            data-testid={`button-increase-${index}`}
                          >
                            <Plus className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Order Notes</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Any special requests or delivery instructions..."
                        className="min-h-20"
                        {...field}
                        data-testid="input-order-notes" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Delivery State & Tax Section */}
              <div className="p-4 bg-muted/30 rounded-lg space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary" />
                  Delivery Location & Tax
                </h3>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="deliveryState"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Delivery State</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-delivery-state">
                              <SelectValue placeholder="Select state" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="WV">West Virginia</SelectItem>
                            <SelectItem value="OH">Ohio</SelectItem>
                            <SelectItem value="PA">Pennsylvania</SelectItem>
                            <SelectItem value="OTHER">Other State</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Show tax opt-in toggle for optional tax states */}
                  {!stateConfig.required && stateConfig.rate > 0 && (
                    <FormField
                      control={form.control}
                      name="taxOptIn"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                          <div className="space-y-0.5">
                            <FormLabel>Include Sales Tax?</FormLabel>
                            <div className="text-xs text-muted-foreground">
                              {(stateConfig.rate * 100).toFixed(2)}% tax is optional for {watchedState}
                            </div>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="switch-tax-opt-in"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  )}

                  {watchedState === "WV" && (
                    <div className="md:col-span-1 flex items-center p-3 bg-primary/10 rounded-lg border border-primary/20">
                      <div className="text-sm text-primary">
                        <span className="font-medium">7.5% WV Sales Tax</span> will be automatically applied
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Fees Section */}
              <div className="p-4 bg-muted/30 rounded-lg space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Truck className="w-5 h-5 text-primary" />
                  Optional Delivery Fees
                </h3>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="tripFee"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Car className="w-4 h-4" />
                          Trip Fee - Minimum Order Not Met
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input 
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="pl-8"
                              {...field}
                              onChange={(e) => field.onChange(safeParseFloat(e.target.value))}
                              data-testid="input-trip-fee" 
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="mileageFee"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <MapPin className="w-4 h-4" />
                          Mileage Fee
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input 
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="pl-8"
                              {...field}
                              onChange={(e) => field.onChange(safeParseFloat(e.target.value))}
                              data-testid="input-mileage-fee" 
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex-col space-y-4 bg-muted/30 border-t">
              <div className="w-full space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal ({itemCount} items)</span>
                  <span className="font-medium">${subtotal.toFixed(2)}</span>
                </div>
                
                {/* Trip Fee */}
                {watchedTripFee > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Trip Fee</span>
                    <span className="font-medium">${watchedTripFee.toFixed(2)}</span>
                  </div>
                )}
                
                {/* Mileage Fee */}
                {watchedMileageFee > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Mileage Fee</span>
                    <span className="font-medium">${watchedMileageFee.toFixed(2)}</span>
                  </div>
                )}
                
                {/* Tax with state info */}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Tax ({(taxRate * 100).toFixed(1)}% {watchedState})
                    {!stateConfig.required && stateConfig.rate > 0 && (
                      <span className="text-xs ml-1">
                        {watchedTaxOptIn ? "(included)" : "(not included)"}
                      </span>
                    )}
                  </span>
                  <span className="font-medium">${tax.toFixed(2)}</span>
                </div>
                
                <div className="flex justify-between text-lg font-bold border-t pt-2">
                  <span>Total</span>
                  <span className="text-primary">${total.toFixed(2)}</span>
                </div>
                
                {/* Amount Raised Breakdown */}
                {totalRaised > 0 && (
                  <div className="border-t pt-2 mt-2 space-y-1">
                    <div className="flex justify-between text-sm font-semibold text-primary">
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-4 h-4" />
                        Amount Raised for Your Organization
                      </span>
                      <span>${totalRaised.toFixed(2)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Breakdown by product:
                    </div>
                    {watchedItems.filter(item => item.quantity > 0).map((item, idx) => {
                      const raised = getAmountRaised(item.unitPrice, item.quantity);
                      return (
                        <div key={idx} className="flex justify-between text-xs text-muted-foreground pl-4">
                          <span>{item.productName} ({item.quantity}x)</span>
                          <span>${raised.toFixed(2)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <Button 
                type="submit" 
                className="w-full"
                disabled={submitMutation.isPending || itemCount === 0}
                data-testid="button-submit-order"
              >
                {submitMutation.isPending ? (
                  editingOrderId ? "Updating Order..." : "Submitting Order..."
                ) : (
                  <>
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    {editingOrderId ? `Update Order ($${total.toFixed(2)})` : `Submit Order ($${total.toFixed(2)})`}
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
}
