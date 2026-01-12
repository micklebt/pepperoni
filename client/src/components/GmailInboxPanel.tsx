import { useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  Mail, 
  ChevronRight, 
  ChevronLeft, 
  ExternalLink,
  Maximize2,
  Minimize2
} from "lucide-react";

export function GmailInboxPanel() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFullWidth, setIsFullWidth] = useState(false);

  if (!isExpanded) {
    return (
      <div className="fixed right-0 top-1/2 -translate-y-1/2 z-50">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsExpanded(true)}
          className="rounded-l-lg rounded-r-none border-r-0 px-2 py-8 bg-background shadow-lg hover-elevate"
          data-testid="button-expand-gmail"
        >
          <div className="flex flex-col items-center gap-2">
            <ChevronLeft className="w-4 h-4" />
            <Mail className="w-5 h-5" />
          </div>
        </Button>
      </div>
    );
  }

  const panelWidth = isFullWidth ? "w-[600px]" : "w-96";

  return (
    <div className={`fixed right-0 top-0 h-full ${panelWidth} bg-background border-l shadow-xl z-50 flex flex-col transition-all duration-200`}>
      <div className="flex items-center justify-between p-3 border-b bg-muted/30">
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-primary" />
          <h2 className="font-semibold text-sm">Gmail</h2>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => window.open('https://mail.google.com', '_blank')}
            title="Open Gmail in new tab"
            data-testid="button-open-gmail-tab"
          >
            <ExternalLink className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsFullWidth(!isFullWidth)}
            title={isFullWidth ? "Shrink panel" : "Expand panel"}
            data-testid="button-resize-gmail"
          >
            {isFullWidth ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsExpanded(false)}
            data-testid="button-collapse-gmail"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 relative">
        <iframe
          src="https://mail.google.com/mail/u/0/#inbox"
          title="Gmail Inbox"
          className="w-full h-full border-0"
          sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-top-navigation"
          data-testid="gmail-iframe"
        />
      </div>

      <div className="p-2 border-t bg-muted/30 flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Sign in to Gmail to view your inbox
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="text-xs h-auto p-0 underline"
          onClick={() => window.open('https://mail.google.com', '_blank')}
          data-testid="button-gmail-link"
        >
          Open in new tab
        </Button>
      </div>
    </div>
  );
}
