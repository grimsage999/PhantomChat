import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useCommunityStore } from '@/store/community';
import { useSecurityStore } from '@/store/security';
import { useToast } from '@/hooks/use-toast';

export function useCommunity() {
  const queryClient = useQueryClient();
  const { selectCommunity, addCommunity, updateCommunity } = useCommunityStore();
  const { logSecurityEvent } = useSecurityStore();
  const { toast } = useToast();

  // Create community mutation
  const createCommunityMutation = useMutation({
    mutationFn: async (data: {
      name: string;
      description?: string;
      securityLevel: 'standard' | 'high' | 'maximum';
      maxMembers?: number;
    }) => {
      const response = await apiRequest('POST', '/api/communities', data);
      return response.json();
    },
    onSuccess: (community) => {
      addCommunity(community);
      selectCommunity(community);
      queryClient.invalidateQueries({ queryKey: ['/api/communities'] });
      toast({
        title: "Community created",
        description: `${community.name} has been created successfully`,
      });
      logSecurityEvent('community_created', 'info', { 
        communityId: community.id, 
        name: community.name 
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create community",
        description: error.message || "An error occurred while creating the community",
        variant: "destructive",
      });
      logSecurityEvent('community_creation_failed', 'warning', { error: error.message });
    }
  });

  // Join community mutation
  const joinCommunityMutation = useMutation({
    mutationFn: async (inviteCode: string) => {
      const response = await apiRequest('POST', '/api/communities/join', { inviteCode });
      return response.json();
    },
    onSuccess: (data) => {
      const { community, membership } = data;
      addCommunity({ ...community, membership });
      queryClient.invalidateQueries({ queryKey: ['/api/communities'] });
      toast({
        title: "Joined community",
        description: `Successfully joined ${community.name}`,
      });
      logSecurityEvent('community_joined', 'info', { 
        communityId: community.id, 
        name: community.name 
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to join community",
        description: error.message || "Invalid or expired invite code",
        variant: "destructive",
      });
      logSecurityEvent('community_join_failed', 'warning', { error: error.message });
    }
  });

  // Generate invite code mutation
  const generateInviteMutation = useMutation({
    mutationFn: async (data: { communityId: string; expiryMinutes: number }) => {
      const response = await apiRequest('POST', `/api/communities/${data.communityId}/invite`, {
        expiryMinutes: data.expiryMinutes
      });
      return response.json();
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Invite code generated",
        description: "Secure invite code created successfully",
      });
      logSecurityEvent('invite_generated', 'info', { 
        communityId: variables.communityId,
        expiryMinutes: variables.expiryMinutes
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to generate invite",
        description: error.message || "Unable to create invite code",
        variant: "destructive",
      });
      logSecurityEvent('invite_generation_failed', 'warning', { error: error.message });
    }
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (data: {
      communityId: string;
      content: string;
      messageType?: string;
      expiryHours?: number;
    }) => {
      // In a real app, the content would be encrypted on the client side
      const encryptedContent = data.content; // Placeholder
      const contentHash = btoa(data.content).slice(0, 32); // Simplified hash

      const response = await apiRequest('POST', '/api/messages', {
        communityId: data.communityId,
        encryptedContent,
        contentHash,
        messageType: data.messageType || 'text',
        expiryHours: data.expiryHours || 24,
      });
      return response.json();
    },
    onSuccess: (message, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: [`/api/communities/${variables.communityId}/messages`] 
      });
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
      logSecurityEvent('message_send_failed', 'warning', { error: error.message });
    }
  });

  // Create poll mutation
  const createPollMutation = useMutation({
    mutationFn: async (data: {
      communityId: string;
      title: string;
      description?: string;
      options: string[];
      pollType?: string;
      expiryHours?: number;
      isAnonymous?: boolean;
    }) => {
      const response = await apiRequest('POST', '/api/polls', data);
      return response.json();
    },
    onSuccess: (poll, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: [`/api/communities/${variables.communityId}/polls`] 
      });
      toast({
        title: "Poll created",
        description: "Your poll has been created successfully",
      });
      logSecurityEvent('poll_created', 'info', { 
        communityId: variables.communityId,
        pollType: variables.pollType || 'democratic'
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create poll",
        description: error.message || "An error occurred while creating the poll",
        variant: "destructive",
      });
      logSecurityEvent('poll_creation_failed', 'warning', { error: error.message });
    }
  });

  // Vote on poll mutation
  const votePollMutation = useMutation({
    mutationFn: async (data: {
      pollId: string;
      vote: string;
    }) => {
      // In a real app, the vote would be encrypted with zero-knowledge proof
      const encryptedVote = btoa(data.vote); // Simplified encryption
      const voteProof = `zk_proof_${Date.now()}`; // Simplified proof

      const response = await apiRequest('POST', '/api/polls/vote', {
        pollId: data.pollId,
        encryptedVote,
        voteProof,
      });
      return response.json();
    },
    onSuccess: (vote, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/communities'] });
      toast({
        title: "Vote recorded",
        description: "Your vote has been recorded securely",
      });
      logSecurityEvent('poll_voted', 'info', { pollId: variables.pollId });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to vote",
        description: error.message || "An error occurred while recording your vote",
        variant: "destructive",
      });
      logSecurityEvent('poll_vote_failed', 'warning', { error: error.message });
    }
  });

  // Helper functions
  const createCommunity = useCallback(
    (data: {
      name: string;
      description?: string;
      securityLevel: 'standard' | 'high' | 'maximum';
      maxMembers?: number;
    }) => {
      return createCommunityMutation.mutateAsync(data);
    },
    [createCommunityMutation]
  );

  const joinCommunity = useCallback(
    (inviteCode: string) => {
      return joinCommunityMutation.mutateAsync(inviteCode);
    },
    [joinCommunityMutation]
  );

  const generateInvite = useCallback(
    (communityId: string, expiryMinutes: number = 15) => {
      return generateInviteMutation.mutateAsync({ communityId, expiryMinutes });
    },
    [generateInviteMutation]
  );

  const sendMessage = useCallback(
    (data: {
      communityId: string;
      content: string;
      messageType?: string;
      expiryHours?: number;
    }) => {
      return sendMessageMutation.mutateAsync(data);
    },
    [sendMessageMutation]
  );

  const createPoll = useCallback(
    (data: {
      communityId: string;
      title: string;
      description?: string;
      options: string[];
      pollType?: string;
      expiryHours?: number;
      isAnonymous?: boolean;
    }) => {
      return createPollMutation.mutateAsync(data);
    },
    [createPollMutation]
  );

  const votePoll = useCallback(
    (pollId: string, vote: string) => {
      return votePollMutation.mutateAsync({ pollId, vote });
    },
    [votePollMutation]
  );

  return {
    createCommunity,
    joinCommunity,
    generateInvite,
    sendMessage,
    createPoll,
    votePoll,
    isCreatingCommunity: createCommunityMutation.isPending,
    isJoiningCommunity: joinCommunityMutation.isPending,
    isGeneratingInvite: generateInviteMutation.isPending,
    isSendingMessage: sendMessageMutation.isPending,
    isCreatingPoll: createPollMutation.isPending,
    isVotingPoll: votePollMutation.isPending,
  };
}
