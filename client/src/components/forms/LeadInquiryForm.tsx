import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useDevMode, sampleDataPresets } from "@/contexts/DevModeContext";
import { 
  Building2, 
  User, 
  Target, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft,
  Sparkles,
  Users,
  Calendar,
  Mail,
  Phone,
  MapPin
} from "lucide-react";

const normalFormSchema = z.object({
  // Organization Info
  organizationName: z.string().min(2, "Organization name is required"),
  organizationType: z.string().min(1, "Please select an organization type"),
  address: z.string().optional(),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  zipCode: z.string().min(5, "Valid zip code is required"),
  
  // Contact Info
  firstName: z.string().min(2, "First name is required"),
  lastName: z.string().min(2, "Last name is required"),
  email: z.string().email("Please enter a valid email"),
  phone: z.string().optional(),
  role: z.string().optional(),
  
  // Fundraiser Goals
  fundraiserGoal: z.string().optional(),
  participantCount: z.string().optional(),
  preferredStartDate: z.string().optional(),
  additionalNotes: z.string().optional(),
  leadSource: z.string().optional(),
});

const devModeFormSchema = z.object({
  // Organization Info
  organizationName: z.string().optional(),
  organizationType: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  
  // Contact Info
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  role: z.string().optional(),
  
  // Fundraiser Goals
  fundraiserGoal: z.string().optional(),
  participantCount: z.string().optional(),
  preferredStartDate: z.string().optional(),
  additionalNotes: z.string().optional(),
  leadSource: z.string().optional(),
});

type FormData = z.infer<typeof normalFormSchema>;

const steps = [
  { id: 1, name: "Organization", icon: Building2, description: "Tell us about your group" },
  { id: 2, name: "Contact", icon: User, description: "Your contact information" },
  { id: 3, name: "Goals", icon: Target, description: "Fundraiser details" },
  { id: 4, name: "Complete", icon: CheckCircle2, description: "Review & submit" },
];

const organizationTypes = [
  "School",
  "Church",
  "Sports Team",
  "Nonprofit",
  "Community Group",
  "Scout Troop",
  "Band/Music Group",
  "Other",
];

const contactRoles = [
  "Parent/Volunteer",
  "Teacher",
  "Coach",
  "Director",
  "Administrator",
  "Other",
];

const leadSources = [
  "Google Search",
  "Facebook",
  "Referral from Friend",
  "Past Customer",
  "Flyer/Brochure",
  "Other",
];

