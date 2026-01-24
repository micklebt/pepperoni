import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Users, 
  FileText, 
  Factory, 
  Truck, 
  CheckCircle2, 
  Clock, 
  MessageSquare,
  Database
} from "lucide-react";

export function WorkflowSummary() {
  const phases = [
    {
      number: 1,
      title: "Lead Capture & Qualification",
      description: "Customer contacts via web form, voicemail, or email. Operations Manager receives, logs, and qualifies the lead through the Pipeline dashboard.",
      icon: Users,
      color: "hsl(var(--chart-1))",
      automationPotential: "High",
      tools: ["Lead Inquiry Form", "Pipeline Dashboard", "Communication Templates"]
    },
    {
      number: 2,
      title: "Fundraiser Setup",
      description: "Create campaign from qualified lead. Set up delivery dates, apply lead time templates, and send fundraiser materials to customer.",
      icon: FileText,
      color: "hsl(var(--chart-2))",
      automationPotential: "Medium",
      tools: ["Campaign Management", "Lead Time Templates", "Email Templates"]
    },
    {
      number: 3,
      title: "Order Collection & Processing",
      description: "Customer submits orders via Order Collection form. System calculates state-based taxes, fees, and fundraising profit automatically.",
      icon: Database,
      color: "hsl(var(--chart-3))",
      automationPotential: "High",
      tools: ["Order Collection Form", "Tax Calculation", "Configurable Products"]
    },
    {
      number: 4,
      title: "Production & Scheduling",
      description: "Order enters production queue. Track progress via Schedule views (Calendar, Kanban, Timeline) with drag-and-drop rescheduling.",
      icon: Factory,
      color: "hsl(var(--chart-4))",
      automationPotential: "Medium",
      tools: ["Schedule Calendar", "Kanban Board", "Unified Timeline"]
    },
    {
      number: 5,
      title: "Delivery & Completion",
      description: "Schedule delivery with 9am default time, notify customer, deliver to location, confirm receipt, and collect feedback.",
      icon: Truck,
      color: "hsl(var(--chart-5))",
      automationPotential: "Medium",
      tools: ["Delivery Scheduling", "Feedback Form", "Communication Log"]
    }
  ];

  const keyMetrics = [
    { label: "Decision Points", value: "3", icon: CheckCircle2 },
    { label: "Communication Touchpoints", value: "8+", icon: MessageSquare },
    { label: "Entities Involved", value: "4", icon: Users },
    { label: "Avg. Cycle Time", value: "2-4 weeks", icon: Clock }
  ];

  return (
    <div className="space-y-6">
      <Card data-testid="workflow-summary">
        <CardHeader>
          <CardTitle>Workflow Phases Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {phases.map((phase) => (
              <div 
                key={phase.number}
                className="flex gap-4 p-4 bg-muted/30 rounded-lg hover-elevate"
                data-testid={`phase-${phase.number}`}
              >
                <div 
                  className="flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: `${phase.color}20` }}
                >
                  <phase.icon className="w-6 h-6" style={{ color: phase.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h4 className="font-semibold text-sm">
                      Phase {phase.number}: {phase.title}
                    </h4>
                    <Badge 
                      variant="outline" 
                      className="text-xs"
                      style={{ 
                        borderColor: phase.automationPotential === 'High' ? 'hsl(var(--chart-1))' : 
                                     phase.automationPotential === 'Medium' ? 'hsl(var(--chart-2))' : 'hsl(var(--muted-foreground))',
                        color: phase.automationPotential === 'High' ? 'hsl(var(--chart-1))' : 
                               phase.automationPotential === 'Medium' ? 'hsl(var(--chart-2))' : 'hsl(var(--muted-foreground))'
                      }}
                    >
                      {phase.automationPotential} Automation
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">{phase.description}</p>
                  <div className="flex flex-wrap gap-1">
                    {phase.tools.map((tool) => (
                      <Badge key={tool} variant="secondary" className="text-xs">
                        {tool}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {keyMetrics.map((metric) => (
          <Card key={metric.label} className="text-center" data-testid={`metric-${metric.label.toLowerCase().replace(/\s+/g, '-')}`}>
            <CardContent className="p-4">
              <metric.icon className="w-6 h-6 mx-auto mb-2 text-primary" />
              <div className="text-2xl font-bold text-foreground">{metric.value}</div>
              <div className="text-xs text-muted-foreground">{metric.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
