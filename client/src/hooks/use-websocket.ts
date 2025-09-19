import { useEffect, useRef, useState } from 'react';
import { wsManager, type WebSocketEventHandler } from '@/lib/websocket';
import { useAuthStore } from '@/store/auth';
import { useCommunityStore } from '@/store/community';
import { useSecurityStore } from '@/store/security';

export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const { user, token } = useAuthStore();
  const { addMessage, updatePoll, setCommunityMembers } = useCommunityStore();
  const { logSecurityEvent } = useSecurityStore();
  const handlersSetup = useRef(false);

  // Setup event handlers
  useEffect(() => {
    if (handlersSetup.current) return;
    handlersSetup.current = true;

    const handlers: Record<string, WebSocketEventHandler> = {
      connection_status: (data: { connected: boolean }) => {
        setIsConnected(data.connected);
        if (data.connected) {
          setConnectionError(null);
        }
      },

      connected: (data: any) => {
        console.log('🔗 WebSocket connection established:', data);
        logSecurityEvent('websocket_connected', 'info', data);
      },

      communities_loaded: (data: { communities: any[] }) => {
        console.log('📂 Communities loaded via WebSocket:', data.communities.length);
      },

      community_joined: (data: { communityId: string; messages: any[]; memberCount: number }) => {
        console.log('🏠 Joined community:', data.communityId);
        // Update community data in store
        setCommunityMembers(data.communityId, data.memberCount);
      },

      community_left: (data: { communityId: string }) => {
        console.log('🚪 Left community:', data.communityId);
      },

      new_message: (data: { message: any }) => {
        console.log('💬 New message received:', data.message);
        addMessage(data.message);
      },

      new_poll: (data: { poll: any }) => {
        console.log('📊 New poll created:', data.poll);
        // Handle new poll in community store
      },

      poll_updated: (data: { pollId: string; results: any }) => {
        console.log('📊 Poll updated:', data.pollId);
        updatePoll(data.pollId, data.results);
      },

      member_online: (data: { userId: string; username: string; role: string }) => {
        console.log('👤 Member came online:', data.username);
      },

      member_offline: (data: { userId: string }) => {
        console.log('👤 Member went offline:', data.userId);
      },

      user_typing: (data: { userId: string; username: string; timestamp: number }) => {
        console.log('✏️ User typing:', data.username);
        // Handle typing indicator
      },

      user_stopped_typing: (data: { userId: string }) => {
        console.log('✏️ User stopped typing:', data.userId);
        // Clear typing indicator
      },

      keys_rotated: (data: { communityId: string; timestamp: number; initiatedBy: string }) => {
        console.log('🔄 Community keys rotated:', data.communityId);
        logSecurityEvent('community_keys_rotated', 'info', data);
      },

      error: (data: { error: string; timestamp: number }) => {
        console.error('❌ WebSocket error:', data.error);
        setConnectionError(data.error);
        logSecurityEvent('websocket_error', 'warning', data);
      }
    };

    // Register all handlers
    Object.entries(handlers).forEach(([event, handler]) => {
      wsManager.on(event, handler);
    });

    // Cleanup function
    return () => {
      Object.entries(handlers).forEach(([event, handler]) => {
        wsManager.off(event, handler);
      });
    };
  }, [addMessage, updatePoll, setCommunityMembers, logSecurityEvent]);

  // Connect when user is authenticated
  useEffect(() => {
    if (user && token) {
      console.log('🔌 Connecting WebSocket...');
      wsManager.connect(token).catch(error => {
        console.error('WebSocket connection failed:', error);
        setConnectionError('Failed to connect');
        logSecurityEvent('websocket_connection_failed', 'warning', { error: error.message });
      });
    } else {
      console.log('🔌 Disconnecting WebSocket...');
      wsManager.disconnect();
      setIsConnected(false);
    }

    return () => {
      if (!user) {
        wsManager.disconnect();
      }
    };
  }, [user, token, logSecurityEvent]);

  // Send message function
  const sendMessage = async (communityId: string, content: string, messageType = 'text', expiryHours = 24) => {
    if (!isConnected) {
      throw new Error('WebSocket not connected');
    }

    try {
      await wsManager.sendMessage(communityId, content, messageType, expiryHours);
    } catch (error) {
      console.error('Failed to send message:', error);
      throw error;
    }
  };

  // Join community function
  const joinCommunity = (communityId: string, inviteCode?: string) => {
    if (!isConnected) {
      throw new Error('WebSocket not connected');
    }
    wsManager.joinCommunity(communityId, inviteCode);
  };

  // Leave community function
  const leaveCommunity = (communityId: string) => {
    if (!isConnected) {
      throw new Error('WebSocket not connected');
    }
    wsManager.leaveCommunity(communityId);
  };

  // Create poll function
  const createPoll = (
    communityId: string,
    title: string,
    description: string,
    options: string[],
    pollType = 'democratic',
    expiryHours = 48,
    isAnonymous = false
  ) => {
    if (!isConnected) {
      throw new Error('WebSocket not connected');
    }
    wsManager.createPoll(communityId, title, description, options, pollType, expiryHours, isAnonymous);
  };

  // Vote on poll function
  const votePoll = (pollId: string, vote: string) => {
    if (!isConnected) {
      throw new Error('WebSocket not connected');
    }
    wsManager.votePoll(pollId, vote);
  };

  // Typing indicators
  const startTyping = (communityId: string) => {
    if (isConnected) {
      wsManager.startTyping(communityId);
    }
  };

  const stopTyping = (communityId: string) => {
    if (isConnected) {
      wsManager.stopTyping(communityId);
    }
  };

  // Key rotation
  const requestKeyRotation = (communityId: string) => {
    if (!isConnected) {
      throw new Error('WebSocket not connected');
    }
    wsManager.requestKeyRotation(communityId);
  };

  // Ping for keepalive
  const ping = () => {
    if (isConnected) {
      wsManager.ping();
    }
  };

  return {
    isConnected,
    connectionError,
    sendMessage,
    joinCommunity,
    leaveCommunity,
    createPoll,
    votePoll,
    startTyping,
    stopTyping,
    requestKeyRotation,
    ping
  };
}
