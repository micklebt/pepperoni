import { useDevMode } from "@/contexts/DevModeContext";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Code } from "lucide-react";

export function DevModeToggle() {
  const { devMode, setDevMode } = useDevMode();

  return (
    <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg border border-dashed border-border">
      <Code className="w-4 h-4 text-muted-foreground" />
      <div className="flex items-center gap-2">
        <Switch
          id="dev-mode"
          checked={devMode}
          onCheckedChange={setDevMode}
          data-testid="switch-dev-mode"
        />
        <Label htmlFor="dev-mode" className="text-sm cursor-pointer">
          Dev Mode
        </Label>
      </div>
      {devMode && (
        <Badge variant="secondary" className="text-xs">
          Fields optional, presets available
        </Badge>
      )}
    </div>
  );
}
