import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { secureStorage } from '@/lib/storage';

interface Community {
  id: string;
  name: string;
  description?: string;
  securityLevel: 'standard' | 'high' | 'maximum';
  memberCount: number;
  maxMembers: number;
  createdAt: string;
  isActive: boolean;
  membership?: {
    role: string;
    permissions: string[];
    joinedAt: string;
  };
  newMessages?: number;
  expiryTime?: string;
}

interface Message {
  id: string;
  communityId: string;
  authorId: string;
  author: {
    id: string;
    username: string;
  };
  encryptedContent: string;
  decryptedContent?: string;
  contentHash: string;
  messageType: string;
  createdAt: string;
  expiresAt: string;
  reactions: Record<string, number>;
  replyToId?: string;
}

interface Poll {
  id: string;
  communityId: string;
  title: string;
  description?: string;
  options: string[];
  pollType: string;
  votingResults: any;
  quorumRequired: number;
  expiresAt: string;
  createdAt: string;
  isActive: boolean;
  isAnonymous: boolean;
}

interface CommunityState {
  communities: Community[];
  selectedCommunity: Community | null;
  messages: Record<string, Message[]>; // communityId -> messages
  polls: Record<string, Poll[]>; // communityId -> polls
  onlineMembers: Record<string, string[]>; // communityId -> userIds
  typingUsers: Record<string, { userId: string; username: string; timestamp: number }[]>;
  isLoading: boolean;
}

interface CommunityActions {
  // Communities
  addCommunity: (community: Community) => void;
  updateCommunity: (communityId: string, updates: Partial<Community>) => void;
  removeCommunity: (communityId: string) => void;
  selectCommunity: (community: Community | null) => void;
  setCommunities: (communities: Community[]) => void;
  loadCommunities: () => Promise<void>;

  // Messages
  addMessage: (message: Message) => void;
  updateMessage: (messageId: string, updates: Partial<Message>) => void;
  removeMessage: (messageId: string, communityId: string) => void;
  setMessages: (communityId: string, messages: Message[]) => void;
  addReaction: (messageId: string, reaction: string, userId: string) => void;

  // Polls
  addPoll: (poll: Poll) => void;
  updatePoll: (pollId: string, updates: Partial<Poll>) => void;
  removePoll: (pollId: string, communityId: string) => void;
  setPolls: (communityId: string, polls: Poll[]) => void;

  // Members and presence
  setCommunityMembers: (communityId: string, memberCount: number) => void;
  setOnlineMembers: (communityId: string, userIds: string[]) => void;
  addOnlineMember: (communityId: string, userId: string) => void;
  removeOnlineMember: (communityId: string, userId: string) => void;

  // Typing indicators
  setTypingUser: (communityId: string, userId: string, username: string) => void;
  removeTypingUser: (communityId: string, userId: string) => void;
  clearTypingUsers: (communityId: string) => void;

  // Utility
  setLoading: (loading: boolean) => void;
  clearAll: () => void;
}

