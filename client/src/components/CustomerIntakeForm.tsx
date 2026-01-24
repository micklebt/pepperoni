import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  Building2, 
  User, 
  Users,
  Calendar,
  Truck,
  CheckCircle2,
  ArrowRight, 
  ArrowLeft,
  Sparkles,
  Mail,
  Phone,
  MapPin,
  Wrench
} from "lucide-react";

// Production schema with required validations (public mode)
const formSchema = z.object({
  organizationName: z.string().min(2, "Organization name is required"),
  reasonForFundraiser: z.string().optional(),
  hasDoneSaleBefore: z.string().optional(),
  previousGroupName: z.string().optional(),
  leadSource: z.string().optional(),
  
  primaryContactFirstName: z.string().min(2, "First name is required"),
  primaryContactLastName: z.string().min(2, "Last name is required"),
  primaryContactPhone: z.string().min(10, "Valid phone number is required"),
  primaryContactEmail: z.string().email("Valid email is required"),
  preferredContactMethod: z.string().optional(),
  
  secondaryContactFirstName: z.string().min(2, "First name is required"),
  secondaryContactLastName: z.string().min(2, "Last name is required"),
  secondaryContactPhone: z.string().min(10, "Valid phone number is required"),
  secondaryContactEmail: z.string().email("Valid email is required"),
  
  participantCount: z.coerce.number().optional(),
  fundraisingGoal: z.string().optional(),
  paymentPayableTo: z.string().min(2, "Payment payable to is required"),
  preferredStartDate: z.string().optional(),
  saleLengthPreference: z.string().optional(),
  
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  zipCode: z.string().min(5, "Zip code is required"),
  deliveryAddress: z.string().min(5, "Delivery address is required"),
  preferredDeliveryDays: z.string().optional(),
  preferredDeliveryTime: z.string().optional(),
  specificDeliveryRequirement: z.string().optional(),
  unavailableDates: z.string().optional(),
  acceptsWeekendDelivery: z.string().optional(),
  
  understandsDeliveryFee: z.boolean().refine(val => val === true, "You must acknowledge the delivery fee policy"),
  acceptsEmailCommunication: z.boolean().optional(),
  wvTaxExempt: z.string().optional(),
  additionalNotes: z.string().optional(),
});

// Staff mode schema - secondary contact, delivery address, and some acknowledgments optional
const staffModeSchema = z.object({
  organizationName: z.string().min(2, "Organization name is required"),
  reasonForFundraiser: z.string().optional(),
  hasDoneSaleBefore: z.string().optional(),
  previousGroupName: z.string().optional(),
  leadSource: z.string().optional(),
  
  primaryContactFirstName: z.string().min(2, "First name is required"),
  primaryContactLastName: z.string().min(2, "Last name is required"),
  primaryContactPhone: z.string().min(10, "Valid phone number is required"),
  primaryContactEmail: z.string().email("Valid email is required"),
  preferredContactMethod: z.string().optional(),
  
  secondaryContactFirstName: z.string().optional(),
  secondaryContactLastName: z.string().optional(),
  secondaryContactPhone: z.string().optional(),
  secondaryContactEmail: z.string().optional(),
  
  participantCount: z.coerce.number().optional(),
  fundraisingGoal: z.string().optional(),
  paymentPayableTo: z.string().optional(),
  preferredStartDate: z.string().optional(),
  saleLengthPreference: z.string().optional(),
  
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  zipCode: z.string().min(5, "Zip code is required"),
  deliveryAddress: z.string().optional(),
  preferredDeliveryDays: z.string().optional(),
  preferredDeliveryTime: z.string().optional(),
  specificDeliveryRequirement: z.string().optional(),
  unavailableDates: z.string().optional(),
  acceptsWeekendDelivery: z.string().optional(),
  
  understandsDeliveryFee: z.boolean().optional(),
  acceptsEmailCommunication: z.boolean().optional(),
  wvTaxExempt: z.string().optional(),
  additionalNotes: z.string().optional(),
});

