import { swimLanes } from "@/lib/workflowData";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight } from "lucide-react";

const getLaneBackgroundColor = (index: number) => {
  const colors = [
    { bg: "hsl(var(--chart-1) / 0.1)", bgLight: "hsl(var(--chart-1) / 0.05)", accent: "hsl(var(--chart-1) / 0.2)" },
    { bg: "hsl(var(--chart-2) / 0.1)", bgLight: "hsl(var(--chart-2) / 0.05)", accent: "hsl(var(--chart-2) / 0.2)" },
    { bg: "hsl(var(--chart-3) / 0.1)", bgLight: "hsl(var(--chart-3) / 0.05)", accent: "hsl(var(--chart-3) / 0.2)" },
    { bg: "hsl(var(--chart-4) / 0.1)", bgLight: "hsl(var(--chart-4) / 0.05)", accent: "hsl(var(--chart-4) / 0.2)" },
  ];
  return colors[index % colors.length];
};

export function SwimLaneDiagram() {
  const getSymbolStyle = (symbol: string, color: string) => {
    const baseStyle = "flex items-center justify-center text-center text-xs font-medium transition-all duration-200 hover-elevate";
    
    switch (symbol) {
      case "terminal":
        return `${baseStyle} rounded-full px-3 py-2 min-w-24`;
      case "process":
        return `${baseStyle} rounded-md px-3 py-3 min-w-28`;
      case "decision":
        return `${baseStyle} rounded-md px-3 py-3 min-w-28 border-2`;
      case "data":
        return `${baseStyle} rounded-md px-3 py-3 min-w-28 skew-x-[-5deg]`;
      case "document":
        return `${baseStyle} rounded-t-md rounded-b-lg px-3 py-3 min-w-28`;
      default:
        return `${baseStyle} rounded-md px-3 py-3 min-w-28`;
    }
  };

  return (
    <Card className="w-full" data-testid="swim-lane-diagram">
      <CardHeader>
        <CardTitle>Swim Lane Diagram</CardTitle>
        <CardDescription>
          Workflow responsibilities organized by entity/department
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <div className="min-w-[900px]">
          <div className="grid grid-cols-[180px_1fr] gap-0">
            <div className="bg-muted p-3 font-semibold text-sm border-b border-r border-border">
              Entity / Role
            </div>
            <div className="bg-muted p-3 font-semibold text-sm border-b border-border">
              Process Steps
            </div>
            
            {swimLanes.map((lane, laneIndex) => {
              const laneColors = getLaneBackgroundColor(laneIndex);
              return (
                <div key={lane.id} className="contents" data-testid={`swim-lane-${lane.id}`}>
                  <div 
                    className="p-4 border-r border-b border-border flex items-center"
                    style={{ backgroundColor: laneColors.bg }}
                  >
                    <div className="space-y-2">
                      <Badge 
                        variant="outline" 
                        className="text-xs font-semibold whitespace-nowrap"
                        style={{ 
                          borderColor: lane.color,
                          color: lane.color
                        }}
                      >
                        {lane.name}
                      </Badge>
                    </div>
                  </div>
                  
                  <div 
                    className="p-4 border-b border-border min-h-24"
                    style={{ backgroundColor: laneColors.bgLight }}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      {lane.steps.map((step, stepIndex) => (
                        <div key={step.id} className="flex items-center gap-2">
                          <div 
                            className={`${getSymbolStyle(step.symbol, lane.color)} group relative`}
                            style={{ 
                              backgroundColor: laneColors.accent,
                              borderColor: lane.color,
                              color: 'hsl(var(--foreground))'
                            }}
                          >
                            <span className={step.symbol === 'data' ? 'skew-x-[5deg]' : ''}>
                              {step.label}
                            </span>
                            {step.description && (
                              <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-20 pointer-events-none">
                                <div className="bg-popover text-popover-foreground text-xs p-2 rounded-md shadow-lg border border-popover-border max-w-40 text-center whitespace-normal">
                                  {step.description}
                                </div>
                              </div>
                            )}
                          </div>
                          {stepIndex < lane.steps.length - 1 && (
                            <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 space-y-4">
            <h4 className="font-semibold text-sm">Cross-Lane Interactions</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <InteractionCard
                from="Customer"
                to="Operations"
                action="Submit Inquiry"
                color="hsl(var(--chart-1))"
              />
              <InteractionCard
                from="Operations"
                to="Customer"
                action="Send Materials & Invoice"
                color="hsl(var(--chart-2))"
              />
              <InteractionCard
                from="Operations"
                to="Production"
                action="Schedule Production"
                color="hsl(var(--chart-2))"
              />
              <InteractionCard
                from="Production"
                to="Delivery"
                action="Hand Off Package"
                color="hsl(var(--chart-3))"
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface InteractionCardProps {
  from: string;
  to: string;
  action: string;
  color: string;
}

function InteractionCard({ from, to, action, color }: InteractionCardProps) {
  return (
    <div 
      className="bg-card border border-card-border rounded-lg p-3 text-center space-y-2"
      data-testid={`interaction-${from.toLowerCase()}-${to.toLowerCase()}`}
    >
      <div className="flex items-center justify-center gap-2 text-xs">
        <span className="font-medium" style={{ color }}>{from}</span>
        <ArrowRight className="w-3 h-3 text-muted-foreground" />
        <span className="font-medium">{to}</span>
      </div>
      <p className="text-xs text-muted-foreground">{action}</p>
    </div>
  );
}