export const useCommunityStore = create<CommunityState & CommunityActions>()(
  persist(
    (set, get) => ({
      // Initial state
      communities: [],
      selectedCommunity: null,
      messages: {},
      polls: {},
      onlineMembers: {},
      typingUsers: {},
      isLoading: false,

      // Community actions
      addCommunity: (community) => {
        set((state) => ({
          communities: [...state.communities.filter(c => c.id !== community.id), community]
        }));
      },

      updateCommunity: (communityId, updates) => {
        set((state) => ({
          communities: state.communities.map(c => 
            c.id === communityId ? { ...c, ...updates } : c
          ),
          selectedCommunity: state.selectedCommunity?.id === communityId 
            ? { ...state.selectedCommunity, ...updates }
            : state.selectedCommunity
        }));
      },

      removeCommunity: (communityId) => {
        set((state) => {
          const newMessages = { ...state.messages };
          const newPolls = { ...state.polls };
          const newOnlineMembers = { ...state.onlineMembers };
          const newTypingUsers = { ...state.typingUsers };
          
          delete newMessages[communityId];
          delete newPolls[communityId];
          delete newOnlineMembers[communityId];
          delete newTypingUsers[communityId];
          
          return {
            communities: state.communities.filter(c => c.id !== communityId),
            selectedCommunity: state.selectedCommunity?.id === communityId ? null : state.selectedCommunity,
            messages: newMessages,
            polls: newPolls,
            onlineMembers: newOnlineMembers,
            typingUsers: newTypingUsers,
          };
        });
      },

      selectCommunity: (community) => {
        set({ selectedCommunity: community });
        
        // Store selection in secure storage
        if (community) {
          secureStorage.setCommunityData('selected', community.id);
        }
      },

      setCommunities: (communities) => {
        set({ communities });
      },

      loadCommunities: async () => {
        set({ isLoading: true });
        try {
          // This would typically fetch from API
          // For now, we'll rely on the existing query in the components
          console.log('Loading communities...');
        } catch (error) {
          console.error('Failed to load communities:', error);
        } finally {
          set({ isLoading: false });
        }
      },

      // Message actions
      addMessage: (message) => {
        set((state) => {
          const communityMessages = state.messages[message.communityId] || [];
          const updatedMessages = [...communityMessages, message]
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
          
          return {
            messages: {
              ...state.messages,
              [message.communityId]: updatedMessages
            }
          };
        });
      },

      updateMessage: (messageId, updates) => {
        set((state) => {
          const newMessages = { ...state.messages };
          
          Object.keys(newMessages).forEach(communityId => {
            newMessages[communityId] = newMessages[communityId].map(msg =>
              msg.id === messageId ? { ...msg, ...updates } : msg
            );
          });
          
          return { messages: newMessages };
        });
      },

      removeMessage: (messageId, communityId) => {
        set((state) => ({
          messages: {
            ...state.messages,
            [communityId]: (state.messages[communityId] || []).filter(msg => msg.id !== messageId)
          }
        }));
      },

      setMessages: (communityId, messages) => {
        set((state) => ({
          messages: {
            ...state.messages,
            [communityId]: messages.sort((a, b) => 
              new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            )
          }
        }));
      },

      addReaction: (messageId, reaction, userId) => {
        set((state) => {
          const newMessages = { ...state.messages };
          
          Object.keys(newMessages).forEach(communityId => {
            newMessages[communityId] = newMessages[communityId].map(msg => {
              if (msg.id === messageId) {
                const reactions = { ...msg.reactions };
                reactions[reaction] = (reactions[reaction] || 0) + 1;
                return { ...msg, reactions };
              }
              return msg;
            });
          });
          
          return { messages: newMessages };
        });
      },

      // Poll actions
      addPoll: (poll) => {
        set((state) => {
          const communityPolls = state.polls[poll.communityId] || [];
          const updatedPolls = [...communityPolls, poll]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          
          return {
            polls: {
              ...state.polls,
              [poll.communityId]: updatedPolls
            }
          };
        });
      },

      updatePoll: (pollId, updates) => {
        set((state) => {
          const newPolls = { ...state.polls };
          
          Object.keys(newPolls).forEach(communityId => {
            newPolls[communityId] = newPolls[communityId].map(poll =>
              poll.id === pollId ? { ...poll, ...updates } : poll
            );
          });
          
          return { polls: newPolls };
        });
      },

      removePoll: (pollId, communityId) => {
        set((state) => ({
          polls: {
            ...state.polls,
            [communityId]: (state.polls[communityId] || []).filter(poll => poll.id !== pollId)
          }
        }));
      },

      setPolls: (communityId, polls) => {
        set((state) => ({
          polls: {
            ...state.polls,
            [communityId]: polls.sort((a, b) => 
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            )
          }
        }));
      },

      // Member presence actions
      setCommunityMembers: (communityId, memberCount) => {
        get().updateCommunity(communityId, { memberCount });
      },

      setOnlineMembers: (communityId, userIds) => {
        set((state) => ({
          onlineMembers: {
            ...state.onlineMembers,
            [communityId]: userIds
          }
        }));
      },

      addOnlineMember: (communityId, userId) => {
        set((state) => {
          const currentMembers = state.onlineMembers[communityId] || [];
          if (!currentMembers.includes(userId)) {
            return {
              onlineMembers: {
                ...state.onlineMembers,
                [communityId]: [...currentMembers, userId]
              }
            };
          }
          return state;
        });
      },

      removeOnlineMember: (communityId, userId) => {
        set((state) => ({
          onlineMembers: {
            ...state.onlineMembers,
            [communityId]: (state.onlineMembers[communityId] || []).filter(id => id !== userId)
          }
        }));
      },

      // Typing indicators
      setTypingUser: (communityId, userId, username) => {
        set((state) => {
          const currentTyping = state.typingUsers[communityId] || [];
          const existingIndex = currentTyping.findIndex(u => u.userId === userId);
          
          let updatedTyping;
          if (existingIndex >= 0) {
            updatedTyping = [...currentTyping];
            updatedTyping[existingIndex] = { userId, username, timestamp: Date.now() };
          } else {
            updatedTyping = [...currentTyping, { userId, username, timestamp: Date.now() }];
          }
          
          return {
            typingUsers: {
              ...state.typingUsers,
              [communityId]: updatedTyping
            }
          };
        });
      },

      removeTypingUser: (communityId, userId) => {
        set((state) => ({
          typingUsers: {
            ...state.typingUsers,
            [communityId]: (state.typingUsers[communityId] || []).filter(u => u.userId !== userId)
          }
        }));
      },

      clearTypingUsers: (communityId) => {
        set((state) => ({
          typingUsers: {
            ...state.typingUsers,
            [communityId]: []
          }
        }));
      },

      // Utility actions
      setLoading: (loading) => {
        set({ isLoading: loading });
      },

      clearAll: () => {
        set({
          communities: [],
          selectedCommunity: null,
          messages: {},
          polls: {},
          onlineMembers: {},
          typingUsers: {},
          isLoading: false,
        });
      },
    }),
    {
      name: 'phantom-community-store',
      storage: {
        getItem: async (name: string) => {
          try {
            const data = await secureStorage.get(name);
            return data ? JSON.stringify(data) : null;
          } catch {
            return null;
          }
        },
        setItem: async (name: string, value: string) => {
          try {
            const data = JSON.parse(value);
            await secureStorage.set(name, data, { encrypt: true });
          } catch (error) {
            console.error('Failed to persist community state:', error);
          }
        },
        removeItem: async (name: string) => {
          secureStorage.remove(name);
        },
      },
      partialize: (state) => ({
        communities: state.communities,
        selectedCommunity: state.selectedCommunity,
        // Don't persist messages, polls, and presence data
      }),
    }
  )
);
