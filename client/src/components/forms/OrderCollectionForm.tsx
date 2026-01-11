import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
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
  Sparkles
} from "lucide-react";

const lineItemSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.number().min(0),
  unitPrice: z.number(),
  participantName: z.string().optional(),
});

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
    items: z.array(lineItemSchema),
    notes: z.string().optional(),
  });
};

type FormData = z.infer<ReturnType<typeof createFormSchema>>;

const sampleProducts = [
  { id: "prod-1", name: "Classic Pepperoni Roll", price: 3.50, description: "Our signature recipe" },
  { id: "prod-2", name: "Cheese Lovers Roll", price: 3.50, description: "Extra mozzarella" },
  { id: "prod-3", name: "Spicy Jalapeño Roll", price: 4.00, description: "With jalapeño kick" },
  { id: "prod-4", name: "Supreme Roll", price: 4.50, description: "Loaded with toppings" },
  { id: "prod-5", name: "Party Pack (12 rolls)", price: 36.00, description: "Perfect for gatherings" },
];

export function OrderCollectionForm() {
  const [isSubmitted, setIsSubmitted] = useState(false);
  const { toast } = useToast();
  const { devModeState, getSampleData } = useDevMode();

  const formSchema = createFormSchema(devModeState.enabled);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      campaignId: "",
      organizationName: "",
      contactName: "",
      contactEmail: "",
      contactPhone: "",
      items: sampleProducts.map((p) => ({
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
          items: sampleData.items || sampleProducts.map((p) => ({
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

  const { fields } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const watchedItems = form.watch("items");
  
  const subtotal = watchedItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
  const itemCount = watchedItems.reduce((sum, item) => sum + item.quantity, 0);
  const tax = subtotal * 0.06;
  const total = subtotal + tax;

  const submitMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("POST", "/api/orders", data);
      return response;
    },
    onSuccess: () => {
      setIsSubmitted(true);
      toast({
        title: "Order Submitted!",
        description: "Your order has been received.",
      });
    },
    onError: () => {
      toast({
        title: "Something went wrong",
        description: "Please try again or contact us directly.",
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
    const filteredData = {
      ...data,
      items: data.items.filter((item) => item.quantity > 0),
    };
    
    if (filteredData.items.length === 0) {
      toast({
        title: "No items selected",
        description: "Please add at least one item to your order.",
        variant: "destructive",
      });
      return;
    }
    
    submitMutation.mutate(filteredData);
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card data-testid="order-collection-form">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center">
              <ShoppingCart className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <CardTitle className="text-xl">Order Collection Form</CardTitle>
              <CardDescription>
                Aggregate orders from your fundraiser participants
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
                    const product = sampleProducts.find((p) => p.id === field.productId);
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
            </CardContent>

            <CardFooter className="flex-col space-y-4 bg-muted/30 border-t">
              <div className="w-full space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal ({itemCount} items)</span>
                  <span className="font-medium">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax (6%)</span>
                  <span className="font-medium">${tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t pt-2">
                  <span>Total</span>
                  <span className="text-primary">${total.toFixed(2)}</span>
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full"
                disabled={submitMutation.isPending || itemCount === 0}
                data-testid="button-submit-order"
              >
                {submitMutation.isPending ? (
                  "Submitting Order..."
                ) : (
                  <>
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    Submit Order (${total.toFixed(2)})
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
