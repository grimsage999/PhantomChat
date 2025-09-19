import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiRequest } from '@/lib/queryClient';
import { secureStorage } from '@/lib/storage';
import { cryptoManager } from '@/lib/crypto';

interface User {
  id: string;
  username: string;
  publicKey: string;
  identityKeys?: any;
  preKeys?: any;
  signedPreKey?: any;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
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
          lastAuthTime: null,
        });
        
        console.log('🔓 User logged out');
      },

      initializeAuth: async () => {
        try {
          // Try to restore session from secure storage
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
                  lastAuthTime: Date.now(),
                });
                console.log('🔐 Session restored successfully');
              } else {
                // Token invalid, clear session
                await secureStorage.clearUserSession();
              }
            } catch (error) {
              console.error('Token verification failed:', error);
              await secureStorage.clearUserSession();
            }
          }
        } catch (error) {
          console.error('Auth initialization failed:', error);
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
      storage: {
        getItem: async (name: string) => {
          try {
            const session = await secureStorage.getUserSession();
            return session ? JSON.stringify(session) : null;
          } catch {
            return null;
          }
        },
        setItem: async (name: string, value: string) => {
          try {
            const data = JSON.parse(value);
            if (data.token && data.user) {
              await secureStorage.setUserSession(data.token, data.user);
            }
          } catch (error) {
            console.error('Failed to persist auth state:', error);
          }
        },
        removeItem: async (name: string) => {
          await secureStorage.clearUserSession();
        },
      },
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
        lastAuthTime: state.lastAuthTime,
      }),
    }
  )
);
