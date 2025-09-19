import { cryptoManager } from './crypto';

export interface StorageOptions {
  encrypt?: boolean;
  expiry?: number; // in milliseconds
}

export interface StoredData {
  data: any;
  timestamp: number;
  expiry?: number;
  encrypted?: boolean;
}

export class SecureStorage {
  private storageKey = 'phantom_social_';
  private encryptionKey: string | null = null;

  constructor() {
    this.initializeEncryption();
  }

  private initializeEncryption(): void {
    // Generate or retrieve encryption key
    const savedKey = localStorage.getItem(this.storageKey + 'enc_key');
    if (savedKey) {
      this.encryptionKey = savedKey;
    } else {
      this.encryptionKey = this.generateRandomKey();
      localStorage.setItem(this.storageKey + 'enc_key', this.encryptionKey);
    }
  }

  private generateRandomKey(): string {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  private async encrypt(data: string): Promise<string> {
    if (!this.encryptionKey) throw new Error('Encryption key not available');
    
    try {
      // Simple XOR encryption for demo purposes
      // In production, use proper AES encryption
      const key = this.encryptionKey;
      let encrypted = '';
      for (let i = 0; i < data.length; i++) {
        const keyChar = key.charCodeAt(i % key.length);
        const dataChar = data.charCodeAt(i);
        encrypted += String.fromCharCode(dataChar ^ keyChar);
      }
      return btoa(encrypted);
    } catch (error) {
      console.error('Encryption failed:', error);
      return btoa(data); // Fallback to base64
    }
  }

  private async decrypt(encryptedData: string): Promise<string> {
    if (!this.encryptionKey) throw new Error('Encryption key not available');
    
    try {
      const data = atob(encryptedData);
      const key = this.encryptionKey;
      let decrypted = '';
      for (let i = 0; i < data.length; i++) {
        const keyChar = key.charCodeAt(i % key.length);
        const dataChar = data.charCodeAt(i);
        decrypted += String.fromCharCode(dataChar ^ keyChar);
      }
      return decrypted;
    } catch (error) {
      console.error('Decryption failed:', error);
      return atob(encryptedData); // Fallback to base64 decode
    }
  }

  async set(key: string, value: any, options: StorageOptions = {}): Promise<void> {
    const { encrypt = false, expiry } = options;
    
    const storedData: StoredData = {
      data: value,
      timestamp: Date.now(),
      encrypted: encrypt
    };

    if (expiry) {
      storedData.expiry = Date.now() + expiry;
    }

    let serializedData = JSON.stringify(storedData);
    
    if (encrypt) {
      serializedData = await this.encrypt(serializedData);
    }

    try {
      localStorage.setItem(this.storageKey + key, serializedData);
    } catch (error) {
      console.error('Failed to store data:', error);
      // Try to clear some space and retry
      this.cleanup();
      try {
        localStorage.setItem(this.storageKey + key, serializedData);
      } catch (retryError) {
        throw new Error('Storage quota exceeded');
      }
    }
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const item = localStorage.getItem(this.storageKey + key);
      if (!item) return null;

      let storedData: StoredData;
      
      try {
        // Try to parse as JSON first
        storedData = JSON.parse(item);
      } catch {
        // If parsing fails, try to decrypt first
        const decrypted = await this.decrypt(item);
        storedData = JSON.parse(decrypted);
      }

      // Check if data has expired
      if (storedData.expiry && Date.now() > storedData.expiry) {
        this.remove(key);
        return null;
      }

      // Decrypt if necessary
      if (storedData.encrypted && typeof storedData.data === 'string') {
        try {
          const decryptedData = await this.decrypt(storedData.data);
          return JSON.parse(decryptedData);
        } catch {
          return storedData.data as T;
        }
      }

      return storedData.data as T;
    } catch (error) {
      console.error('Failed to retrieve data:', error);
      return null;
    }
  }

  remove(key: string): void {
    localStorage.removeItem(this.storageKey + key);
  }

  clear(): void {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith(this.storageKey)) {
        localStorage.removeItem(key);
      }
    });
  }

  cleanup(): void {
    const keys = Object.keys(localStorage);
    const now = Date.now();
    
    keys.forEach(key => {
      if (key.startsWith(this.storageKey)) {
        try {
          const item = localStorage.getItem(key);
          if (item) {
            const data = JSON.parse(item);
            if (data.expiry && now > data.expiry) {
              localStorage.removeItem(key);
            }
          }
        } catch {
          // If we can't parse it, it might be corrupted, remove it
          localStorage.removeItem(key);
        }
      }
    });
  }

  // User data methods
  async setUserSession(token: string, user: any): Promise<void> {
    await this.set('user_session', { token, user }, { 
      encrypt: true, 
      expiry: 24 * 60 * 60 * 1000 // 24 hours
    });
  }

  async getUserSession(): Promise<{ token: string; user: any } | null> {
    return await this.get('user_session');
  }

  async clearUserSession(): Promise<void> {
    this.remove('user_session');
  }

  // Community data methods
  async setCommunityData(communityId: string, data: any): Promise<void> {
    await this.set(`community_${communityId}`, data, { encrypt: true });
  }

  async getCommunityData(communityId: string): Promise<any> {
    return await this.get(`community_${communityId}`);
  }

  async clearCommunityData(communityId: string): Promise<void> {
    this.remove(`community_${communityId}`);
  }

  // Security settings
  async setSecuritySettings(settings: any): Promise<void> {
    await this.set('security_settings', settings, { encrypt: true });
  }

  async getSecuritySettings(): Promise<any> {
    return await this.get('security_settings');
  }

  // Ephemeral message cache
  async cacheMessage(messageId: string, message: any, ttl: number): Promise<void> {
    await this.set(`msg_${messageId}`, message, { 
      encrypt: true, 
      expiry: ttl 
    });
  }

  async getCachedMessage(messageId: string): Promise<any> {
    return await this.get(`msg_${messageId}`);
  }

  // Emergency wipe
  async emergencyWipe(): Promise<void> {
    // Clear all application data
    this.clear();
    
    // Clear crypto keys
    cryptoManager.clearAllKeys();
    
    // Clear any other sensitive data
    sessionStorage.clear();
    
    // Clear IndexedDB if used
    try {
      const databases = await indexedDB.databases();
      databases.forEach(db => {
        if (db.name?.startsWith('phantom_social')) {
          indexedDB.deleteDatabase(db.name);
        }
      });
    } catch (error) {
      console.error('Failed to clear IndexedDB:', error);
    }
  }

  // Get storage usage info
  getStorageInfo(): { used: number; available: number; percentage: number } {
    try {
      const used = new Blob(Object.values(localStorage)).size;
      const available = 5 * 1024 * 1024; // Approximate 5MB limit
      const percentage = (used / available) * 100;
      
      return { used, available, percentage };
    } catch (error) {
      return { used: 0, available: 0, percentage: 0 };
    }
  }
}

export const secureStorage = new SecureStorage();
