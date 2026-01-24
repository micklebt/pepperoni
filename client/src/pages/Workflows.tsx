import { useState } from "react";
import { NavHeader } from "@/components/NavHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  ArrowRight,
  ArrowDown,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Users,
  Building2,
  ClipboardList,
  Package,
  Truck,
  FileText,
  MessageSquare,
  Calendar,
  DollarSign,
  AlertTriangle,
  Workflow,
  GitBranch
} from "lucide-react";
import { Link } from "wouter";

interface SwimLaneStep {
  id: string;
  label: string;
  description: string;
  actor: "customer" | "staff" | "system" | "driver";
  form?: string;
  status?: "active" | "optional" | "automated";
}

interface SwimLane {
  id: string;
  name: string;
  description: string;
  steps: SwimLaneStep[];
  outcome: string;
}

const actorColors: Record<string, string> = {
  customer: "bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700",
  staff: "bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700",
  system: "bg-purple-100 dark:bg-purple-900/30 border-purple-300 dark:border-purple-700",
  driver: "bg-orange-100 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700",
};

const actorLabels: Record<string, string> = {
  customer: "Customer/Sponsor",
  staff: "Office Staff",
  system: "Automated System",
  driver: "Delivery Driver",
};

const actorIcons: Record<string, any> = {
  customer: Users,
  staff: Building2,
  system: Workflow,
  driver: Truck,
};

const swimLanes: SwimLane[] = [
  {
    id: "public-intake",
    name: "Public Customer Intake",
    description: "New customers discover Pepperoni Rollers and submit an inquiry through the public website.",
    outcome: "Lead created in approval queue",
    steps: [
      {
        id: "1",
        label: "Visit Public Intake Form",
        description: "Customer finds the fundraising inquiry page (/intake)",
        actor: "customer",
        form: "CustomerIntakeForm",
      },
      {
        id: "2",
        label: "Complete Multi-Step Form",
        description: "Organization info, contacts, campaign details, delivery preferences",
        actor: "customer",
        form: "CustomerIntakeForm",
      },
      {
        id: "3",
        label: "Submit Inquiry",
        description: "Form validated and submitted with spam protection",
        actor: "customer",
      },
      {
        id: "4",
        label: "Submission Queued",
        description: "Appears in Intake Approval Queue for staff review",
        actor: "system",
        status: "automated",
      },
      {
        id: "5",
        label: "Review & Approve",
        description: "Staff reviews submission and approves or rejects",
        actor: "staff",
        form: "IntakeApprovalQueue",
      },
      {
        id: "6",
        label: "Create Records",
        description: "System creates Organization, Contact, and optionally Campaign",
        actor: "system",
        status: "automated",
      },
    ],
  },
  {
    id: "staff-lead",
    name: "Staff-Initiated Lead",
    description: "Office staff creates a new lead directly from a phone call, email, or referral.",
    outcome: "Lead created in Pipeline",
    steps: [
      {
        id: "1",
        label: "Receive Inquiry",
        description: "Phone call, email, or walk-in inquiry received",
        actor: "staff",
      },
      {
        id: "2",
        label: "Open Lead Inquiry Form",
        description: "Navigate to Forms page, Inquiry tab",
        actor: "staff",
        form: "LeadInquiryForm",
      },
      {
        id: "3",
        label: "Enter Organization & Contact",
        description: "Capture basic info, can skip optional fields",
        actor: "staff",
        form: "LeadInquiryForm",
      },
      {
        id: "4",
        label: "Set Fundraiser Goals",
        description: "Expected dates, participant count, goals",
        actor: "staff",
        form: "LeadInquiryForm",
      },
      {
        id: "5",
        label: "Submit Lead",
        description: "Lead appears in Pipeline Dashboard",
        actor: "staff",
      },
      {
        id: "6",
        label: "Convert to Campaign",
        description: "Advance lead status to create active campaign",
        actor: "staff",
      },
    ],
  },
  {
    id: "group-orders",
    name: "Group Order Collection",
    description: "Sponsor coordinator collects orders from their organization members using the public form.",
    outcome: "Aggregated order totals for campaign",
    steps: [
      {
        id: "1",
        label: "Receive Collection Link",
        description: "Staff sends unique campaign link to coordinator",
        actor: "staff",
      },
      {
        id: "2",
        label: "Access Collection Form",
        description: "Coordinator opens /order-collection/:campaignId",
        actor: "customer",
        form: "OrderCollectionForm (Public)",
      },
      {
        id: "3",
        label: "Add Order Groups",
        description: "Create groups like 'Grade 1 Room 1A', 'Grade 2 Room 2B'",
        actor: "customer",
        form: "OrderCollectionForm (Public)",
      },
      {
        id: "4",
        label: "Enter Quantities",
        description: "Fill in product quantities for each group",
        actor: "customer",
        form: "OrderCollectionForm (Public)",
      },
      {
        id: "5",
        label: "Save Orders",
        description: "Auto-saves or manual save to database",
        actor: "customer",
      },
      {
        id: "6",
        label: "View Aggregates",
        description: "Staff sees totals in Pipeline Orders tab",
        actor: "staff",
      },
    ],
  },
  {
    id: "staff-order",
    name: "Staff Order Entry",
    description: "Office staff creates a detailed order with taxes, fees, and line items.",
    outcome: "Order ready for production",
    steps: [
      {
        id: "1",
        label: "Select Campaign",
        description: "Choose campaign from dropdown or Pipeline",
        actor: "staff",
        form: "OrderCollectionForm (Staff)",
      },
      {
        id: "2",
        label: "Add Line Items",
        description: "Select products and quantities",
        actor: "staff",
        form: "OrderCollectionForm (Staff)",
      },
      {
        id: "3",
        label: "Configure Taxes",
        description: "Set delivery state and tax options",
        actor: "staff",
        form: "OrderCollectionForm (Staff)",
      },
      {
        id: "4",
        label: "Add Delivery Fees",
        description: "Trip fee and/or mileage fee",
        actor: "staff",
        form: "OrderCollectionForm (Staff)",
        status: "optional",
      },
      {
        id: "5",
        label: "Submit Order",
        description: "Order created and linked to campaign",
        actor: "staff",
      },
      {
        id: "6",
        label: "Order in Pipeline",
        description: "Visible in Orders tab with status tracking",
        actor: "system",
        status: "automated",
      },
    ],
  },
  {
    id: "delivery-scheduling",
    name: "Delivery Scheduling",
    description: "Schedule and track the delivery or pickup for a completed order.",
    outcome: "Delivery scheduled on calendar",
    steps: [
      {
        id: "1",
        label: "Order Complete",
        description: "Order marked as ready for delivery",
        actor: "staff",
      },
      {
        id: "2",
        label: "Open Delivery Form",
        description: "Navigate to Forms > Delivery tab",
        actor: "staff",
        form: "DeliveryTrackingForm",
      },
      {
        id: "3",
        label: "Select Order",
        description: "Choose order from available list",
        actor: "staff",
        form: "DeliveryTrackingForm",
      },
      {
        id: "4",
        label: "Set Date & Time",
        description: "Pick delivery date and time window",
        actor: "staff",
        form: "DeliveryTrackingForm",
      },
      {
        id: "5",
        label: "Enter Address",
        description: "Confirm delivery address details",
        actor: "staff",
        form: "DeliveryTrackingForm",
      },
      {
        id: "6",
        label: "Assign Driver",
        description: "Optionally assign driver name/phone",
        actor: "staff",
        form: "DeliveryTrackingForm",
        status: "optional",
      },
      {
        id: "7",
        label: "Schedule Created",
        description: "Appears on Calendar and Kanban views",
        actor: "system",
        status: "automated",
      },
      {
        id: "8",
        label: "Complete Delivery",
        description: "Driver marks as delivered, captures signature",
        actor: "driver",
      },
    ],
  },
];

