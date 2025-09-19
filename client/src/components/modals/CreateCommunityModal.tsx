import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";

const createCommunitySchema = z.object({
  name: z.string().trim().min(1, "Community name is required").max(100),
  description: z.string().trim().optional().or(z.literal("")),
  maxMembers: z.coerce.number().int().min(5).max(500),
  securityLevel: z.enum(["standard", "high", "maximum"]),
});

type CreateCommunityFormData = z.infer<typeof createCommunitySchema>;

interface CreateCommunityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CreateCommunityModal({ isOpen, onClose }: CreateCommunityModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<CreateCommunityFormData>({
    resolver: zodResolver(createCommunitySchema),
    defaultValues: {
      name: "",
      description: "",
      maxMembers: 100,
      securityLevel: "high",
    },
  });

  const createCommunityMutation = useMutation({
    mutationFn: async (data: CreateCommunityFormData) => {
      const response = await apiRequest("POST", "/api/communities", data);
      return response.json();
    },
    onSuccess: (community) => {
      toast({
        title: "Community Created",
        description: `"${community.name}" has been created successfully with ${community.securityLevel} security.`,
      });
      
      // Invalidate communities query to refresh the list
      queryClient.invalidateQueries({ queryKey: ["/api/communities"] });
      
      // Reset form and close modal
      form.reset();
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Creation Failed",
        description: error.message || "Failed to create community. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: CreateCommunityFormData) => {
    createCommunityMutation.mutate(data);
  };

  const handleCancel = () => {
    form.reset();
    onClose();
  };

  const getSecurityBadgeColor = (level: string) => {
    switch (level) {
      case "maximum": return "bg-red-500/20 text-red-400 border-red-500/30";
      case "high": return "bg-orange-500/20 text-orange-400 border-orange-500/30";
      case "standard": return "bg-green-500/20 text-green-400 border-green-500/30";
      default: return "bg-muted text-muted-foreground";
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-primary" fill="currentColor" viewBox="0 0 20 20">
                <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z"/>
              </svg>
            </div>
            <span>Create Community</span>
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {/* Community Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Community Name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      placeholder="Enter community name..."
                      data-testid="community-name-input"
                      className="bg-background"
                    />
                  </FormControl>
                  <FormDescription className="text-xs text-muted-foreground">
                    Choose a unique name for your community (1-100 characters)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      placeholder="Describe your community's purpose..."
                      data-testid="community-description-input"
                      className="bg-background resize-none"
                      rows={3}
                    />
                  </FormControl>
                  <FormDescription className="text-xs text-muted-foreground">
                    Help others understand what your community is about
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Max Members */}
            <FormField
              control={form.control}
              name="maxMembers"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Maximum Members</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      min={5}
                      max={500}
                      value={field.value ?? 100}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                      data-testid="community-max-members-input"
                      className="bg-background"
                    />
                  </FormControl>
                  <FormDescription className="text-xs text-muted-foreground">
                    Set the member limit for your community (5-500 members)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Security Level */}
            <FormField
              control={form.control}
              name="securityLevel"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Security Level</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="community-security-select" className="bg-background">
                        <SelectValue placeholder="Select security level" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="standard" data-testid="security-standard">
                        <div className="flex items-center space-x-2">
                          <Badge className={getSecurityBadgeColor("standard")}>Standard</Badge>
                          <span className="text-sm">Basic encryption</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="high" data-testid="security-high">
                        <div className="flex items-center space-x-2">
                          <Badge className={getSecurityBadgeColor("high")}>High</Badge>
                          <span className="text-sm">Enhanced security</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="maximum" data-testid="security-maximum">
                        <div className="flex items-center space-x-2">
                          <Badge className={getSecurityBadgeColor("maximum")}>Maximum</Badge>
                          <span className="text-sm">Military-grade</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription className="text-xs text-muted-foreground">
                    Higher security levels provide better protection but may impact performance
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Security Features Info */}
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
              <div className="flex items-center space-x-2 mb-2">
                <svg className="w-4 h-4 text-primary" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                <span className="text-sm font-medium text-primary">Signal Protocol Security</span>
              </div>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• End-to-end encryption for all messages</li>
                <li>• Zero-knowledge server architecture</li>
                <li>• Ephemeral messaging with auto-deletion</li>
                <li>• Metadata scrubbing and traffic analysis protection</li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                disabled={createCommunityMutation.isPending}
                data-testid="community-cancel-button"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createCommunityMutation.isPending}
                data-testid="community-create-submit-button"
                className="flex-1"
              >
                {createCommunityMutation.isPending ? "Creating..." : "Create Community"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}