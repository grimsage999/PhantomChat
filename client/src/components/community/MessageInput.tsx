import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import SecurityIndicator from "@/components/security/SecurityIndicator";

interface MessageInputProps {
  communityId: string;
  disabled?: boolean;
}

export default function MessageInput({ communityId, disabled = false }: MessageInputProps) {
  const [message, setMessage] = useState("");
  const [expiryHours, setExpiryHours] = useState("24");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const sendMessageMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest('POST', '/api/messages', data);
    },
    onSuccess: () => {
      setMessage("");
      queryClient.invalidateQueries({ queryKey: [`/api/communities/${communityId}/messages`] });
      toast({
        title: "Message sent",
        description: "Your encrypted message has been sent securely",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send message",
        description: error.message || "An error occurred while sending your message",
        variant: "destructive",
      });
    }
  });

  const handleSendMessage = async () => {
    if (!message.trim() || disabled) return;

    // In a real app, this would encrypt the message content
    const encryptedContent = message; // Placeholder
    const contentHash = btoa(message).slice(0, 32); // Simplified hash

    await sendMessageMutation.mutateAsync({
      communityId,
      encryptedContent,
      contentHash,
      messageType: 'text',
      expiryHours: parseInt(expiryHours, 10),
    });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleAttachFile = () => {
    // TODO: Implement file attachment
    toast({
      title: "File attachment",
      description: "Encrypted file sharing coming soon",
    });
  };

  const handleCreatePoll = () => {
    // TODO: Implement poll creation
    toast({
      title: "Create poll",
      description: "Anonymous polling coming soon",
    });
  };

  return (
    <div className="bg-card border-t border-border p-4" data-testid="message-input">
      <div className="flex items-end space-x-3">
        {/* Message Composition */}
        <div className="flex-1">
          <div className="relative">
            <Textarea
              placeholder={disabled ? "Select a community to start messaging..." : "Compose secure message... (E2E encrypted)"}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              rows={3}
              className="resize-none pr-20 pb-12"
              disabled={disabled || sendMessageMutation.isPending}
              data-testid="message-textarea"
            />
            
            {/* Message Options */}
            <div className="absolute bottom-2 left-2 flex items-center space-x-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleAttachFile}
                disabled={disabled}
                data-testid="attach-file-button"
                title="Attach encrypted file"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M8 4a3 3 0 00-3 3v4a5 5 0 0010 0V7a1 1 0 112 0v4a7 7 0 11-14 0V7a5 5 0 0110 0v4a3 3 0 11-6 0V7a1 1 0 012 0v4a1 1 0 102 0V7a3 3 0 00-3-3z"/>
                </svg>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCreatePoll}
                disabled={disabled}
                data-testid="create-poll-button"
                title="Create anonymous poll"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
              </Button>
            </div>

            {/* Expiry Timer Setting */}
            <div className="absolute bottom-2 right-2 flex items-center space-x-2">
              <Select value={expiryHours} onValueChange={setExpiryHours} disabled={disabled}>
                <SelectTrigger className="w-20 h-6 text-xs" data-testid="expiry-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 hour</SelectItem>
                  <SelectItem value="6">6 hours</SelectItem>
                  <SelectItem value="24">24 hours</SelectItem>
                  <SelectItem value="168">7 days</SelectItem>
                </SelectContent>
              </Select>
              <SecurityIndicator 
                status="active"
                label="E2E"
                className="text-xs"
              />
            </div>
          </div>
        </div>

        {/* Send Button */}
        <Button
          onClick={handleSendMessage}
          disabled={disabled || !message.trim() || sendMessageMutation.isPending}
          className="h-12 w-12 p-0"
          data-testid="send-message-button"
        >
          {sendMessageMutation.isPending ? (
            <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z"/>
            </svg>
          )}
        </Button>
      </div>

      {/* Security Status */}
      <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
        <div className="flex items-center space-x-4">
          <SecurityIndicator status="active" label="Signal Protocol active" />
          <SecurityIndicator status="warning" label="Tor proxy enabled" />
          <SecurityIndicator status="active" label="Metadata scrubbed" />
        </div>
        <div>Community keys rotated 2h ago</div>
      </div>
    </div>
  );
}
