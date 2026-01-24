import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, ArrowRight } from "lucide-react";

export function TechStackRecommendation() {
  const tools = [
    {
      name: "PostgreSQL Database",
      role: "Central Database",
      description: "Single source of truth for all customer, order, and delivery data",
      features: [
        "Organizations & Contacts CRM",
        "Campaigns & Orders tracking", 
        "Deliveries & Payments",
        "Communication log history",
        "Lead time templates & milestones"
      ],
      color: "hsl(var(--chart-1))"
    },
    {
      name: "React Dashboard",
      role: "Operations Interface",
      description: "Full-featured admin dashboard for managing all workflow stages",
      features: [
        "Pipeline with drag-and-drop",
        "Schedule Calendar & Kanban",
        "Unified Timeline view",
        "Settings configuration",
        "Communication templates"
      ],
      color: "hsl(var(--chart-2))"
    },
    {
      name: "Web Forms",
      role: "Data Collection",
      description: "Customer-facing forms with real-time validation and calculations",
      features: [
        "Lead inquiry form",
        "Order collection with tax calc",
        "Delivery scheduling form",
        "Customer feedback form"
      ],
      color: "hsl(var(--chart-3))"
    }
  ];

  const automationScenarios = [
    {
      trigger: "New Lead Inquiry",
      action: "Create contact record + Add to Pipeline",
      tools: ["Lead Form", "Pipeline", "Database"]
    },
    {
      trigger: "Lead Qualified",
      action: "Create campaign + Apply lead time template",
      tools: ["Pipeline", "Templates", "Database"]
    },
    {
      trigger: "Order Submitted",
      action: "Calculate tax & fees + Create delivery record",
      tools: ["Order Form", "Tax Rules", "Database"]
    },
    {
      trigger: "Delivery Scheduled",
      action: "Update calendar + Set 9am default time",
      tools: ["Schedule", "Calendar", "Database"]
    },
    {
      trigger: "Delivery Completed",
      action: "Request feedback + Update campaign status",
      tools: ["Feedback Form", "Pipeline", "Database"]
    }
  ];

  return (
    <div className="space-y-6">
      <Card data-testid="tech-stack-recommendation">
        <CardHeader>
          <CardTitle>System Architecture</CardTitle>
          <CardDescription>
            Integrated components powering this fundraising management system
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-4">
            {tools.map((tool) => (
              <div 
                key={tool.name}
                className="bg-muted/30 rounded-lg p-4 space-y-3"
                data-testid={`tool-${tool.name.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: tool.color }}
                  />
                  <h4 className="font-semibold">{tool.name}</h4>
                </div>
                <Badge variant="outline" className="text-xs">{tool.role}</Badge>
                <p className="text-sm text-muted-foreground">{tool.description}</p>
                <ul className="space-y-1">
                  {tool.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-xs">
                      <CheckCircle2 className="w-3 h-3 text-primary mt-0.5 flex-shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card data-testid="automation-scenarios">
        <CardHeader>
          <CardTitle>Workflow Automation</CardTitle>
          <CardDescription>
            Key automated workflows built into the system
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {automationScenarios.map((scenario, index) => (
              <div 
                key={index}
                className="flex items-center gap-4 p-3 bg-muted/30 rounded-lg"
                data-testid={`automation-scenario-${index}`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="secondary" className="text-xs flex-shrink-0">
                      Trigger
                    </Badge>
                    <span className="font-medium truncate">{scenario.trigger}</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <Badge className="text-xs flex-shrink-0">
                      Action
                    </Badge>
                    <span className="truncate">{scenario.action}</span>
                  </div>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  {scenario.tools.map((tool) => (
                    <Badge key={tool} variant="outline" className="text-xs">
                      {tool}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