export function LeadInquiryForm() {
  const { devModeState, selectPreset, getSampleData } = useDevMode();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const { toast } = useToast();

  const formSchema = devModeState.enabled ? devModeFormSchema : normalFormSchema;

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      organizationName: "",
      organizationType: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      role: "",
      fundraiserGoal: "",
      participantCount: "",
      preferredStartDate: "",
      additionalNotes: "",
      leadSource: "",
    },
  });

  // Populate form when preset is selected
  useEffect(() => {
    if (devModeState.enabled && devModeState.selectedPreset) {
      const sampleData = getSampleData('leadInquiry');
      if (sampleData) {
        form.reset(sampleData);
      }
    }
  }, [devModeState.selectedPreset, devModeState.enabled, form, getSampleData]);

  const submitMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("POST", "/api/leads", data);
      return response;
    },
    onSuccess: () => {
      setIsSubmitted(true);
      toast({
        title: "Inquiry Submitted!",
        description: "We'll be in touch within 24 hours.",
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

  const progress = (currentStep / steps.length) * 100;

  const nextStep = async () => {
    // Skip validation in dev mode
    if (devModeState.enabled) {
      if (currentStep < steps.length) {
        setCurrentStep(currentStep + 1);
      }
      return;
    }

    let fieldsToValidate: (keyof FormData)[] = [];
    
    if (currentStep === 1) {
      fieldsToValidate = ["organizationName", "organizationType", "city", "state", "zipCode"];
    } else if (currentStep === 2) {
      fieldsToValidate = ["firstName", "lastName", "email"];
    }
    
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
    submitMutation.mutate(data);
  };

  if (isSubmitted) {
    return (
      <Card className="max-w-2xl mx-auto" data-testid="inquiry-success">
        <CardContent className="pt-12 pb-12 text-center space-y-6">
          <div className="w-20 h-20 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
            <Sparkles className="w-10 h-10 text-primary" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">Thank You!</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              Your fundraising inquiry has been received. Our team will contact you within 24 hours to discuss how we can help make your fundraiser a success!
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
    <Card className="max-w-2xl mx-auto" data-testid="lead-inquiry-form">
      <CardHeader className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-xl">PR</span>
          </div>
          <div>
            <CardTitle className="text-xl">Start Your Fundraiser</CardTitle>
            <CardDescription>
              Join hundreds of successful fundraising groups
            </CardDescription>
          </div>
        </div>

        {devModeState.enabled && (
          <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">Dev Mode</Badge>
              <span className="text-sm text-muted-foreground">Load sample data to test the form</span>
            </div>
            <Select 
              value={devModeState.selectedPreset} 
              onValueChange={(value) => selectPreset(value, 'leadInquiry')}
            >
              <SelectTrigger className="w-full" data-testid="select-dev-preset">
                <SelectValue placeholder="Select a preset..." />
              </SelectTrigger>
              <SelectContent>
                {sampleDataPresets.leadInquiry.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    {preset.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Step {currentStep} of {steps.length}</span>
            <span className="font-medium text-foreground">{steps[currentStep - 1].name}</span>
          </div>
          <Progress value={progress} className="h-2" />
          
          <div className="flex justify-between">
            {steps.map((step, index) => {
              const StepIcon = step.icon;
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;
              
              return (
                <div
                  key={step.id}
                  className={`flex flex-col items-center gap-1 ${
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
                  <span className="text-xs hidden sm:block">{step.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                      <FormLabel>Organization Name {!devModeState.enabled && '*'}</FormLabel>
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
                  name="organizationType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Organization Type {!devModeState.enabled && '*'}</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-organization-type">
                            <SelectValue placeholder="Select type..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {organizationTypes.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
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
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Street Address</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="123 Main Street" 
                          {...field}
                          data-testid="input-address" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City {!devModeState.enabled && '*'}</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="City" 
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
                        <FormLabel>State {!devModeState.enabled && '*'}</FormLabel>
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
                      <FormItem className="col-span-2 md:col-span-1">
                        <FormLabel>Zip Code {!devModeState.enabled && '*'}</FormLabel>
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
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-4" data-testid="step-contact">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <User className="w-4 h-4" />
                  <span>Your contact information</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name {!devModeState.enabled && '*'}</FormLabel>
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
                        <FormLabel>Last Name {!devModeState.enabled && '*'}</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="Smith" 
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
                      <FormLabel>Email Address {!devModeState.enabled && '*'}</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="john@example.com" 
                            className="pl-10"
                            {...field}
                            data-testid="input-email" 
                          />
                        </div>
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
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="(555) 123-4567" 
                            className="pl-10"
                            {...field}
                            data-testid="input-phone" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your Role</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-role">
                            <SelectValue placeholder="Select your role..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {contactRoles.map((role) => (
                            <SelectItem key={role} value={role}>
                              {role}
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

            {currentStep === 3 && (
              <div className="space-y-4" data-testid="step-goals">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <Target className="w-4 h-4" />
                  <span>Tell us about your fundraising goals</span>
                </div>

                <FormField
                  control={form.control}
                  name="fundraiserGoal"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fundraising Goal</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                          <Input 
                            placeholder="5,000" 
                            className="pl-7"
                            {...field}
                            data-testid="input-goal" 
                          />
                        </div>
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
                      <FormLabel>Estimated Number of Participants</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            placeholder="50" 
                            className="pl-10"
                            {...field}
                            data-testid="input-participants" 
                          />
                        </div>
                      </FormControl>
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
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input 
                            type="date" 
                            className="pl-10"
                            {...field}
                            data-testid="input-start-date" 
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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
                          {leadSources.map((source) => (
                            <SelectItem key={source} value={source}>
                              {source}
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
                      <FormLabel>Additional Notes or Questions</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Tell us anything else we should know..."
                          className="min-h-24"
                          {...field}
                          data-testid="input-notes" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 4 && (
              <div className="space-y-6" data-testid="step-review">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Review your information</span>
                </div>

                <div className="grid gap-4">
                  <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-primary" />
                      <h4 className="font-medium text-sm">Organization</h4>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Name:</span>
                        <p className="font-medium">{form.watch("organizationName") || "-"}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Type:</span>
                        <p className="font-medium">{form.watch("organizationType") || "-"}</p>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Location:</span>
                        <p className="font-medium">
                          {form.watch("city")}, {form.watch("state")} {form.watch("zipCode")}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-primary" />
                      <h4 className="font-medium text-sm">Contact</h4>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Name:</span>
                        <p className="font-medium">
                          {form.watch("firstName")} {form.watch("lastName")}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Email:</span>
                        <p className="font-medium">{form.watch("email") || "-"}</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-primary" />
                      <h4 className="font-medium text-sm">Fundraiser Goals</h4>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Goal:</span>
                        <p className="font-medium">
                          {form.watch("fundraiserGoal") ? `$${form.watch("fundraiserGoal")}` : "Not specified"}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Participants:</span>
                        <p className="font-medium">{form.watch("participantCount") || "Not specified"}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-between pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={prevStep}
                disabled={currentStep === 1}
                data-testid="button-prev-step"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>

              {currentStep < 4 ? (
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
                  {submitMutation.isPending ? (
                    "Submitting..."
                  ) : (
                    <>
                      Submit Inquiry
                      <Sparkles className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
