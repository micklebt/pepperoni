import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Mail, 
  ChevronRight, 
  ChevronLeft, 
  ExternalLink,
  Inbox,
  Send,
  Search
} from "lucide-react";

export function GmailInboxPanel() {
  const [isExpanded, setIsExpanded] = useState(false);

  const openGmail = (path: string = "") => {
    window.open(`https://mail.google.com/mail/u/0/${path}`, '_blank');
  };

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

  return (
    <div className="fixed right-0 top-0 h-full w-72 bg-background border-l shadow-xl z-50 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-primary" />
          <h2 className="font-semibold">Gmail Quick Access</h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsExpanded(false)}
          data-testid="button-collapse-gmail"
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      <div className="flex-1 p-4 space-y-3">
        <Card 
          className="cursor-pointer hover-elevate"
          onClick={() => openGmail('#inbox')}
          data-testid="button-gmail-inbox"
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Inbox className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">Open Inbox</p>
              <p className="text-xs text-muted-foreground">View all emails</p>
            </div>
            <ExternalLink className="w-4 h-4 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover-elevate"
          onClick={() => openGmail('#inbox?compose=new')}
          data-testid="button-gmail-compose"
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-green-500/10 rounded-lg">
              <Send className="w-5 h-5 text-green-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">Compose Email</p>
              <p className="text-xs text-muted-foreground">Write a new message</p>
            </div>
            <ExternalLink className="w-4 h-4 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover-elevate"
          onClick={() => openGmail('#search')}
          data-testid="button-gmail-search"
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-orange-500/10 rounded-lg">
              <Search className="w-5 h-5 text-orange-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">Search Emails</p>
              <p className="text-xs text-muted-foreground">Find specific messages</p>
            </div>
            <ExternalLink className="w-4 h-4 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      <div className="p-4 border-t bg-muted/30">
        <p className="text-xs text-muted-foreground text-center">
          Click any option to open Gmail in a new tab
        </p>
      </div>
    </div>
  );
}
