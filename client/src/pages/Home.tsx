import { useState } from "react";
import { Link } from "wouter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StandardFlowchart } from "@/components/StandardFlowchart";
import { SwimLaneDiagram } from "@/components/SwimLaneDiagram";
import { WorkflowSummary } from "@/components/WorkflowSummary";
import { TechStackRecommendation } from "@/components/TechStackRecommendation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { 
  GitBranch, 
  Layers, 
  LayoutList, 
  Wrench,
  FileText,
  ArrowRight,
  BarChart3,
  DollarSign,
  Users,
  Trophy,
  Quote,
  Sparkles,
  Phone,
  Mail,
  Globe,
  Star
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function Home() {
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-orange-600 rounded-xl flex items-center justify-center shadow-md">
                <span className="text-primary-foreground font-bold text-xl">PR</span>
              </div>
              <div>
                <h1 className="font-bold text-foreground text-lg sm:text-xl leading-tight">
                  Pepperoni Rollers
                </h1>
                <p className="text-xs text-primary font-medium hidden sm:block">
                  Let's Fundraise Together
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="hidden sm:flex">
                Draft v1.0
              </Badge>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-1.5 rounded-full text-sm font-medium">
              New Philadelphia, Ohio
            </div>
            <h2 className="text-3xl font-bold text-foreground">
              Fundraising Order-to-Delivery Workflow
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
              Helping groups achieve their financial goals with delicious, simple, and risk-free fundraising.
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 h-auto" data-testid="workflow-tabs">
              <TabsTrigger 
                value="overview" 
                className="flex items-center gap-2 py-3"
                data-testid="tab-overview"
              >
                <LayoutList className="w-4 h-4" />
                <span className="hidden sm:inline">Overview</span>
              </TabsTrigger>
              <TabsTrigger 
                value="flowchart" 
                className="flex items-center gap-2 py-3"
                data-testid="tab-flowchart"
              >
                <GitBranch className="w-4 h-4" />
                <span className="hidden sm:inline">Flowchart</span>
              </TabsTrigger>
              <TabsTrigger 
                value="swimlane" 
                className="flex items-center gap-2 py-3"
                data-testid="tab-swimlane"
              >
                <Layers className="w-4 h-4" />
                <span className="hidden sm:inline">Swim Lanes</span>
              </TabsTrigger>
              <TabsTrigger 
                value="techstack" 
                className="flex items-center gap-2 py-3"
                data-testid="tab-techstack"
              >
                <Wrench className="w-4 h-4" />
                <span className="hidden sm:inline">Tech Stack</span>
              </TabsTrigger>
            </TabsList>

            <div className="mt-6">
              <TabsContent value="overview" className="mt-0">
                <WorkflowSummary />
              </TabsContent>

              <TabsContent value="flowchart" className="mt-0">
                <StandardFlowchart />
              </TabsContent>

              <TabsContent value="swimlane" className="mt-0">
                <SwimLaneDiagram />
              </TabsContent>

              <TabsContent value="techstack" className="mt-0">
                <TechStackRecommendation />
              </TabsContent>
            </div>
          </Tabs>

          {/* Product Highlights */}
          <div className="bg-gradient-to-r from-primary/5 via-orange-500/5 to-primary/5 rounded-xl p-6 border border-primary/10">
            <div className="text-center mb-6">
              <h3 className="text-xl font-bold text-foreground flex items-center justify-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                Our Pepperoni Rollers
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                You haven't had a pepperoni roll until you've had PEPPERONI ROLLERS!
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <Card className="text-center">
                <CardContent className="pt-6">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                    <DollarSign className="w-6 h-6 text-primary" />
                  </div>
                  <p className="text-2xl font-bold text-primary">50%</p>
                  <p className="text-sm text-muted-foreground">Profit Margin</p>
                  <p className="text-xs text-muted-foreground mt-1">$1.25 profit per roller</p>
                </CardContent>
              </Card>
              <Card className="text-center">
                <CardContent className="pt-6">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Trophy className="w-6 h-6 text-primary" />
                  </div>
                  <p className="text-2xl font-bold text-primary">1,800+</p>
                  <p className="text-sm text-muted-foreground">Rolls Sold</p>
                  <p className="text-xs text-muted-foreground mt-1">By just 11 team members</p>
                </CardContent>
              </Card>
              <Card className="text-center">
                <CardContent className="pt-6">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Users className="w-6 h-6 text-primary" />
                  </div>
                  <p className="text-2xl font-bold text-primary">$1,600+</p>
                  <p className="text-sm text-muted-foreground">Raised</p>
                  <p className="text-xs text-muted-foreground mt-1">With just 16 kids selling</p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Testimonials */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-center flex items-center justify-center gap-2">
              <Quote className="w-5 h-5 text-primary" />
              What Our Partners Say
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              <Card className="bg-muted/30">
                <CardContent className="pt-6">
                  <p className="text-sm italic text-muted-foreground mb-3">
                    "We were looking for something different for a fundraiser for our girls travel softball team. Pepperoni Rollers were a perfect fit. This is such an easy fundraiser - we have 11 girls sell 1800 rolls in a very short time."
                  </p>
                  <p className="text-sm font-medium text-foreground">— Joe C., Travel Softball Team</p>
                </CardContent>
              </Card>
              <Card className="bg-muted/30">
                <CardContent className="pt-6">
                  <p className="text-sm italic text-muted-foreground mb-3">
                    "My daughter's dance studio just completed this fundraiser. They made over $1,600 with just 16 kids selling. Everyone we sold to is ready to reorder. It is so easy and they are delicious pepperoni rolls."
                  </p>
                  <p className="text-sm font-medium text-foreground">— Susan R., Dance Studio Parent</p>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-6 text-center space-y-4" data-testid="pipeline-cta">
              <div className="flex items-center justify-center gap-2">
                <BarChart3 className="w-6 h-6 text-primary" />
                <h3 className="font-semibold text-lg">Pipeline Dashboard</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                View all fundraisers across different stages - from new leads to completed campaigns with demo data.
              </p>
              <Link href="/pipeline" asChild>
                <Button className="gap-2" data-testid="button-view-pipeline">
                  View Pipeline
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>

            <div className="bg-muted/30 border border-border rounded-lg p-6 text-center space-y-4" data-testid="forms-cta">
              <div className="flex items-center justify-center gap-2">
                <FileText className="w-6 h-6 text-primary" />
                <h3 className="font-semibold text-lg">Demo Forms</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                Preview responsive web forms for Lead Inquiry, Order Collection, Delivery Scheduling, and Feedback.
              </p>
              <Link href="/forms" asChild>
                <Button variant="outline" className="gap-2" data-testid="button-view-forms">
                  View Forms
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="bg-muted/30 rounded-lg p-6 text-center space-y-4" data-testid="next-steps">
            <h3 className="font-semibold text-lg">Next Steps</h3>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              Once you've reviewed and approved this workflow design, we can proceed with 
              implementation using Make.com, Airtable, and JotForm (or a custom order form).
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Badge variant="secondary">Review workflow steps</Badge>
              <Badge variant="secondary">Confirm entity responsibilities</Badge>
              <Badge variant="secondary">Finalize automation triggers</Badge>
              <Badge variant="secondary">Begin implementation</Badge>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-border mt-12 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid sm:grid-cols-3 gap-6">
            {/* Brand */}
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
                  <span className="text-xs text-muted-foreground">100% recommend (71 reviews)</span>
                </div>
              </div>
            </div>
            
            {/* Contact */}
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
              <div className="flex items-center gap-2 text-muted-foreground">
                <Globe className="w-3 h-3" />
                <a href="https://pepperonirollers.com" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">pepperonirollers.com</a>
              </div>
            </div>
            
            {/* Tagline */}
            <div className="text-center sm:text-right">
              <p className="text-sm text-primary font-medium">Let's Fundraise Together</p>
              <p className="text-xs text-muted-foreground mt-1">
                A simple fundraising program with a handmade product your customers actually want to buy!
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
