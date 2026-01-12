import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LayoutDashboard, FileText, Home, Database, Loader2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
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

const navItems = [
  { path: "/", label: "Pipeline", icon: LayoutDashboard },
  { path: "/forms", label: "Forms", icon: FileText },
  { path: "/about", label: "About", icon: Home },
];

export function NavHeader() {
  const [location] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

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
              <span className="font-semibold text-foreground hidden sm:inline">Pepperoni Rollers</span>
            </Link>
            
            <nav className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location === item.path;
                return (
                  <Link key={item.path} href={item.path}>
                    <Button
                      variant={isActive ? "secondary" : "ghost"}
                      size="sm"
                      className="gap-2"
                      data-testid={`nav-${item.label.toLowerCase()}`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="hidden sm:inline">{item.label}</span>
                    </Button>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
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
            
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
