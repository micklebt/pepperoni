import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LayoutDashboard, FileText, Database, Loader2, Mail, LogIn, LogOut, User, CalendarDays, Settings, Users, Inbox, GitBranch, ChevronDown, Link2, UserPlus, ShoppingCart, MessageSquare } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { canSeeNavItem } from "@/lib/permissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";

const navItems = [
  { path: "/", label: "Pipeline", icon: LayoutDashboard, tooltip: "Sales funnel from first contact through final disposition" },
  { path: "/schedule", label: "Calendar", icon: CalendarDays, tooltip: "Manage campaigns that are actively in process" },
  { path: "/?tab=messages", label: "SMS", icon: MessageSquare, tooltip: "View and respond to incoming text messages", showBadge: "sms" },
  { path: "/?tab=emails", label: "Email", icon: Mail, tooltip: "View and respond to incoming emails", showBadge: "email" },
];

const adminItems = [
  { path: "/edit-tables", label: "Edit Tables", icon: Database },
  { path: "/salespeople", label: "Salespeople", icon: Users },
  { path: "/forms", label: "Forms", icon: FileText },
  { path: "/templates", label: "Templates", icon: Mail },
  { path: "/workflows", label: "Workflows", icon: GitBranch },
  { path: "/url-shortener", label: "URL Shortener", icon: Link2 },
  { path: "/settings", label: "Settings", icon: Settings },
];

const customerForms = [
  { path: "/intake", label: "Customer Intake", icon: UserPlus },
  { path: "/forms?tab=order", label: "Order Collection", icon: ShoppingCart },
];

interface InboxResponse {
  messages: unknown[];
  needsReplyCount: number;
}

