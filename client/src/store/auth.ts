import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiRequest } from '@/lib/queryClient';
import { secureStorage } from '@/lib/storage';
import { cryptoManager } from '@/lib/crypto';

interface User {
  id: string;
  username: string;
  publicKey: string;
  // Note: crypto keys are stored separately in cryptoManager/secureStorage
  // Only basic user info is persisted in Zustand
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isHydrated: boolean;
  lastAuthTime: number | null;
}

interface AuthActions {
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
  initializeAuth: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  updateUserKeys: (keys: any) => Promise<void>;
}

export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      isHydrated: false,
      lastAuthTime: null,

      // Actions
      login: async (username: string, password: string) => {
        set({ isLoading: true });
        
        try {
          const response = await apiRequest('POST', '/api/auth/login', {
            username,
            password,
          });
          
          const data = await response.json();
          const { user, token } = data;
          
          // Store session securely
          await secureStorage.setUserSession(token, user);
          
          set({
            user,
            token,
            isAuthenticated: true,
            isHydrated: true,
            lastAuthTime: Date.now(),
            isLoading: false,
          });
          
          console.log('🔐 User authenticated successfully');
        } catch (error: any) {
          set({ isLoading: false });
          console.error('Authentication failed:', error);
          throw new Error(error.message || 'Login failed');
        }
      },

      register: async (username: string, password: string) => {
        set({ isLoading: true });
        
        try {
          // Generate user crypto keys
          const userKeys = await cryptoManager.generateUserKeys();
          
          const response = await apiRequest('POST', '/api/auth/register', {
            username,
            password,
            publicKey: userKeys.publicKey,
            privateKeyEncrypted: userKeys.privateKey, // In real app, this would be encrypted
            identityKeys: {},
            preKeys: {},
            signedPreKey: {},
          });
          
          const data = await response.json();
          const { user, token } = data;
          
          // Store session securely
          await secureStorage.setUserSession(token, user);
          
          set({
            user,
            token,
            isAuthenticated: true,
            isHydrated: true,
            lastAuthTime: Date.now(),
            isLoading: false,
          });
          
          console.log('🔐 User registered and authenticated successfully');
        } catch (error: any) {
          set({ isLoading: false });
          console.error('Registration failed:', error);
          throw new Error(error.message || 'Registration failed');
        }
      },

      logout: () => {
        // Clear secure storage
        secureStorage.clearUserSession();
        
        // Clear crypto keys
        cryptoManager.clearAllKeys();
        
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isHydrated: true,
          lastAuthTime: null,
        });
        
        console.log('🔓 User logged out');
      },

      initializeAuth: async () => {
        try {
          // For demo purposes, use a mock session if no real session exists
          const session = await secureStorage.getUserSession();
          
          if (session && session.token && session.user) {
            // Verify token is still valid
            try {
              const response = await fetch('/api/auth/verify', {
                headers: {
                  'Authorization': `Bearer ${session.token}`,
                },
              });
              
              if (response.ok) {
                set({
                  user: session.user,
                  token: session.token,
                  isAuthenticated: true,
                  isHydrated: true,
                  lastAuthTime: Date.now(),
                });
                console.log('🔐 Session restored successfully');
                return;
              } else {
                // Token invalid, clear session
                await secureStorage.clearUserSession();
              }
            } catch (error) {
              console.error('Token verification failed:', error);
              await secureStorage.clearUserSession();
            }
          }
          
          // For MVP testing: Create demo session if no valid session exists
          const demoUser = {
            id: 'demo_user_123',
            username: 'demo_user',
            publicKey: 'demo_public_key_' + Date.now(),
          };
          
          const demoToken = 'demo_token_' + Date.now();
          
          // Store demo session
          await secureStorage.setUserSession(demoToken, demoUser);
          
          set({
            user: demoUser,
            token: demoToken,
            isAuthenticated: true,
            isHydrated: true,
            lastAuthTime: Date.now(),
          });
          
          console.log('🔐 Demo session initialized for MVP testing');
        } catch (error) {
          console.error('Auth initialization failed:', error);
          // Even if storage fails, mark as hydrated to allow UI to function
          set({ isHydrated: true });
        }
      },

      refreshAuth: async () => {
        const { token } = get();
        if (!token) return;
        
        try {
          const response = await apiRequest('POST', '/api/auth/refresh', {});
          const data = await response.json();
          
          if (data.token) {
            const { user } = get();
            await secureStorage.setUserSession(data.token, user);
            
            set({
              token: data.token,
              lastAuthTime: Date.now(),
            });
          }
        } catch (error) {
          console.error('Token refresh failed:', error);
          // If refresh fails, logout user
          get().logout();
        }
      },

      updateUserKeys: async (keys: any) => {
        const { user, token } = get();
        if (!user || !token) return;
        
        try {
          await apiRequest('PUT', '/api/auth/keys', keys);
          
          set({
            user: {
              ...user,
              identityKeys: keys.identityKeys,
              preKeys: keys.preKeys,
              signedPreKey: keys.signedPreKey,
            },
          });
          
          console.log('🔑 User keys updated successfully');
        } catch (error) {
          console.error('Failed to update user keys:', error);
          throw error;
        }
      },
    }),
    {
      name: 'phantom-auth-store',
      partialize: (state) => ({
        user: state.user ? {
          id: state.user.id,
          username: state.user.username,
          publicKey: state.user.publicKey,
        } : null,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
        isHydrated: state.isHydrated,
        lastAuthTime: state.lastAuthTime,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isHydrated = true;
          console.log('🔐 Auth store rehydrated');
        }
      },
      version: 1,
      migrate: (persistedState: any, version: number) => {
        // Clear any old incompatible state
        if (version === 0) {
          console.log('🔄 Clearing old auth state for compatibility');
          return {
            user: null,
            token: null,
            isAuthenticated: false,
            isHydrated: false,
            lastAuthTime: null,
          };
        }
        return persistedState;
      },
    }
  )
);
