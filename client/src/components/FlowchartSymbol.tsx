import type { FlowchartSymbol as SymbolType } from "@shared/schema";

interface FlowchartSymbolProps {
  type: SymbolType;
  label: string;
  description?: string;
  isActive?: boolean;
}

export function FlowchartSymbol({ type, label, description, isActive }: FlowchartSymbolProps) {
  const baseClasses = "flex items-center justify-center text-center transition-all duration-200";
  const activeClasses = isActive ? "ring-2 ring-primary ring-offset-2" : "";
  
  const getSymbolShape = () => {
    switch (type) {
      case "terminal":
        return (
          <div 
            className={`${baseClasses} ${activeClasses} w-32 h-12 rounded-full bg-primary text-primary-foreground text-sm font-medium px-3`}
            data-testid={`flowchart-terminal-${label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            {label}
          </div>
        );
      
      case "process":
        return (
          <div 
            className={`${baseClasses} ${activeClasses} w-36 h-16 bg-card border border-card-border rounded-md text-sm font-medium px-3`}
            data-testid={`flowchart-process-${label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            {label}
          </div>
        );
      
      case "decision":
        return (
          <div 
            className={`${baseClasses} ${activeClasses} w-28 h-28 bg-accent border border-accent-border text-sm font-medium transform rotate-45`}
            data-testid={`flowchart-decision-${label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <span className="transform -rotate-45 px-2 text-xs leading-tight">{label}</span>
          </div>
        );
      
      case "data":
        return (
          <div 
            className={`${baseClasses} ${activeClasses} w-36 h-14 bg-secondary text-secondary-foreground text-sm font-medium skew-x-[-10deg] border border-secondary-border`}
            data-testid={`flowchart-data-${label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <span className="skew-x-[10deg] px-3">{label}</span>
          </div>
        );
      
      case "document":
        return (
          <div 
            className={`${baseClasses} ${activeClasses} relative w-36 h-16 bg-muted text-muted-foreground text-sm font-medium rounded-t-md border border-muted-border overflow-hidden`}
            data-testid={`flowchart-document-${label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <span className="px-3 z-10 relative">{label}</span>
            <svg className="absolute bottom-0 left-0 w-full h-3" viewBox="0 0 100 10" preserveAspectRatio="none">
              <path d="M0,5 Q25,0 50,5 T100,5 L100,10 L0,10 Z" fill="hsl(var(--muted))" />
            </svg>
          </div>
        );
      
      case "connector":
        return (
          <div 
            className={`${baseClasses} ${activeClasses} w-8 h-8 rounded-full bg-foreground text-background text-xs font-bold`}
            data-testid={`flowchart-connector-${label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            {label}
          </div>
        );
      
      default:
        return (
          <div className={`${baseClasses} w-32 h-12 bg-card border border-card-border rounded-md text-sm`}>
            {label}
          </div>
        );
    }
  };

  return (
    <div className="group relative">
      {getSymbolShape()}
      {description && (
        <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-20 pointer-events-none">
          <div className="bg-popover text-popover-foreground text-xs p-2 rounded-md shadow-lg border border-popover-border max-w-48 text-center">
            {description}
          </div>
        </div>
      )}
    </div>
  );
}

export function FlowchartLegend() {
  const symbols: { type: SymbolType; name: string; description: string }[] = [
    { type: "terminal", name: "Terminal", description: "Start/End points" },
    { type: "process", name: "Process", description: "Action or operation" },
    { type: "decision", name: "Decision", description: "Yes/No branching" },
    { type: "data", name: "Data", description: "Input/Output" },
    { type: "document", name: "Document", description: "Report or form" },
  ];

  return (
    <div className="bg-card border border-card-border rounded-lg p-4" data-testid="flowchart-legend">
      <h4 className="text-sm font-semibold mb-3 text-foreground">Legend</h4>
      <div className="flex flex-wrap gap-4">
        {symbols.map(({ type, name, description }) => (
          <div key={type} className="flex items-center gap-2">
            <div className="scale-50 origin-left">
              <FlowchartSymbol type={type} label="" />
            </div>
            <div>
              <span className="text-xs font-medium text-foreground">{name}</span>
              <span className="text-xs text-muted-foreground ml-1">- {description}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
