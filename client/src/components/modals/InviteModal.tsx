import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface InviteModalProps {
  community: {
    id: string;
    name: string;
  };
  onClose: () => void;
}

export default function InviteModal({ community, onClose }: InviteModalProps) {
  const [expiryMinutes, setExpiryMinutes] = useState("15");
  const [initialRole, setInitialRole] = useState("observer");
  const [inviteCode, setInviteCode] = useState<string>("");
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const { toast } = useToast();

  // Generate invite code mutation
  const generateInviteMutation = useMutation({
    mutationFn: async (data: { expiryMinutes: number }) => {
      const response = await apiRequest('POST', `/api/communities/${community.id}/invite`, data);
      return response.json();
    },
    onSuccess: (data) => {
      setInviteCode(data.inviteCode);
      setTimeRemaining(parseInt(expiryMinutes, 10) * 60); // Convert to seconds
      toast({
        title: "Invite code generated",
        description: "Secure invite code created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to generate invite",
        description: error.message || "Unable to create invite code",
        variant: "destructive",
      });
    }
  });

  // Countdown timer
  useEffect(() => {
    if (timeRemaining > 0) {
      const timer = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            setInviteCode("");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [timeRemaining]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const handleGenerateInvite = () => {
    generateInviteMutation.mutate({
      expiryMinutes: parseInt(expiryMinutes, 10)
    });
  };

  const handleCopyInvite = async () => {
    if (!inviteCode) return;
    
    try {
      await navigator.clipboard.writeText(inviteCode);
      toast({
        title: "Copied to clipboard",
        description: "Invite code copied securely",
      });
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Unable to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleShareInvite = () => {
    // TODO: Implement secure sharing mechanism
    toast({
      title: "Secure sharing",
      description: "Secure sharing options coming soon",
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md" data-testid="invite-modal">
        <DialogHeader>
          <DialogTitle>Generate Invite Code</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Create time-limited invitation for {community.name}
          </p>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Invite Settings */}
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium block mb-2">Expiration Time</label>
              <Select value={expiryMinutes} onValueChange={setExpiryMinutes} disabled={!!inviteCode}>
                <SelectTrigger data-testid="expiry-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 minute</SelectItem>
                  <SelectItem value="5">5 minutes</SelectItem>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="60">1 hour</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium block mb-2">Initial Role</label>
              <Select value={initialRole} onValueChange={setInitialRole} disabled={!!inviteCode}>
                <SelectTrigger data-testid="role-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="observer">Observer (read-only)</SelectItem>
                  <SelectItem value="contributor">Contributor (can post)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Generated Invite Code */}
          {inviteCode && (
            <div className="bg-secondary/50 rounded-lg p-4 border border-border">
              <div className="text-sm font-medium mb-2">Secure Invite Code</div>
              <div className="font-mono text-sm bg-input rounded px-3 py-2 border border-border break-all">
                {inviteCode}
              </div>
              <div className="flex items-center justify-between mt-3">
                <div className="text-xs text-muted-foreground">
                  Expires in: 
                  <span className={`ml-1 font-mono ${timeRemaining <= 60 ? 'text-destructive countdown-pulse' : 'text-warning'}`}>
                    {formatTime(timeRemaining)}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyInvite}
                  data-testid="copy-invite-button"
                >
                  Copy Code
                </Button>
              </div>
            </div>
          )}

          {/* Security Notice */}
          <div className="bg-warning/10 border border-warning/20 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <svg className="w-4 h-4 text-warning mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"/>
              </svg>
              <div className="text-xs">
                <div className="font-medium text-warning mb-1">Security Reminder</div>
                <div className="text-warning/80">
                  Only share with trusted contacts. Code expires automatically and cannot be recovered.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-between pt-4 border-t border-border">
          <Button variant="ghost" onClick={onClose} data-testid="cancel-invite-button">
            Cancel
          </Button>
          <div className="space-x-2">
            {inviteCode ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setInviteCode("");
                    setTimeRemaining(0);
                  }}
                  data-testid="generate-new-invite-button"
                >
                  Generate New
                </Button>
                <Button
                  onClick={handleShareInvite}
                  data-testid="share-invite-button"
                >
                  Share Securely
                </Button>
              </>
            ) : (
              <Button
                onClick={handleGenerateInvite}
                disabled={generateInviteMutation.isPending}
                data-testid="generate-invite-button"
              >
                {generateInviteMutation.isPending ? 'Generating...' : 'Generate Invite'}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
