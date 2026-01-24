import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useDevMode } from "@/contexts/DevModeContext";
import { 
  Truck, 
  MapPin, 
  Calendar, 
  Clock,
  User,
  Phone,
  CheckCircle2,
  Package,
  AlertCircle
} from "lucide-react";

const createFormSchema = (devModeEnabled: boolean) => {
  return z.object({
    orderId: devModeEnabled ? z.string() : z.string().min(1, "Order ID is required"),
    scheduledDate: devModeEnabled ? z.string() : z.string().min(1, "Delivery date is required"),
    timeWindow: devModeEnabled ? z.string() : z.string().min(1, "Time window is required"),
    deliveryAddress: devModeEnabled ? z.string() : z.string().min(5, "Delivery address is required"),
    deliveryCity: devModeEnabled ? z.string() : z.string().min(2, "City is required"),
    deliveryState: devModeEnabled ? z.string() : z.string().min(2, "State is required"),
    deliveryZip: devModeEnabled ? z.string() : z.string().min(5, "Zip code is required"),
    driverName: z.string().optional(),
    driverPhone: z.string().optional(),
    notes: z.string().optional(),
  });
};

type FormData = z.infer<ReturnType<typeof createFormSchema>>;

const timeWindows = [
  "8:00 AM - 10:00 AM",
  "10:00 AM - 12:00 PM",
  "12:00 PM - 2:00 PM",
  "2:00 PM - 4:00 PM",
  "4:00 PM - 6:00 PM",
];

const deliveryStatuses = [
  { value: "scheduled", label: "Scheduled", icon: Calendar, color: "bg-blue-500" },
  { value: "in_transit", label: "In Transit", icon: Truck, color: "bg-amber-500" },
  { value: "delivered", label: "Delivered", icon: Package, color: "bg-green-500" },
  { value: "confirmed", label: "Confirmed", icon: CheckCircle2, color: "bg-primary" },
  { value: "issue_reported", label: "Issue Reported", icon: AlertCircle, color: "bg-destructive" },
];

export function DeliveryTrackingForm() {
  const [currentStatus, setCurrentStatus] = useState("scheduled");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const { toast } = useToast();
  const { devModeState, getSampleData } = useDevMode();

  const formSchema = useMemo(() => createFormSchema(devModeState.enabled), [devModeState.enabled]);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      orderId: "",
      scheduledDate: "",
      timeWindow: "",
      deliveryAddress: "",
      deliveryCity: "",
      deliveryState: "",
      deliveryZip: "",
      driverName: "",
      driverPhone: "",
      notes: "",
    },
  });

  // Populate form when dev mode preset changes
  useEffect(() => {
    if (devModeState.enabled && devModeState.selectedPreset) {
      const sampleData = getSampleData('deliveryTracking');
      if (sampleData) {
        form.reset(sampleData);
      }
    }
  }, [devModeState.selectedPreset, devModeState.enabled, form, getSampleData]);

  const submitMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("POST", "/api/deliveries", { ...data, status: currentStatus });
      return response;
    },
    onSuccess: () => {
      setIsSubmitted(true);
      toast({
        title: "Delivery Scheduled!",
        description: "The delivery has been successfully scheduled.",
      });
    },
    onError: () => {
      toast({
        title: "Something went wrong",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    submitMutation.mutate(data);
  };

  if (isSubmitted) {
    return (
      <Card className="max-w-2xl mx-auto" data-testid="delivery-success">
        <CardContent className="pt-12 pb-12 text-center space-y-6">
          <div className="w-20 h-20 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
            <Truck className="w-10 h-10 text-primary" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">Delivery Scheduled!</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              The delivery has been added to the schedule. The customer will receive a notification with the delivery details.
            </p>
          </div>
          <Button onClick={() => setIsSubmitted(false)} variant="outline">
            Schedule Another Delivery
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl mx-auto" data-testid="delivery-tracking-form">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center">
            <Truck className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <CardTitle className="text-xl">Delivery Scheduling</CardTitle>
            <CardDescription>
              Schedule and track order deliveries
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="mb-6">
          <Label className="text-sm font-medium mb-3 block">Delivery Status</Label>
          <div className="flex flex-wrap gap-2">
            {deliveryStatuses.map((status) => {
              const StatusIcon = status.icon;
              const isActive = currentStatus === status.value;
              
              return (
                <Button
                  key={status.value}
                  type="button"
                  variant={isActive ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentStatus(status.value)}
                  className="gap-2"
                  data-testid={`status-${status.value}`}
                >
                  <StatusIcon className="w-4 h-4" />
                  {status.label}
                </Button>
              );
            })}
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="orderId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Order ID *</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Package className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input 
                        placeholder="ORD-12345" 
                        className="pl-10"
                        {...field}
                        data-testid="input-order-id" 
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="scheduledDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Delivery Date *</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          type="date"
                          className="pl-10"
                          {...field}
                          data-testid="input-delivery-date" 
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="timeWindow"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Time Window *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-time-window">
                          <Clock className="w-4 h-4 mr-2 text-muted-foreground" />
                          <SelectValue placeholder="Select time..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {timeWindows.map((window) => (
                          <SelectItem key={window} value={window}>
                            {window}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-2 text-sm font-medium">
                <MapPin className="w-4 h-4 text-primary" />
                Delivery Location
              </div>

              <FormField
                control={form.control}
                name="deliveryAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Street Address *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="123 School Street"
                        {...field}
                        data-testid="input-delivery-address" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="deliveryCity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Morgantown"
                          {...field}
                          data-testid="input-delivery-city" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="deliveryState"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>State *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="WV"
                          {...field}
                          data-testid="input-delivery-state" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="deliveryZip"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Zip *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="26501"
                          {...field}
                          data-testid="input-delivery-zip" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-2 text-sm font-medium">
                <User className="w-4 h-4 text-primary" />
                Driver Information (Optional)
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="driverName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Driver Name</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="John Driver"
                          {...field}
                          data-testid="input-driver-name" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="driverPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Driver Phone</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="(555) 123-4567"
                            className="pl-10"
                            {...field}
                            data-testid="input-driver-phone" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Delivery Notes</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Special instructions, gate codes, contact preferences..."
                      className="min-h-20"
                      {...field}
                      data-testid="input-delivery-notes"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button 
              type="submit" 
              className="w-full"
              disabled={submitMutation.isPending}
              data-testid="button-schedule-delivery"
            >
              {submitMutation.isPending ? (
                "Scheduling..."
              ) : (
                <>
                  <Truck className="w-4 h-4 mr-2" />
                  Schedule Delivery
                </>
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
