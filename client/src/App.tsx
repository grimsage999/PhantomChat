import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuthStore } from "./store/auth";
import { useSecurityStore } from "./store/security";
import { useEffect } from "react";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth";
import DashboardPage from "@/pages/dashboard";

function Router() {
  const { isAuthenticated, user } = useAuthStore();
  const { isPanicMode } = useSecurityStore();

  // Security measure: prevent access during panic mode
  if (isPanicMode) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-destructive/10">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-destructive rounded-full flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-destructive-foreground" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-destructive">System Locked</h1>
          <p className="text-muted-foreground">All data has been securely destroyed</p>
        </div>
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      <Route path="/">
        {isAuthenticated && user ? <DashboardPage /> : <AuthPage />}
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const { initializeAuth } = useAuthStore();
  const { initializeSecurity } = useSecurityStore();

  useEffect(() => {
    // Initialize authentication and security stores
    initializeAuth();
    initializeSecurity();

    // Security measure: disable right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    // Security measure: disable developer tools shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key === 'I')) {
        e.preventDefault();
        console.log('🛡️ Developer tools disabled for security');
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [initializeAuth, initializeSecurity]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="dark h-screen w-full overflow-hidden">
          <Toaster />
          <Router />
        </div>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
