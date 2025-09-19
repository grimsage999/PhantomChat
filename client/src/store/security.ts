import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiRequest } from '@/lib/queryClient';
import { secureStorage } from '@/lib/storage';
import { cryptoManager } from '@/lib/crypto';

interface SecurityEvent {
  id: string;
  type: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  timestamp: number;
  // Note: metadata is not persisted to avoid serialization issues
}

interface ThreatAssessment {
  level: 'low' | 'medium' | 'high' | 'critical';
  threats: string[];
  recommendations: string[];
  lastCheck: number;
}

interface SecuritySettings {
  autoKeyRotation: boolean;
  keyRotationInterval: number; // hours
  maxFailedAttempts: number;
  sessionTimeout: number; // minutes
  requireBiometric: boolean;
  enableTorProxy: boolean;
  metadataScrubbingLevel: 'basic' | 'enhanced' | 'maximum';
  emergencyContactsEnabled: boolean;
}

interface SecurityState {
  events: SecurityEvent[];
  isPanicMode: boolean;
  failedAttempts: number;
  lastKeyRotation: number | null;
  threatAssessment: ThreatAssessment | null;
  settings: SecuritySettings;
  isScanning: boolean;
}

interface SecurityActions {
  // Event logging
  logSecurityEvent: (type: string, severity: 'info' | 'warning' | 'critical', metadata?: any) => Promise<void>;
  clearSecurityEvents: () => void;
  getSecurityEvents: () => SecurityEvent[];

  // Panic mode
  activatePanicMode: () => Promise<void>;
  deactivatePanicMode: () => void;

  // Key management
  rotateKeys: (communityId?: string) => Promise<void>;
  scheduleKeyRotation: (communityId: string, hours: number) => void;

  // Threat detection
  checkForThreats: () => Promise<ThreatAssessment>;
  updateThreatAssessment: (assessment: ThreatAssessment) => void;

  // Failed attempts tracking
  incrementFailedAttempts: () => void;
  resetFailedAttempts: () => void;

  // Settings management
  updateSecuritySettings: (settings: Partial<SecuritySettings>) => Promise<void>;
  getSecuritySettings: () => SecuritySettings;

  // System security
  performSecurityScan: () => Promise<void>;
  emergencyWipe: () => Promise<void>;
  
  // Initialization
  initializeSecurity: () => Promise<void>;
}

const defaultSettings: SecuritySettings = {
  autoKeyRotation: true,
  keyRotationInterval: 24, // 24 hours
  maxFailedAttempts: 3,
  sessionTimeout: 60, // 60 minutes
  requireBiometric: false,
  enableTorProxy: false,
  metadataScrubbingLevel: 'enhanced',
  emergencyContactsEnabled: false,
};

