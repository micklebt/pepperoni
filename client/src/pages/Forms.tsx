import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LeadInquiryForm } from "@/components/forms/LeadInquiryForm";
import { OrderCollectionForm } from "@/components/forms/OrderCollectionForm";
import { FeedbackForm } from "@/components/forms/FeedbackForm";
import { DeliveryTrackingForm } from "@/components/forms/DeliveryTrackingForm";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { 
  UserPlus, 
  ShoppingCart, 
  Truck, 
  MessageSquare,
  ArrowLeft,
  Sparkles
} from "lucide-react";

export default function Forms() {
  const [activeTab, setActiveTab] = useState("inquiry");

  const formTabs = [
    { id: "inquiry", label: "Lead Inquiry", icon: UserPlus, description: "New customer signup" },
    { id: "order", label: "Order Collection", icon: ShoppingCart, description: "Aggregate orders" },
    { id: "delivery", label: "Delivery", icon: Truck, description: "Schedule deliveries" },
    { id: "feedback", label: "Feedback", icon: MessageSquare, description: "Customer feedback" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            <div className="flex items-center gap-3">
              <Link href="/">
                <a className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors" data-testid="link-back">
                  <ArrowLeft className="w-4 h-4" />
                  <span className="text-sm hidden sm:inline">Back to Workflow</span>
                </a>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-lg">PR</span>
              </div>
              <div className="hidden sm:block">
                <h1 className="font-semibold text-foreground text-lg leading-tight">
                  Pepperoni Rollers
                </h1>
                <p className="text-xs text-muted-foreground">
                  Form Collection Demo
                </p>
              </div>
            </div>
            <Badge variant="outline" className="flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Demo
            </Badge>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <div className="text-center space-y-3">
            <h2 className="text-2xl font-bold text-foreground">
              Fundraiser Forms
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Responsive web forms for collecting information, managing orders, and gathering feedback throughout the fundraising process.
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 h-auto" data-testid="form-tabs">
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
                <LeadInquiryForm />
              </TabsContent>

              <TabsContent value="order" className="mt-0">
                <OrderCollectionForm />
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
                <h4 className="font-medium text-sm">Lead Inquiry</h4>
                <p className="text-xs text-muted-foreground">
                  Multi-step wizard for new fundraiser inquiries with progress tracking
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

      <footer className="border-t border-border mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-sm text-muted-foreground">
            Responsive Forms Demo for Pepperoni Rollers Fundraising Management
          </p>
        </div>
      </footer>
    </div>
  );
}
