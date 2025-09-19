import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useSecurityStore } from "@/store/security";
import { useAuthStore } from "@/store/auth";
import { useToast } from "@/hooks/use-toast";

interface PanicModalProps {
  onClose: () => void;
}

export default function PanicModal({ onClose }: PanicModalProps) {
  const [confirmation, setConfirmation] = useState("");
  const [isDestroying, setIsDestroying] = useState(false);
  const { activatePanicMode } = useSecurityStore();
  const { logout } = useAuthStore();
  const { toast } = useToast();

  const panicMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', '/api/security/panic', {
        confirmation: "DESTROY",
        type: "user"
      });
    },
    onSuccess: () => {
      setIsDestroying(true);
      // Simulate destruction process
      setTimeout(() => {
        activatePanicMode();
        logout();
        onClose();
        toast({
          title: "🔥 All data destroyed",
          description: "Application has been reset securely",
          variant: "destructive",
        });
      }, 3000);
    },
    onError: (error: any) => {
      toast({
        title: "Panic mode failed",
        description: error.message || "Failed to execute panic mode",
        variant: "destructive",
      });
    }
  });

  const handleExecutePanic = () => {
    if (confirmation !== "DESTROY") {
      toast({
        title: "Invalid confirmation",
        description: 'Please type "DESTROY" exactly to confirm',
        variant: "destructive",
      });
      return;
    }

    panicMutation.mutate();
  };

  if (isDestroying) {
    return (
      <Dialog open onOpenChange={() => {}}>
        <DialogContent className="max-w-md" data-testid="panic-destroying-modal">
          <div className="text-center space-y-4 py-8">
            <div className="w-16 h-16 bg-destructive rounded-full flex items-center justify-center mx-auto animate-pulse">
              <svg className="w-8 h-8 text-destructive-foreground" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"/>
              </svg>
            </div>
            <h2 className="text-xl font-bold text-destructive">Destroying All Data</h2>
            <div className="space-y-2 text-sm text-muted-foreground">
              <div className="flex items-center justify-center space-x-2">
                <div className="w-2 h-2 bg-destructive rounded-full animate-pulse"></div>
                <span>🔥 Wiping cryptographic keys...</span>
              </div>
              <div className="flex items-center justify-center space-x-2">
                <div className="w-2 h-2 bg-destructive rounded-full animate-pulse"></div>
                <span>🗑️ Clearing memory state...</span>
              </div>
              <div className="flex items-center justify-center space-x-2">
                <div className="w-2 h-2 bg-destructive rounded-full animate-pulse"></div>
                <span>🔐 Destroying authentication tokens...</span>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md border-destructive" data-testid="panic-modal">
        <DialogHeader className="bg-destructive/10 -mx-6 -mt-6 px-6 py-4 border-b border-destructive/20">
          <div className="flex items-center space-x-2">
            <svg className="w-6 h-6 text-destructive" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"/>
            </svg>
            <DialogTitle className="text-destructive">Panic Mode Activated</DialogTitle>
          </div>
          <p className="text-sm text-destructive/80">This action cannot be undone</p>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Destruction Warning */}
          <div className="bg-destructive/5 border border-destructive/20 rounded-lg p-4">
            <h3 className="font-medium text-destructive mb-2">
              The following will be permanently destroyed:
            </h3>
            <ul className="text-sm text-destructive/80 space-y-1">
              <li>• All community messages and posts</li>
              <li>• All cryptographic keys and sessions</li>
              <li>• All temporary media and files</li>
              <li>• All community membership data</li>
              <li>• Application state and authentication</li>
            </ul>
          </div>

          {/* Security Notice */}
          <div className="bg-warning/10 border border-warning/20 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <svg className="w-4 h-4 text-warning mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"/>
              </svg>
              <div className="text-xs text-warning">
                <div className="font-medium mb-1">Security Notice</div>
                <div>You will be immediately logged out and all traces will be removed from memory.</div>
              </div>
            </div>
          </div>

          {/* Confirmation Input */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Type "DESTROY" to confirm:</label>
            <Input
              type="text"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder="Type DESTROY here..."
              className="font-mono border-destructive focus:ring-destructive"
              data-testid="panic-confirmation-input"
            />
          </div>
        </div>

        <div className="flex justify-between pt-4 border-t border-border">
          <Button 
            variant="ghost" 
            onClick={onClose}
            disabled={panicMutation.isPending}
            data-testid="cancel-panic-button"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleExecutePanic}
            disabled={confirmation !== "DESTROY" || panicMutation.isPending}
            data-testid="execute-panic-button"
          >
            {panicMutation.isPending ? 'DESTROYING...' : 'DESTROY ALL DATA'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
