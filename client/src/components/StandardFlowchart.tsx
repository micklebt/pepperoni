import { flowchartSteps } from "@/lib/workflowData";
import { FlowchartSymbol, FlowchartLegend } from "./FlowchartSymbol";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function StandardFlowchart() {
  const production = ["schedule_production", "production", "quality_check"];
  const delivery = ["schedule_delivery", "delivery_notice", "delivery", "confirm", "feedback", "end"];

  const getStep = (id: string) => flowchartSteps.find(s => s.id === id);

  const renderFlowRow = (stepIds: string[], showArrow: boolean = true) => (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {stepIds.map((id, index) => {
        const step = getStep(id);
        if (!step) return null;
        return (
          <div key={id} className="flex items-center gap-3">
            <FlowchartSymbol
              type={step.symbol}
              label={step.label}
              description={step.description}
            />
            {index < stepIds.length - 1 && (
              <ArrowRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
            )}
          </div>
        );
      })}
    </div>
  );

  const renderVerticalConnector = () => (
    <div className="flex justify-center py-2">
      <ArrowDown className="w-5 h-5 text-muted-foreground" />
    </div>
  );

  const renderDecisionBranch = (decisionId: string, yesLabel: string, noLabel: string) => {
    const decision = getStep(decisionId);
    if (!decision) return null;
    
    return (
      <div className="flex flex-col items-center gap-2">
        <FlowchartSymbol
          type={decision.symbol}
          label={decision.label}
          description={decision.description}
        />
        <div className="flex items-center gap-6 text-xs">
          <div className="flex items-center gap-1">
            <span className="text-green-600 dark:text-green-400 font-medium">Yes</span>
            <ArrowDown className="w-4 h-4 text-green-600 dark:text-green-400" />
          </div>
          <div className="flex items-center gap-1">
            <span className="text-destructive font-medium">No</span>
            <ArrowRight className="w-4 h-4 text-destructive" />
            <span className="text-muted-foreground">{noLabel}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Card className="w-full" data-testid="standard-flowchart">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Standard Flowchart
        </CardTitle>
        <CardDescription>
          Complete workflow from initial customer contact through delivery and feedback
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <div className="min-w-fit space-y-4 pb-4">
          <FlowchartLegend />
          
          <div className="bg-muted/30 rounded-lg p-6 space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground mb-4">Phase 1: Initial Contact & Qualification</h4>
            {renderFlowRow(["start", "contact", "receive", "qualify"])}
            {renderVerticalConnector()}
            {renderDecisionBranch("decision1", "send_info", "Follow Up Loop")}
          </div>

          {renderVerticalConnector()}

          <div className="bg-muted/30 rounded-lg p-6 space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground mb-4">Phase 2: Customer Sales & Order Collection</h4>
            {renderFlowRow(["send_info", "customer_sales", "collect_orders", "aggregate", "submit_order", "calculate_tax"])}
            {renderVerticalConnector()}
            {renderDecisionBranch("decision2", "process_order", "Reschedule")}
          </div>

          {renderVerticalConnector()}

          <div className="bg-muted/30 rounded-lg p-6 space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground mb-4">Phase 3: Order Processing & Invoicing</h4>
            {renderFlowRow(["process_order", "generate_invoice"])}
            {renderVerticalConnector()}
            {renderDecisionBranch("decision3", "schedule_production", "Payment Reminder")}
          </div>

          {renderVerticalConnector()}

          <div className="bg-muted/30 rounded-lg p-6 space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground mb-4">Phase 4: Production</h4>
            {renderFlowRow(production)}
          </div>

          {renderVerticalConnector()}

          <div className="bg-muted/30 rounded-lg p-6 space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground mb-4">Phase 5: Delivery & Completion</h4>
            {renderFlowRow(delivery)}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
