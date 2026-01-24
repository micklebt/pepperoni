import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useDevMode } from "@/contexts/DevModeContext";
import { apiRequest } from "@/lib/queryClient";
import { 
  Star, 
  MessageSquare,
  ThumbsUp,
  Heart,
  Sparkles
} from "lucide-react";

const productionSchema = z.object({
  overallRating: z.number().min(1, "Please select an overall rating").max(5),
  productQuality: z.number().min(1).max(5),
  deliveryExperience: z.number().min(1).max(5),
  wouldRecommend: z.boolean(),
  comments: z.string().optional(),
  issues: z.string().optional(),
});

const devSchema = z.object({
  overallRating: z.number().min(0).max(5).optional(),
  productQuality: z.number().min(0).max(5).optional(),
  deliveryExperience: z.number().min(0).max(5).optional(),
  wouldRecommend: z.boolean().optional(),
  comments: z.string().optional(),
  issues: z.string().optional(),
});

type ProductionFormData = z.infer<typeof productionSchema>;
type DevFormData = z.infer<typeof devSchema>;
type FormData = ProductionFormData | DevFormData;

function StarRating({ 
  value, 
  onChange, 
  label 
}: { 
  value: number; 
  onChange: (value: number) => void;
  label: string;
}) {
  const [hovered, setHovered] = useState(0);

  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium">{label}</Label>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className="p-1 transition-transform hover:scale-110"
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => onChange(star)}
            data-testid={`star-${label.toLowerCase().replace(/\s+/g, '-')}-${star}`}
          >
            <Star
              className={`w-8 h-8 transition-colors ${
                star <= (hovered || value)
                  ? "fill-primary text-primary"
                  : "fill-muted text-muted-foreground"
              }`}
            />
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {value === 0 && "Click to rate"}
        {value === 1 && "Poor"}
        {value === 2 && "Fair"}
        {value === 3 && "Good"}
        {value === 4 && "Very Good"}
        {value === 5 && "Excellent"}
      </p>
    </div>
  );
}

export function FeedbackForm() {
  const [isSubmitted, setIsSubmitted] = useState(false);
  const { toast } = useToast();
  const { devModeState, getSampleData } = useDevMode();

  const schema = devModeState.enabled ? devSchema : productionSchema;

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      overallRating: 0,
      productQuality: 0,
      deliveryExperience: 0,
      wouldRecommend: false,
      comments: "",
      issues: "",
    },
  });

  useEffect(() => {
    if (devModeState.enabled && devModeState.selectedPreset) {
      const sampleData = getSampleData('feedback');
      if (sampleData) {
        form.reset(sampleData);
      }
    }
  }, [devModeState.selectedPreset, devModeState.enabled, form, getSampleData]);

  const submitMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("POST", "/api/feedback", data);
      return response;
    },
    onSuccess: () => {
      setIsSubmitted(true);
      toast({
        title: "Thank you!",
        description: "Your feedback helps us improve.",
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
      <Card className="max-w-xl mx-auto" data-testid="feedback-success">
        <CardContent className="pt-12 pb-12 text-center space-y-6">
          <div className="w-20 h-20 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
            <Heart className="w-10 h-10 text-primary" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">Thank You!</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              Your feedback is incredibly valuable to us. We appreciate you taking the time to share your experience!
            </p>
          </div>
          <div className="flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-6 h-6 ${
                  star <= (form.getValues("overallRating") || 0)
                    ? "fill-primary text-primary"
                    : "fill-muted text-muted"
                }`}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-xl mx-auto" data-testid="feedback-form">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center">
            <MessageSquare className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <CardTitle className="text-xl">Share Your Experience</CardTitle>
            <CardDescription>
              Help us improve our fundraising service
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="overallRating"
              render={({ field }) => (
                <FormItem>
                  <StarRating
                    value={field.value || 0}
                    onChange={field.onChange}
                    label={devModeState.enabled ? "Overall Experience" : "Overall Experience *"}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="productQuality"
                render={({ field }) => (
                  <FormItem>
                    <StarRating
                      value={field.value || 0}
                      onChange={field.onChange}
                      label="Product Quality"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="deliveryExperience"
                render={({ field }) => (
                  <FormItem>
                    <StarRating
                      value={field.value || 0}
                      onChange={field.onChange}
                      label="Delivery Experience"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="wouldRecommend"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-lg border border-border p-4 hover-elevate">
                  <FormControl>
                    <Checkbox
                      checked={field.value || false}
                      onCheckedChange={field.onChange}
                      data-testid="checkbox-recommend"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="flex items-center gap-2">
                      <ThumbsUp className="w-4 h-4 text-primary" />
                      I would recommend Pepperoni Rollers to other organizations
                    </FormLabel>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="comments"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>What did you love about your experience?</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="The pepperoni rolls were delicious and our fundraiser was a huge success..."
                      className="min-h-24"
                      {...field}
                      data-testid="input-comments"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="issues"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Any issues or suggestions for improvement?</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Optional - let us know if there's anything we could do better..."
                      className="min-h-20"
                      {...field}
                      data-testid="input-issues"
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
              data-testid="button-submit-feedback"
            >
              {submitMutation.isPending ? (
                "Submitting..."
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Submit Feedback
                </>
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