// Dev mode schema - all fields optional for testing
const devModeSchema = z.object({
  organizationName: z.string().optional(),
  reasonForFundraiser: z.string().optional(),
  hasDoneSaleBefore: z.string().optional(),
  previousGroupName: z.string().optional(),
  leadSource: z.string().optional(),
  
  primaryContactFirstName: z.string().optional(),
  primaryContactLastName: z.string().optional(),
  primaryContactPhone: z.string().optional(),
  primaryContactEmail: z.string().optional(),
  preferredContactMethod: z.string().optional(),
  
  secondaryContactFirstName: z.string().optional(),
  secondaryContactLastName: z.string().optional(),
  secondaryContactPhone: z.string().optional(),
  secondaryContactEmail: z.string().optional(),
  
  participantCount: z.coerce.number().optional(),
  fundraisingGoal: z.string().optional(),
  paymentPayableTo: z.string().optional(),
  preferredStartDate: z.string().optional(),
  saleLengthPreference: z.string().optional(),
  
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  deliveryAddress: z.string().optional(),
  preferredDeliveryDays: z.string().optional(),
  preferredDeliveryTime: z.string().optional(),
  specificDeliveryRequirement: z.string().optional(),
  unavailableDates: z.string().optional(),
  acceptsWeekendDelivery: z.string().optional(),
  
  understandsDeliveryFee: z.boolean().optional(),
  acceptsEmailCommunication: z.boolean().optional(),
  wvTaxExempt: z.string().optional(),
  additionalNotes: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

// Public mode steps (6 steps)
const publicSteps = [
  { id: 1, name: "Organization", icon: Building2, description: "About your group" },
  { id: 2, name: "Primary Contact", icon: User, description: "Main contact person" },
  { id: 3, name: "Secondary Contact", icon: Users, description: "Backup contact" },
  { id: 4, name: "Campaign", icon: Calendar, description: "Fundraiser details" },
  { id: 5, name: "Delivery", icon: Truck, description: "Delivery preferences" },
  { id: 6, name: "Confirm", icon: CheckCircle2, description: "Review & submit" },
];

// Staff mode steps (4 steps - simplified)
const staffSteps = [
  { id: 1, name: "Organization", icon: Building2, description: "About your group" },
  { id: 2, name: "Contact", icon: User, description: "Contact information" },
  { id: 3, name: "Campaign", icon: Calendar, description: "Campaign details" },
  { id: 4, name: "Review", icon: CheckCircle2, description: "Review & submit" },
];

interface CustomerIntakeFormProps {
  mode?: "public" | "staff";
}

const leadSourceOptions = ["Google", "Facebook", "Another fundraiser", "Other"];
const contactMethodOptions = ["Email", "Text", "Phone"];
const saleLengthOptions = ["One week", "Two weeks (Recommended)", "Three weeks", "Other"];
const deliveryDaysOptions = ["Any day", "Monday through Friday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const deliveryTimeOptions = ["9am-11am", "11am-1pm", "1pm-3pm", "3pm-5pm", "5pm-7pm", "Anytime"];
const weekendDeliveryOptions = ["Saturday", "Sunday", "Not available weekends"];
const taxExemptOptions = ["Not in WV", "Yes", "No"];

export function CustomerIntakeForm({ mode = "public" }: CustomerIntakeFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [devMode, setDevMode] = useState(false);
  const { toast } = useToast();
  
  const isStaffMode = mode === "staff";
  const steps = isStaffMode ? staffSteps : publicSteps;
  
  // Spam protection: track form load time and honeypot field (only used in public mode)
  const formLoadTime = useRef(Date.now());
  const [honeypot, setHoneypot] = useState("");

  // Select the appropriate schema based on mode and devMode
  const getSchema = () => {
    if (devMode) return devModeSchema;
    if (isStaffMode) return staffModeSchema;
    return formSchema;
  };

  const form = useForm<FormData>({
    resolver: zodResolver(getSchema()),
    defaultValues: {
      organizationName: "",
      reasonForFundraiser: "",
      hasDoneSaleBefore: "",
      previousGroupName: "",
      leadSource: "",
      primaryContactFirstName: "",
      primaryContactLastName: "",
      primaryContactPhone: "",
      primaryContactEmail: "",
      preferredContactMethod: "",
      secondaryContactFirstName: "",
      secondaryContactLastName: "",
      secondaryContactPhone: "",
      secondaryContactEmail: "",
      participantCount: undefined,
      fundraisingGoal: "",
      paymentPayableTo: "",
      preferredStartDate: "",
      saleLengthPreference: "",
      city: "",
      state: "",
      zipCode: "",
      deliveryAddress: "",
      preferredDeliveryDays: "",
      preferredDeliveryTime: "",
      specificDeliveryRequirement: "",
      unavailableDates: "",
      acceptsWeekendDelivery: "",
      understandsDeliveryFee: false,
      acceptsEmailCommunication: true,
      wvTaxExempt: "",
      additionalNotes: "",
    },
  });

  const hasDoneSaleBefore = form.watch("hasDoneSaleBefore");

  // Clear validation errors when dev mode or form mode changes
  useEffect(() => {
    form.clearErrors();
  }, [devMode, mode, form]);

  const submitMutation = useMutation({
    mutationFn: async (data: FormData) => {
      // Build submission data with source field
      const submissionData: Record<string, unknown> = {
        ...data,
        source: isStaffMode ? "staff" : "public",
      };
      
      // Include spam protection fields only in public mode
      if (!isStaffMode) {
        submissionData._honeypot = honeypot;
        submissionData._formLoadTime = formLoadTime.current;
        submissionData._submitTime = Date.now();
      }
      
      const response = await apiRequest("POST", "/api/intake/submit", submissionData);
      return response.json();
    },
    onSuccess: () => {
      setIsSubmitted(true);
      toast({
        title: "Form Submitted!",
        description: "We'll review your information and be in touch soon.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Submission Failed",
        description: error.message || "Please try again or contact us directly.",
        variant: "destructive",
      });
    },
  });

  const progress = (currentStep / steps.length) * 100;

  const getFieldsForStep = (step: number): (keyof FormData)[] => {
    if (isStaffMode) {
      // Staff mode: 4 steps
      switch (step) {
        case 1: return ["organizationName"];
        case 2: return ["primaryContactFirstName", "primaryContactLastName", "primaryContactPhone", "primaryContactEmail"];
        case 3: return []; // Campaign step - paymentPayableTo optional in staff mode
        case 4: return ["city", "state", "zipCode"]; // Review step - deliveryAddress and understandsDeliveryFee optional
        default: return [];
      }
    } else {
      // Public mode: 6 steps
      switch (step) {
        case 1: return ["organizationName"];
        case 2: return ["primaryContactFirstName", "primaryContactLastName", "primaryContactPhone", "primaryContactEmail"];
        case 3: return ["secondaryContactFirstName", "secondaryContactLastName", "secondaryContactPhone", "secondaryContactEmail"];
        case 4: return ["paymentPayableTo"];
        case 5: return ["city", "state", "zipCode", "deliveryAddress"];
        case 6: return ["understandsDeliveryFee"];
        default: return [];
      }
    }
  };

  const nextStep = async () => {
    // Skip validation in dev mode
    if (devMode) {
      if (currentStep < steps.length) {
        setCurrentStep(currentStep + 1);
      }
      return;
    }
    
    const fieldsToValidate = getFieldsForStep(currentStep);
    const isValid = await form.trigger(fieldsToValidate);
    if (isValid && currentStep < steps.length) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const onSubmit = (data: FormData) => {
    const transformedData = {
      ...data,
      hasDoneSaleBefore: data.hasDoneSaleBefore === "Yes" ? true : data.hasDoneSaleBefore === "No" ? false : null,
      preferredStartDate: data.preferredStartDate ? new Date(data.preferredStartDate).toISOString() : null,
    };
    submitMutation.mutate(transformedData as unknown as FormData);
  };

  if (isSubmitted) {
    return (
      <Card className="max-w-2xl mx-auto" data-testid="intake-success">
        <CardContent className="pt-12 pb-12 text-center space-y-6">
          <div className="w-20 h-20 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
            <Sparkles className="w-10 h-10 text-primary" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">Thank You!</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              Your intake form has been submitted successfully. Our team will review your information and contact you within 24-48 hours to get your fundraiser started!
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
            <Badge variant="secondary" className="text-sm py-2 px-4">
              <Mail className="w-4 h-4 mr-2" />
              Check your email for confirmation
            </Badge>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-3xl mx-auto" data-testid="customer-intake-form">
      <CardHeader className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-xl">PR</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-xl">
                  {isStaffMode ? "Staff Intake Form" : "Fundraiser Intake Form"}
                </CardTitle>
                {isStaffMode && (
                  <Badge variant="secondary" data-testid="badge-staff-mode">Staff Entry</Badge>
                )}
              </div>
              <CardDescription>
                Complete this form to start your pepperoni roll fundraiser
              </CardDescription>
            </div>
          </div>
          
          {/* Dev Mode Toggle */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800">
            <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <Label htmlFor="dev-mode" className="text-xs font-medium text-amber-700 dark:text-amber-300 cursor-pointer">
              Dev Mode
            </Label>
            <Switch
              id="dev-mode"
              checked={devMode}
              onCheckedChange={setDevMode}
              data-testid="switch-dev-mode"
            />
          </div>
        </div>
        
        {devMode && (
          <div className="bg-amber-100 dark:bg-amber-900 border border-amber-300 dark:border-amber-700 rounded-md px-3 py-2">
            <p className="text-xs text-amber-800 dark:text-amber-200">
              <strong>Dev Mode ON:</strong> All required field validations are disabled. You can skip steps and submit with empty fields.
            </p>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Step {currentStep} of {steps.length}</span>
            <span className="font-medium text-foreground">{steps[currentStep - 1].name}</span>
          </div>
          <Progress value={progress} className="h-2" />
          
          <div className="flex justify-between overflow-x-auto pb-2">
            {steps.map((step) => {
              const StepIcon = step.icon;
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;
              
              return (
                <div
                  key={step.id}
                  className={`flex flex-col items-center gap-1 min-w-[60px] ${
                    isActive ? "text-primary" : isCompleted ? "text-primary/70" : "text-muted-foreground"
                  }`}
                  data-testid={`step-indicator-${step.id}`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : isCompleted
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <StepIcon className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-xs hidden sm:block text-center">{step.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Honeypot field for spam protection - hidden from humans but visible to bots */}
            <div 
              aria-hidden="true" 
              tabIndex={-1}
              style={{ 
                position: 'absolute', 
                left: '-9999px', 
                top: '-9999px',
                opacity: 0,
                pointerEvents: 'none',
              }}
            >
              <label htmlFor="website_url">Website URL (leave blank)</label>
              <input
                type="text"
                id="website_url"
                name="website_url"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                autoComplete="off"
                tabIndex={-1}
              />
            </div>
            
            {currentStep === 1 && (
              <div className="space-y-4" data-testid="step-organization">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <Building2 className="w-4 h-4" />
                  <span>Tell us about your organization</span>
                </div>

                <FormField
                  control={form.control}
                  name="organizationName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Organization Name *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., Lincoln Elementary PTA" 
                          {...field} 
                          data-testid="input-organization-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="reasonForFundraiser"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reason for Fundraiser</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="e.g., New playground equipment, field trip funding, uniforms..." 
                          {...field} 
                          data-testid="input-reason"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="hasDoneSaleBefore"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>Have you done a Pepperoni Rollers sale before?</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex gap-4"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="yes" id="sale-yes" data-testid="radio-sale-yes" />
                            <label htmlFor="sale-yes">Yes</label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="no" id="sale-no" data-testid="radio-sale-no" />
                            <label htmlFor="sale-no">No</label>
                          </div>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {hasDoneSaleBefore === "no" && (
                  <FormField
                    control={form.control}
                    name="previousGroupName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>If you did a sale with another group, what was the group name?</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Previous group name (if applicable)" 
                            {...field} 
                            data-testid="input-previous-group"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={form.control}
                  name="leadSource"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>How did you hear about us?</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-lead-source">
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {leadSourceOptions.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 2 && isStaffMode && (
              <div className="space-y-4" data-testid="step-contact-staff">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <User className="w-4 h-4" />
                  <span>Contact information</span>
                </div>

                <div className="text-sm font-medium text-foreground mb-2">Primary Contact *</div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="primaryContactFirstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="John" 
                            {...field}
                            data-testid="input-primary-first-name" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="primaryContactLastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Smith" 
                            {...field}
                            data-testid="input-primary-last-name" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="primaryContactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="(555) 123-4567" 
                            className="pl-10"
                            {...field}
                            data-testid="input-primary-phone" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="primaryContactEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="john@example.com" 
                            className="pl-10"
                            {...field}
                            data-testid="input-primary-email" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="preferredContactMethod"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>Preferred Contact Method</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex gap-4"
                        >
                          {contactMethodOptions.map((option) => (
                            <div key={option} className="flex items-center space-x-2">
                              <RadioGroupItem value={option} id={`contact-${option}`} data-testid={`radio-contact-${option.toLowerCase()}`} />
                              <label htmlFor={`contact-${option}`}>{option}</label>
                            </div>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="border-t pt-4 mt-4">
                  <div className="text-sm font-medium text-muted-foreground mb-2">Secondary Contact (Optional)</div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="secondaryContactFirstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>First Name</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="Jane" 
                              {...field}
                              data-testid="input-secondary-first-name" 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="secondaryContactLastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Last Name</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="Doe" 
                              {...field}
                              data-testid="input-secondary-last-name" 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="secondaryContactPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input 
                              placeholder="(555) 987-6543" 
                              className="pl-10"
                              {...field}
                              data-testid="input-secondary-phone" 
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="secondaryContactEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input 
                              placeholder="jane@example.com" 
                              className="pl-10"
                              {...field}
                              data-testid="input-secondary-email" 
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            )}

            {currentStep === 2 && !isStaffMode && (
              <div className="space-y-4" data-testid="step-primary-contact">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <User className="w-4 h-4" />
                  <span>Primary contact information</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="primaryContactFirstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="John" 
                            {...field}
                            data-testid="input-primary-first-name" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="primaryContactLastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Smith" 
                            {...field}
                            data-testid="input-primary-last-name" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="primaryContactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="(555) 123-4567" 
                            className="pl-10"
                            {...field}
                            data-testid="input-primary-phone" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="primaryContactEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="john@example.com" 
                            className="pl-10"
                            {...field}
                            data-testid="input-primary-email" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="preferredContactMethod"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>Preferred Contact Method</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex gap-4"
                        >
                          {contactMethodOptions.map((option) => (
                            <div key={option} className="flex items-center space-x-2">
                              <RadioGroupItem value={option} id={`contact-${option}`} data-testid={`radio-contact-${option.toLowerCase()}`} />
                              <label htmlFor={`contact-${option}`}>{option}</label>
                            </div>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 3 && !isStaffMode && (
              <div className="space-y-4" data-testid="step-secondary-contact">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <Users className="w-4 h-4" />
                  <span>Secondary contact information (required as backup)</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="secondaryContactFirstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Jane" 
                            {...field}
                            data-testid="input-secondary-first-name" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="secondaryContactLastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Doe" 
                            {...field}
                            data-testid="input-secondary-last-name" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="secondaryContactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="(555) 987-6543" 
                            className="pl-10"
                            {...field}
                            data-testid="input-secondary-phone" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="secondaryContactEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="jane@example.com" 
                            className="pl-10"
                            {...field}
                            data-testid="input-secondary-email" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {((currentStep === 4 && !isStaffMode) || (currentStep === 3 && isStaffMode)) && (
              <div className="space-y-4" data-testid="step-campaign">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <Calendar className="w-4 h-4" />
                  <span>Campaign details</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="participantCount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Number of Participants</FormLabel>
                        <FormControl>
                          <Input 
                            type="number"
                            placeholder="50" 
                            {...field}
                            onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                            data-testid="input-participant-count" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="fundraisingGoal"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Fundraising Goal</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="$5,000 or 500 Rollers" 
                            {...field}
                            data-testid="input-fundraising-goal" 
                          />
                        </FormControl>
                        <FormDescription className="text-xs">
                          $ amount or # of Rollers
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="paymentPayableTo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Payment Payable To *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Lincoln Elementary PTA" 
                          {...field}
                          data-testid="input-payment-payable" 
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        Who should checks be made out to?
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="preferredStartDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Preferred Start Date</FormLabel>
                      <FormControl>
                        <Input 
                          type="date"
                          {...field}
                          data-testid="input-start-date" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="saleLengthPreference"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sale Length Preference</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-sale-length">
                            <SelectValue placeholder="Select duration..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {saleLengthOptions.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 5 && !isStaffMode && (
              <div className="space-y-4" data-testid="step-delivery">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <Truck className="w-4 h-4" />
                  <span>Delivery preferences</span>
                </div>

                <FormField
                  control={form.control}
                  name="deliveryAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Delivery Address *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="123 School Street" 
                            className="pl-10"
                            {...field}
                            data-testid="input-delivery-address" 
                          />
                        </div>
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
                        <FormLabel>City *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Morgantown" 
                            {...field}
                            data-testid="input-city" 
                          />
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
                        <FormLabel>State *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="WV" 
                            {...field}
                            data-testid="input-state" 
                          />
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
                        <FormLabel>Zip Code *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="26501" 
                            {...field}
                            data-testid="input-zip" 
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
                    name="preferredDeliveryDays"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred Delivery Days</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-delivery-days">
                              <SelectValue placeholder="Select..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {deliveryDaysOptions.map((option) => (
                              <SelectItem key={option} value={option}>
                                {option}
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
                    name="preferredDeliveryTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred Time</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-delivery-time">
                              <SelectValue placeholder="Select..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {deliveryTimeOptions.map((option) => (
                              <SelectItem key={option} value={option}>
                                {option}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="specificDeliveryRequirement"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Specific Delivery Requirements</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., Scouts meet Tuesday at 6pm" 
                          {...field}
                          data-testid="input-delivery-requirement" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="unavailableDates"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unavailable Dates</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="List any dates in the next 2 months that won't work for delivery..." 
                          {...field}
                          data-testid="input-unavailable-dates" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="acceptsWeekendDelivery"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Weekend Delivery</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-weekend-delivery">
                            <SelectValue placeholder="Select availability..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {weekendDeliveryOptions.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 6 && !isStaffMode && (
              <div className="space-y-4" data-testid="step-acknowledgments">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Final acknowledgments</span>
                </div>

                <FormField
                  control={form.control}
                  name="understandsDeliveryFee"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="checkbox-delivery-fee"
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>
                          I understand the $25 delivery fee policy *
                        </FormLabel>
                        <FormDescription>
                          A $25 delivery fee applies to orders under 1,000 units. This fee helps cover transportation costs.
                        </FormDescription>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="acceptsEmailCommunication"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="checkbox-email-communication"
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>
                          I agree to receive email communications
                        </FormLabel>
                        <FormDescription>
                          We'll send updates about your fundraiser and helpful tips.
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="wvTaxExempt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>West Virginia Tax Exempt Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-tax-exempt">
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {taxExemptOptions.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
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
                  name="additionalNotes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Additional Notes</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Any other information we should know..." 
                          {...field}
                          data-testid="input-additional-notes" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 4 && isStaffMode && (
              <div className="space-y-4" data-testid="step-review-staff">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Delivery & Final Details</span>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Morgantown" 
                            {...field}
                            data-testid="input-city" 
                          />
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
                        <FormLabel>State *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="WV" 
                            {...field}
                            data-testid="input-state" 
                          />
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
                        <FormLabel>Zip Code *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="26501" 
                            {...field}
                            data-testid="input-zip" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="deliveryAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Delivery Address</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="123 School Street (optional)" 
                            className="pl-10"
                            {...field}
                            data-testid="input-delivery-address" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="wvTaxExempt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>West Virginia Tax Exempt Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-tax-exempt">
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {taxExemptOptions.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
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
                  name="additionalNotes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Additional Notes</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Any other information we should know..." 
                          {...field}
                          data-testid="input-additional-notes" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            <div className="flex justify-between pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={prevStep}
                disabled={currentStep === 1}
                data-testid="button-prev-step"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Previous
              </Button>

              {currentStep < steps.length ? (
                <Button
                  type="button"
                  onClick={nextStep}
                  data-testid="button-next-step"
                >
                  Next
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={submitMutation.isPending}
                  data-testid="button-submit"
                >
                  {submitMutation.isPending ? "Submitting..." : "Submit Form"}
                </Button>
              )}
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