const duplicateForms = [
  {
    form1: "CustomerIntakeForm",
    location1: "/intake (public)",
    form2: "LeadInquiryForm",
    location2: "/forms (staff)",
    overlap: "Both collect organization, contact, and campaign information",
    recommendation: "Consolidate into single unified form with public/staff modes",
    priority: "High",
  },
  {
    form1: "OrderCollectionForm (Public)",
    location1: "/order-collection/:id",
    form2: "OrderCollectionForm (Staff)",
    location2: "/forms (staff)",
    overlap: "Both create order data for campaigns",
    recommendation: "Keep separate - serve different use cases (group vs individual)",
    priority: "Low",
  },
];

function SwimLaneStep({ step, isLast }: { step: SwimLaneStep; isLast: boolean }) {
  const ActorIcon = actorIcons[step.actor];
  
  return (
    <div className="flex items-start gap-3">
      <div className={`flex-shrink-0 w-10 h-10 rounded-lg border-2 flex items-center justify-center ${actorColors[step.actor]}`}>
        <ActorIcon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-sm">{step.label}</span>
          {step.form && (
            <Badge variant="outline" className="text-xs">
              <FileText className="w-3 h-3 mr-1" />
              {step.form}
            </Badge>
          )}
          {step.status === "automated" && (
            <Badge variant="secondary" className="text-xs bg-purple-100 dark:bg-purple-900/30">
              Auto
            </Badge>
          )}
          {step.status === "optional" && (
            <Badge variant="secondary" className="text-xs bg-gray-100 dark:bg-gray-800">
              Optional
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
      </div>
      {!isLast && (
        <ArrowDown className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-3" />
      )}
    </div>
  );
}

function SwimLaneDiagram({ lane }: { lane: SwimLane }) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <GitBranch className="w-4 h-4" />
              {lane.name}
            </CardTitle>
            <CardDescription className="text-xs mt-1">{lane.description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {lane.steps.map((step, index) => (
          <SwimLaneStep 
            key={step.id} 
            step={step} 
            isLast={index === lane.steps.length - 1} 
          />
        ))}
        <Separator className="my-3" />
        <div className="flex items-center gap-2 text-sm">
          <CheckCircle2 className="w-4 h-4 text-green-600" />
          <span className="font-medium">Outcome:</span>
          <span className="text-muted-foreground">{lane.outcome}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Workflows() {
  const [activeTab, setActiveTab] = useState("diagrams");

  return (
    <div className="min-h-screen bg-background" data-testid="workflows-page">
      <NavHeader />
      
      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <div className="flex items-center gap-4 mb-2">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2" data-testid="button-back">
              <ArrowLeft className="w-4 h-4" />
              Back to Pipeline
            </Button>
          </Link>
        </div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Workflow className="w-6 h-6" />
            Workflow Documentation
          </h1>
          <p className="text-muted-foreground mt-1">
            Visual swim lane diagrams showing all paths from lead intake to order delivery
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="diagrams" data-testid="tab-diagrams">
              <GitBranch className="w-4 h-4 mr-2" />
              Swim Lane Diagrams
            </TabsTrigger>
            <TabsTrigger value="forms" data-testid="tab-forms">
              <FileText className="w-4 h-4 mr-2" />
              Form Analysis
            </TabsTrigger>
            <TabsTrigger value="legend" data-testid="tab-legend">
              <Circle className="w-4 h-4 mr-2" />
              Legend
            </TabsTrigger>
          </TabsList>

          <TabsContent value="diagrams" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {swimLanes.map((lane) => (
                <SwimLaneDiagram key={lane.id} lane={lane} />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="forms" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                  Form Duplication Analysis
                </CardTitle>
                <CardDescription>
                  Identified overlapping forms that could be consolidated
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {duplicateForms.map((dup, index) => (
                    <div key={index} className="p-4 rounded-lg border bg-muted/50">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex items-center gap-2">
                          <Badge variant={dup.priority === "High" ? "destructive" : "secondary"}>
                            {dup.priority} Priority
                          </Badge>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{dup.form1}</p>
                          <p className="text-xs text-muted-foreground">{dup.location1}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{dup.form2}</p>
                          <p className="text-xs text-muted-foreground">{dup.location2}</p>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        <span className="font-medium">Overlap:</span> {dup.overlap}
                      </p>
                      <p className="text-sm">
                        <span className="font-medium">Recommendation:</span> {dup.recommendation}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Current Form Inventory</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="font-medium text-sm">CustomerIntakeForm</p>
                      <p className="text-xs text-muted-foreground">/intake (public)</p>
                    </div>
                    <Badge>6 steps</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="font-medium text-sm">LeadInquiryForm</p>
                      <p className="text-xs text-muted-foreground">/forms - Inquiry tab (staff)</p>
                    </div>
                    <Badge>4 steps</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="font-medium text-sm">OrderCollectionForm (Public)</p>
                      <p className="text-xs text-muted-foreground">/order-collection/:id</p>
                    </div>
                    <Badge variant="secondary">Group-based</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="font-medium text-sm">OrderCollectionForm (Staff)</p>
                      <p className="text-xs text-muted-foreground">/forms - Order tab (staff)</p>
                    </div>
                    <Badge variant="secondary">Individual orders</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="font-medium text-sm">DeliveryTrackingForm</p>
                      <p className="text-xs text-muted-foreground">/forms - Delivery tab (staff)</p>
                    </div>
                    <Badge variant="secondary">Scheduling</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="legend" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Actor Legend</CardTitle>
                <CardDescription>Who performs each step in the workflow</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {Object.entries(actorLabels).map(([key, label]) => {
                    const Icon = actorIcons[key];
                    return (
                      <div key={key} className={`p-4 rounded-lg border-2 ${actorColors[key]}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <Icon className="w-5 h-5" />
                          <span className="font-medium text-sm">{label}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {key === "customer" && "External users, fundraiser coordinators"}
                          {key === "staff" && "Pepperoni Rollers office team"}
                          {key === "system" && "Automated processes and validations"}
                          {key === "driver" && "Delivery personnel"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Status Indicators</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className="bg-purple-100 dark:bg-purple-900/30">Auto</Badge>
                    <span className="text-sm">Automated system action, no manual intervention</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className="bg-gray-100 dark:bg-gray-800">Optional</Badge>
                    <span className="text-sm">Step can be skipped based on requirements</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">
                      <FileText className="w-3 h-3 mr-1" />
                      FormName
                    </Badge>
                    <span className="text-sm">Indicates which form component is used</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Workflow Convergence Points</CardTitle>
                <CardDescription>Where different paths merge into common processes</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-3 rounded-lg border">
                    <p className="font-medium text-sm mb-1">Pipeline Dashboard</p>
                    <p className="text-xs text-muted-foreground">
                      All leads (from public intake or staff entry) converge here for tracking and management
                    </p>
                  </div>
                  <div className="p-3 rounded-lg border">
                    <p className="font-medium text-sm mb-1">Orders Tab</p>
                    <p className="text-xs text-muted-foreground">
                      All orders (from group collection or staff entry) aggregate here for production planning
                    </p>
                  </div>
                  <div className="p-3 rounded-lg border">
                    <p className="font-medium text-sm mb-1">Schedule Calendar</p>
                    <p className="text-xs text-muted-foreground">
                      All scheduled deliveries appear here regardless of source workflow
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