export function NavHeader() {
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading, logout, role } = useAuth();

  const { data: smsInboxData } = useQuery<InboxResponse>({
    queryKey: ["/api/sms-inbox"],
    refetchInterval: 30000,
    enabled: isAuthenticated,
  });
  
  const { data: emailInboxData } = useQuery<InboxResponse>({
    queryKey: ["/api/email-inbox"],
    refetchInterval: 60000,
    enabled: isAuthenticated,
  });
  
  const smsNeedsReplyCount = smsInboxData?.needsReplyCount || 0;
  const emailNeedsReplyCount = emailInboxData?.needsReplyCount || 0;

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await logout();
    },
    onSuccess: () => {
      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
      });
      queryClient.clear();
      setLocation("/login");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to log out.",
        variant: "destructive",
      });
    },
  });

  const seedMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/seed");
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Demo Data Loaded",
        description: data.message || "Sample data has been loaded successfully.",
      });
      queryClient.invalidateQueries();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to load demo data.",
        variant: "destructive",
      });
    },
  });

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-4">
          <div className="flex items-center gap-1">
            <Link href="/" className="flex items-center gap-2 mr-4" data-testid="link-home">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-orange-600 flex items-center justify-center">
                <span className="text-white font-bold text-sm">PR</span>
              </div>
              <span className="font-semibold text-foreground hidden sm:inline">Pepperoni Rollers Lite</span>
            </Link>
            
            <nav className="flex items-center gap-1">
              {navItems
                .filter((item) => canSeeNavItem(role, item.path.split('?')[0]))
                .map((item) => {
                  const Icon = item.icon;
                  const isActive = location === item.path || 
                    (item.path.includes('?tab=messages') && location === '/' && new URLSearchParams(window.location.search).get('tab') === 'messages') ||
                    (item.path.includes('?tab=emails') && location === '/' && new URLSearchParams(window.location.search).get('tab') === 'emails');
                  const badgeType = (item as any).showBadge;
                  const badgeCount = badgeType === 'sms' ? smsNeedsReplyCount : badgeType === 'email' ? emailNeedsReplyCount : 0;
                  const showBadge = badgeType && badgeCount > 0;
                  return (
                    <Link key={item.path} href={item.path}>
                      <Button
                        variant={isActive ? "secondary" : "ghost"}
                        size="sm"
                        className="gap-2 relative"
                        data-testid={`nav-${item.label.toLowerCase()}`}
                        title={item.tooltip}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="hidden sm:inline">{item.label}</span>
                        {showBadge && (
                          <Badge 
                            variant="destructive" 
                            className="absolute -top-1 -right-1 h-5 min-w-5 px-1 flex items-center justify-center text-xs"
                            data-testid={`badge-${badgeType}-needs-reply`}
                          >
                            {badgeCount > 99 ? "99+" : badgeCount}
                          </Badge>
                        )}
                      </Button>
                    </Link>
                  );
                })}
              
              {/* Admin dropdown menu */}
              {adminItems.some((item) => canSeeNavItem(role, item.path)) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant={adminItems.some(item => location === item.path) ? "secondary" : "ghost"}
                      size="sm"
                      className="gap-1"
                      data-testid="nav-admin"
                      title="Collection of tools to manage the application and data"
                    >
                      <Settings className="w-4 h-4" />
                      <span className="hidden sm:inline">Admin</span>
                      <ChevronDown className="w-3 h-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {adminItems
                      .filter((item) => canSeeNavItem(role, item.path))
                      .map((item) => {
                        const Icon = item.icon;
                        return (
                          <DropdownMenuItem 
                            key={item.path} 
                            asChild
                            data-testid={`nav-admin-${item.label.toLowerCase()}`}
                          >
                            <Link href={item.path} className="flex items-center gap-2 cursor-pointer">
                              <Icon className="w-4 h-4" />
                              {item.label}
                            </Link>
                          </DropdownMenuItem>
                        );
                      })}
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs text-muted-foreground">Customer Forms</DropdownMenuLabel>
                    {customerForms.map((item) => {
                      const Icon = item.icon;
                      return (
                        <DropdownMenuItem 
                          key={item.path} 
                          asChild
                          data-testid={`nav-customer-${item.label.toLowerCase().replace(' ', '-')}`}
                        >
                          <Link href={item.path} className="flex items-center gap-2 cursor-pointer">
                            <Icon className="w-4 h-4" />
                            {item.label}
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </nav>
          </div>

          {/* Hidden for now - can be re-enabled when database needs to be reset with demo data */}
          {/* Set SHOW_DEMO_BUTTON to true to show the Load Demo Data button */}
          <div className="flex items-center gap-2">
            {false && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="gap-2"
                    disabled={seedMutation.isPending}
                    data-testid="button-load-demo-data"
                  >
                    {seedMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Database className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">Load Demo Data</span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Load Demo Data?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will replace all existing data with sample demo data. This includes organizations, contacts, campaigns, orders, and more. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel data-testid="button-cancel-demo">Cancel</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={() => seedMutation.mutate()}
                      data-testid="button-confirm-demo"
                    >
                      Load Demo Data
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            
            <ThemeToggle />

            {authLoading ? (
              <Button variant="ghost" size="sm" disabled>
                <Loader2 className="w-4 h-4 animate-spin" />
              </Button>
            ) : isAuthenticated ? (
              <>
                <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="w-4 h-4" />
                  <span data-testid="text-username">{user?.firstName || user?.username}</span>
                  {user?.role && (
                    <span className="text-xs bg-muted px-1.5 py-0.5 rounded" data-testid="text-user-role">
                      {user.role}
                    </span>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2"
                  onClick={() => logoutMutation.mutate()}
                  disabled={logoutMutation.isPending}
                  data-testid="button-logout"
                >
                  {logoutMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogOut className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">Logout</span>
                </Button>
              </>
            ) : (
              <Link href="/login">
                <Button variant="default" size="sm" className="gap-2" data-testid="button-login">
                  <LogIn className="w-4 h-4" />
                  <span className="hidden sm:inline">Login</span>
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
