import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Mail, 
  ChevronRight, 
  ChevronLeft, 
  RefreshCw, 
  Inbox,
  AlertCircle
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface EmailMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  snippet: string;
  date: string;
  isUnread: boolean;
  labels: string[];
}

interface GmailStatus {
  connected: boolean;
}

function parseFromHeader(from: string): { name: string; email: string } {
  const match = from.match(/^(.+?)\s*<(.+?)>$/);
  if (match) {
    return { name: match[1].replace(/"/g, '').trim(), email: match[2] };
  }
  return { name: from, email: from };
}

function formatEmailDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return dateStr;
  }
}

export function GmailInboxPanel() {
  const [isExpanded, setIsExpanded] = useState(false);

  const { data: status } = useQuery<GmailStatus>({
    queryKey: ["/api/gmail/status"],
    refetchInterval: 60000,
  });

  const { data: emails = [], isLoading, refetch, isRefetching, isError, error } = useQuery<EmailMessage[]>({
    queryKey: ["/api/gmail/inbox"],
    enabled: status?.connected === true,
    refetchInterval: 120000,
    retry: 1,
  });

  const unreadCount = emails.filter(e => e.isUnread).length;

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
            {unreadCount > 0 && (
              <Badge variant="destructive" className="text-xs px-1.5 py-0.5">
                {unreadCount}
              </Badge>
            )}
          </div>
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed right-0 top-0 h-full w-96 bg-background border-l shadow-xl z-50 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-primary" />
          <h2 className="font-semibold">Gmail Inbox</h2>
          {unreadCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {unreadCount} unread
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => refetch()}
            disabled={isRefetching}
            data-testid="button-refresh-gmail"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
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

      {!status?.connected ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <AlertCircle className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Gmail not connected</p>
          <p className="text-xs text-muted-foreground mt-2">
            Please set up the Gmail integration to view your inbox
          </p>
        </div>
      ) : isError ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <AlertCircle className="w-12 h-12 text-destructive mb-4" />
          <p className="text-destructive font-medium">Failed to load inbox</p>
          <p className="text-xs text-muted-foreground mt-2">
            {(error as Error)?.message || "An error occurred while fetching emails"}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="mt-4 gap-2"
            data-testid="button-retry-gmail"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </Button>
        </div>
      ) : isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : emails.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <Inbox className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No emails in inbox</p>
        </div>
      ) : (
        <ScrollArea className="flex-1">
          <div className="p-2">
            {emails.map((email, index) => {
              const { name, email: senderEmail } = parseFromHeader(email.from);
              return (
                <div key={email.id}>
                  <Card 
                    className={`mb-2 cursor-pointer hover-elevate transition-colors ${
                      email.isUnread ? 'bg-primary/5 border-primary/20' : ''
                    }`}
                    data-testid={`email-item-${email.id}`}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start gap-2">
                        <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
                          email.isUnread ? 'bg-primary' : 'bg-transparent'
                        }`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className={`text-sm truncate ${email.isUnread ? 'font-semibold' : ''}`}>
                              {name}
                            </p>
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                              {formatEmailDate(email.date)}
                            </span>
                          </div>
                          <p className={`text-sm truncate ${email.isUnread ? 'font-medium' : 'text-muted-foreground'}`}>
                            {email.subject}
                          </p>
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                            {email.snippet}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      )}

      <div className="p-3 border-t bg-muted/50">
        <p className="text-xs text-muted-foreground text-center">
          Last updated: {new Date().toLocaleTimeString()}
        </p>
      </div>
    </div>
  );
}
