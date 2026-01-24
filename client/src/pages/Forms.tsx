import { useState, useMemo, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CustomerIntakeForm } from "@/components/CustomerIntakeForm";
import { OrderCollectionForm } from "@/components/forms/OrderCollectionForm";
import { FeedbackForm } from "@/components/forms/FeedbackForm";
import { DeliveryTrackingForm } from "@/components/forms/DeliveryTrackingForm";
import { NavHeader } from "@/components/NavHeader";
import { DevModeProvider } from "@/contexts/DevModeContext";
import { DevModeToggle } from "@/components/DevModeToggle";
import { useAuth } from "@/contexts/AuthContext";
import { hasFormTabAccess } from "@/lib/permissions";
import { 
  UserPlus, 
  ShoppingCart, 
  Truck, 
  MessageSquare,
  Phone,
  Mail,
  Globe,
  Star,
  ArrowLeft,
  ExternalLink,
  Copy,
  Check
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

const allFormTabs = [
  { id: "inquiry", label: "Customer Intake", icon: UserPlus, description: "New fundraiser intake" },
  { id: "order", label: "Order Collection", icon: ShoppingCart, description: "Aggregate orders" },
  { id: "delivery", label: "Delivery", icon: Truck, description: "Schedule deliveries" },
  { id: "feedback", label: "Feedback", icon: MessageSquare, description: "Customer feedback" },
];

const customerForms = [
  { 
    id: "intake", 
    label: "Customer Intake Form", 
    icon: UserPlus, 
    description: "Public form for new fundraiser inquiries",
    path: "/intake"
  },
  { 
    id: "order-collection", 
    label: "Order Collection Form", 
    icon: ShoppingCart, 
    description: "Public form for sponsors to collect orders (requires campaign ID)",
    path: "/order-collection/{campaignId}",
    requiresCampaign: true
  },
];

export default function Forms() {
  const { role } = useAuth();
  const searchString = useSearch();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const formTabs = useMemo(() => {
    return allFormTabs.filter((tab) => hasFormTabAccess(role, tab.id));
  }, [role]);

  const [activeTab, setActiveTab] = useState(() => formTabs[0]?.id || "inquiry");
  const [campaignIdParam, setCampaignIdParam] = useState<string | null>(null);
  const [orderIdParam, setOrderIdParam] = useState<string | null>(null);
  
  const copyToClipboard = async (formId: string, path: string) => {
    const baseUrl = window.location.origin;
    const fullUrl = `${baseUrl}${path}`;
    
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(formId);
      toast({
        title: "Link copied",
        description: "The form URL has been copied to your clipboard.",
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      toast({
        title: "Failed to copy",
        description: "Please copy the URL manually.",
        variant: "destructive",
      });
    }
  };
  
  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const tabParam = params.get("tab");
    const campaignId = params.get("campaignId");
    const orderId = params.get("orderId");
    
    if (tabParam && formTabs.find(tab => tab.id === tabParam)) {
      setActiveTab(tabParam);
    }
    
    if (campaignId) {
      setCampaignIdParam(campaignId);
    }
    
    if (orderId) {
      setOrderIdParam(orderId);
    }
    
    if (tabParam || campaignId || orderId) {
      setLocation("/forms", { replace: true });
    }
  }, [searchString, formTabs, setLocation]);
  
  useEffect(() => {
    if (formTabs.length > 0 && !formTabs.find(tab => tab.id === activeTab)) {
      setActiveTab(formTabs[0].id);
    }
  }, [formTabs, activeTab]);

  return (
    <DevModeProvider>
      <div className="min-h-screen bg-background">
      <NavHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <div className="flex items-center gap-4 mb-2">
            <Link href="/">
              <Button variant="ghost" size="sm" className="gap-2" data-testid="button-back">
                <ArrowLeft className="w-4 h-4" />
                Back to Pipeline
              </Button>
            </Link>
          </div>
          <div className="text-center space-y-3">
            <h2 className="text-2xl font-bold text-foreground">
              Fundraiser Forms
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Responsive web forms for collecting information, managing orders, and gathering feedback throughout the fundraising process.
            </p>
          </div>

          <DevModeToggle />

          {/* Customer-Facing Forms Section */}
          <Card data-testid="card-customer-forms">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Globe className="w-5 h-5 text-primary" />
                Customer-Facing Forms
              </CardTitle>
              <CardDescription>
                Public forms that can be shared with customers and sponsors
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 gap-4">
                {customerForms.map((form) => {
                  const FormIcon = form.icon;
                  const isCopied = copiedId === form.id;
                  
                  return (
                    <div 
                      key={form.id}
                      className="flex items-center justify-between p-3 rounded-lg border bg-muted/30"
                      data-testid={`customer-form-${form.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <FormIcon className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{form.label}</p>
                          <p className="text-xs text-muted-foreground">{form.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => copyToClipboard(form.id, form.path)}
                          title="Copy link"
                          data-testid={`button-copy-${form.id}`}
                        >
                          {isCopied ? (
                            <Check className="w-4 h-4 text-green-500" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </Button>
                        <Link href={form.path}>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Open form"
                            data-testid={`button-open-${form.id}`}
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList 
              className={`grid w-full h-auto ${formTabs.length === 1 ? 'grid-cols-1' : formTabs.length === 2 ? 'grid-cols-2' : formTabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2 md:grid-cols-4'}`} 
              data-testid="form-tabs"
            >
              {formTabs.map((tab) => {
                const TabIcon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="flex flex-col items-center gap-1 py-3"
                    data-testid={`tab-${tab.id}`}
                  >
                    <TabIcon className="w-5 h-5" />
                    <span className="text-xs sm:text-sm">{tab.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>

            <div className="mt-8">
              <TabsContent value="inquiry" className="mt-0">
                <CustomerIntakeForm mode="staff" />
              </TabsContent>

              <TabsContent value="order" className="mt-0">
                <OrderCollectionForm campaignId={campaignIdParam} initialOrderId={orderIdParam} />
              </TabsContent>

              <TabsContent value="delivery" className="mt-0">
                <DeliveryTrackingForm />
              </TabsContent>

              <TabsContent value="feedback" className="mt-0">
                <FeedbackForm />
              </TabsContent>
            </div>
          </Tabs>

          <div className="bg-muted/30 rounded-lg p-6 space-y-4" data-testid="form-info">
            <h3 className="font-semibold text-lg text-center">Form Features</h3>
            <div className="grid md:grid-cols-4 gap-4">
              <div className="bg-card border border-card-border rounded-lg p-4 text-center space-y-2">
                <UserPlus className="w-6 h-6 mx-auto text-primary" />
                <h4 className="font-medium text-sm">Customer Intake</h4>
                <p className="text-xs text-muted-foreground">
                  Multi-step wizard for new fundraiser inquiries with database binding
                </p>
              </div>
              <div className="bg-card border border-card-border rounded-lg p-4 text-center space-y-2">
                <ShoppingCart className="w-6 h-6 mx-auto text-primary" />
                <h4 className="font-medium text-sm">Order Collection</h4>
                <p className="text-xs text-muted-foreground">
                  Product selection with real-time totals and quantity management
                </p>
              </div>
              <div className="bg-card border border-card-border rounded-lg p-4 text-center space-y-2">
                <Truck className="w-6 h-6 mx-auto text-primary" />
                <h4 className="font-medium text-sm">Delivery Scheduling</h4>
                <p className="text-xs text-muted-foreground">
                  Status tracking with driver assignment and location details
                </p>
              </div>
              <div className="bg-card border border-card-border rounded-lg p-4 text-center space-y-2">
                <MessageSquare className="w-6 h-6 mx-auto text-primary" />
                <h4 className="font-medium text-sm">Customer Feedback</h4>
                <p className="text-xs text-muted-foreground">
                  Star ratings and comments for continuous improvement
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-border mt-12 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid sm:grid-cols-3 gap-6">
            <div className="flex items-center gap-3 sm:col-span-1">
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-orange-600 rounded-lg flex items-center justify-center shadow-md">
                <span className="text-primary-foreground font-bold text-lg">PR</span>
              </div>
              <div>
                <p className="font-bold text-foreground">Pepperoni Rollers</p>
                <div className="flex items-center gap-1 mt-1">
                  <div className="flex">
                    {[1,2,3,4,5].map((i) => (
                      <Star key={i} className="w-3 h-3 fill-primary text-primary" />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">100% recommend</span>
                </div>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <p className="text-xs text-muted-foreground">220 1st Dr NE, New Philadelphia, OH 44663</p>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="w-3 h-3" />
                <a href="tel:3304406616" className="hover:text-primary transition-colors">(330) 440-6616</a>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="w-3 h-3" />
                <a href="mailto:parker@pepperonirollers.com" className="hover:text-primary transition-colors">parker@pepperonirollers.com</a>
              </div>
            </div>
            <div className="text-center sm:text-right">
              <p className="text-sm text-primary font-medium">Let's Fundraise Together</p>
              <p className="text-xs text-muted-foreground mt-1">A simple fundraising program with a handmade product!</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  </DevModeProvider>
  );
}