export const useSecurityStore = create<SecurityState & SecurityActions>()(
  persist(
    (set, get) => ({
      // Initial state
      events: [],
      isPanicMode: false,
      failedAttempts: 0,
      lastKeyRotation: null,
      threatAssessment: null,
      settings: defaultSettings,
      isScanning: false,

      // Event logging
      logSecurityEvent: async (type, severity, metadata = {}) => {
        const event: SecurityEvent = {
          id: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          type,
          severity,
          message: type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
          timestamp: Date.now(),
        };

        set((state) => ({
          events: [event, ...state.events.slice(0, 99)] // Keep last 100 events
        }));

        // Store critical events separately in secureStorage (not in Zustand persist)
        if (severity === 'critical') {
          try {
            await secureStorage.set(`security_event_${event.id}`, {
              ...event,
              metadata, // Only store metadata in secure storage, not in persist
            }, { encrypt: true });
          } catch (error) {
            console.warn('Failed to store critical event:', error);
          }
        }

        // Send to server if available
        try {
          await apiRequest('POST', '/api/security/events', {
            type,
            severity,
            metadata,
          });
        } catch (error) {
          console.warn('Failed to send security event to server:', error);
        }

        console.log(`🔒 Security Event [${severity.toUpperCase()}]: ${event.message}`, metadata);
      },

      clearSecurityEvents: () => {
        set({ events: [] });
      },

      getSecurityEvents: () => {
        return get().events;
      },

      // Panic mode
      activatePanicMode: async () => {
        const { logSecurityEvent } = get();
        
        set({ isPanicMode: true });
        
        try {
          // Log panic mode activation
          await logSecurityEvent('panic_mode_activated', 'critical', {
            timestamp: Date.now(),
            initiatedBy: 'user'
          });

          // Emergency wipe
          await get().emergencyWipe();
          
          console.log('🚨 PANIC MODE ACTIVATED - All data destroyed');
        } catch (error) {
          console.error('Panic mode execution failed:', error);
          await logSecurityEvent('panic_mode_failed', 'critical', { error: String(error) });
        }
      },

      deactivatePanicMode: () => {
        set({ isPanicMode: false });
      },

      // Key management
      rotateKeys: async (communityId) => {
        const { logSecurityEvent } = get();
        
        try {
          if (communityId) {
            // Rotate community-specific keys
            const rotatedKeys = cryptoManager.rotateCommunityKeys(communityId);
            if (rotatedKeys) {
              await logSecurityEvent('community_keys_rotated', 'info', {
                communityId,
                keyVersion: rotatedKeys.keyVersion
              });
            }
          } else {
            // Rotate user keys
            await cryptoManager.generateUserKeys();
            await logSecurityEvent('user_keys_rotated', 'info');
          }
          
          set({ lastKeyRotation: Date.now() });
          console.log('🔑 Keys rotated successfully');
        } catch (error) {
          console.error('Key rotation failed:', error);
          await logSecurityEvent('key_rotation_failed', 'warning', { 
            communityId, 
            error: String(error) 
          });
          throw error;
        }
      },

      scheduleKeyRotation: (communityId, hours) => {
        setTimeout(() => {
          get().rotateKeys(communityId);
        }, hours * 60 * 60 * 1000);
        
        get().logSecurityEvent('key_rotation_scheduled', 'info', {
          communityId,
          scheduledHours: hours
        });
      },

      // Threat detection
      checkForThreats: async () => {
        const { logSecurityEvent } = get();
        set({ isScanning: true });
        
        try {
          const threats: string[] = [];
          const recommendations: string[] = [];
          let level: 'low' | 'medium' | 'high' | 'critical' = 'low';

          // Check failed login attempts
          const { failedAttempts, settings } = get();
          if (failedAttempts >= settings.maxFailedAttempts) {
            threats.push('Multiple failed authentication attempts detected');
            recommendations.push('Consider enabling additional authentication factors');
            level = 'high';
          }

          // Check key rotation status
          const { lastKeyRotation } = get();
          if (lastKeyRotation && Date.now() - lastKeyRotation > 7 * 24 * 60 * 60 * 1000) {
            threats.push('Cryptographic keys not rotated recently');
            recommendations.push('Rotate community keys immediately');
            if (level === 'low') level = 'medium';
          }

          // Check browser security
          if (!window.isSecureContext) {
            threats.push('Insecure connection detected');
            recommendations.push('Ensure HTTPS connection');
            level = 'critical';
          }

          // Check for developer tools
          if ((window as any).devtools?.open) {
            threats.push('Developer tools detected');
            recommendations.push('Close developer tools for security');
            level = 'high';
          }

          // Check storage quota
          const storageInfo = secureStorage.getStorageInfo();
          if (storageInfo.percentage > 90) {
            threats.push('Storage quota nearly exceeded');
            recommendations.push('Clear old data to prevent storage issues');
            if (level === 'low') level = 'medium';
          }

          const assessment: ThreatAssessment = {
            level,
            threats,
            recommendations,
            lastCheck: Date.now(),
          };

          set({ threatAssessment: assessment, isScanning: false });
          
          await logSecurityEvent('threat_assessment_completed', 'info', {
            threatLevel: level,
            threatsFound: threats.length
          });

          return assessment;
        } catch (error) {
          console.error('Threat assessment failed:', error);
          await logSecurityEvent('threat_assessment_failed', 'warning', { error: String(error) });
          set({ isScanning: false });
          throw error;
        }
      },

      updateThreatAssessment: (assessment) => {
        set({ threatAssessment: assessment });
      },

      // Failed attempts tracking
      incrementFailedAttempts: () => {
        set((state) => ({ failedAttempts: state.failedAttempts + 1 }));
        
        const { failedAttempts, settings } = get();
        if (failedAttempts >= settings.maxFailedAttempts) {
          get().logSecurityEvent('max_failed_attempts_reached', 'critical', {
            attempts: failedAttempts,
            maxAllowed: settings.maxFailedAttempts
          });
        }
      },

      resetFailedAttempts: () => {
        set({ failedAttempts: 0 });
      },

      // Settings management
      updateSecuritySettings: async (newSettings) => {
        const { logSecurityEvent } = get();
        
        set((state) => ({
          settings: { ...state.settings, ...newSettings }
        }));

        // Store settings securely
        await secureStorage.setSecuritySettings({ ...get().settings, ...newSettings });
        
        await logSecurityEvent('security_settings_updated', 'info', newSettings);
      },

      getSecuritySettings: () => {
        return get().settings;
      },

      // System security
      performSecurityScan: async () => {
        const { logSecurityEvent, checkForThreats } = get();
        
        await logSecurityEvent('security_scan_started', 'info');
        
        try {
          // Run threat assessment
          await checkForThreats();
          
          // Check crypto functionality
          const testKeys = await cryptoManager.generateKeyPair();
          if (!testKeys.publicKey || !testKeys.privateKey) {
            throw new Error('Cryptographic system test failed');
          }
          
          // Check secure storage
          await secureStorage.set('security_test', { test: true }, { encrypt: true });
          const testData = await secureStorage.get('security_test');
          if (!testData) {
            throw new Error('Secure storage test failed');
          }
          secureStorage.remove('security_test');
          
          await logSecurityEvent('security_scan_completed', 'info', {
            result: 'passed',
            checks: ['crypto', 'storage', 'threats']
          });
          
          console.log('🔍 Security scan completed successfully');
        } catch (error) {
          console.error('Security scan failed:', error);
          await logSecurityEvent('security_scan_failed', 'critical', { error: String(error) });
          throw error;
        }
      },

      emergencyWipe: async () => {
        const { logSecurityEvent } = get();
        
        try {
          // Clear all application data
          await secureStorage.emergencyWipe();
          
          // Clear stores
          set({
            events: [],
            isPanicMode: true,
            failedAttempts: 0,
            lastKeyRotation: null,
            threatAssessment: null,
            settings: defaultSettings,
          });
          
          await logSecurityEvent('emergency_wipe_completed', 'critical');
          console.log('💥 Emergency wipe completed');
        } catch (error) {
          console.error('Emergency wipe failed:', error);
          await logSecurityEvent('emergency_wipe_failed', 'critical', { error: String(error) });
          throw error;
        }
      },

      // Initialization
      initializeSecurity: async () => {
        try {
          // Load security settings
          const savedSettings = await secureStorage.getSecuritySettings();
          if (savedSettings) {
            set((state) => ({
              settings: { ...defaultSettings, ...savedSettings }
            }));
          }

          // Perform initial security check
          await get().checkForThreats();
          
          // Schedule automatic key rotation if enabled
          const { settings } = get();
          if (settings.autoKeyRotation) {
            setInterval(() => {
              get().rotateKeys();
            }, settings.keyRotationInterval * 60 * 60 * 1000);
          }
          
          await get().logSecurityEvent('security_system_initialized', 'info');
          console.log('🔒 Security system initialized');
        } catch (error) {
          console.error('Security initialization failed:', error);
          await get().logSecurityEvent('security_initialization_failed', 'critical', { 
            error: String(error) 
          });
        }
      },
    }),
    {
      name: 'phantom-security-store',
      partialize: (state) => ({
        failedAttempts: state.failedAttempts,
        lastKeyRotation: state.lastKeyRotation,
        settings: state.settings,
        // Events, panic mode, threat assessment, and isScanning are memory-only
        // This prevents serialization of complex objects with metadata
      }),
      version: 1,
      migrate: (persistedState: any, version: number) => {
        // Clear any old incompatible state
        if (version === 0) {
          console.log('🔄 Clearing old security state for compatibility');
          return {
            failedAttempts: 0,
            lastKeyRotation: null,
            settings: defaultSettings,
          };
        }
        return persistedState;
      },
    }
  )
);
