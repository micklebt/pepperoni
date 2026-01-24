import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { GmailInboxPanel } from "@/components/GmailInboxPanel";
import NotFound from "@/pages/not-found";
import Forms from "@/pages/Forms";
import Pipeline from "@/pages/Pipeline";
import Templates from "@/pages/Templates";
import Schedule from "@/pages/Schedule";
import Settings from "@/pages/Settings";
import Salespeople from "@/pages/Salespeople";
import Login from "@/pages/Login";
import PublicIntakeForm from "@/pages/PublicIntakeForm";
import PublicOrderCollection from "@/pages/PublicOrderCollection";
import Workflows from "@/pages/Workflows";
import UrlShortener from "@/pages/UrlShortener";
import EditTables from "@/pages/edit-tables";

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
      <Route path="/settings">
        <ProtectedRoute><Settings /></ProtectedRoute>
      </Route>
      <Route path="/salespeople">
        <ProtectedRoute><Salespeople /></ProtectedRoute>
      </Route>
      <Route path="/intake-queue">
        <Redirect to="/?tab=queue" />
      </Route>
      <Route path="/workflows">
        <ProtectedRoute><Workflows /></ProtectedRoute>
      </Route>
      <Route path="/url-shortener">
        <ProtectedRoute><UrlShortener /></ProtectedRoute>
      </Route>
      <Route path="/edit-tables">
        <ProtectedRoute><EditTables /></ProtectedRoute>
      </Route>
      <Route path="/intake" component={PublicIntakeForm} />
      <Route path="/order-collection/:campaignId" component={PublicOrderCollection} />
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
