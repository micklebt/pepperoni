import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { GmailInboxPanel } from "@/components/GmailInboxPanel";
import NotFound from "@/pages/not-found";
import About from "@/pages/Home";
import Forms from "@/pages/Forms";
import Pipeline from "@/pages/Pipeline";
import Templates from "@/pages/Templates";
import Schedule from "@/pages/Schedule";
import Settings from "@/pages/Settings";
import Login from "@/pages/Login";

function Router() {
  return (
    <Switch>
      <Route path="/">
        <ProtectedRoute><Pipeline /></ProtectedRoute>
      </Route>
      <Route path="/login" component={Login}/>
      <Route path="/forms">
        <ProtectedRoute><Forms /></ProtectedRoute>
      </Route>
      <Route path="/templates">
        <ProtectedRoute><Templates /></ProtectedRoute>
      </Route>
      <Route path="/schedule">
        <ProtectedRoute><Schedule /></ProtectedRoute>
      </Route>
      <Route path="/about">
        <ProtectedRoute><About /></ProtectedRoute>
      </Route>
      <Route path="/settings">
        <ProtectedRoute><Settings /></ProtectedRoute>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
            <GmailInboxPanel />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
