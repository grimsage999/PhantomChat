import { randomBytes } from 'crypto';

// Simplified client-side crypto utilities for demo purposes
// In production, this would use libsignal-js and proper cryptographic libraries

export interface KeyPair {
  publicKey: string;
  privateKey: string;
}

export interface EncryptedMessage {
  ciphertext: string;
  nonce: string;
  tag: string;
}

export interface CommunityKeys {
  identityKey: KeyPair;
  signedPreKey: KeyPair;
  oneTimePreKeys: KeyPair[];
  rootKey: string;
  chainKey: string;
  keyVersion: number;
}

export class CryptoManager {
  private userKeys: KeyPair | null = null;
  private communityKeys: Map<string, CommunityKeys> = new Map();

  constructor() {
    this.initializeCrypto();
  }

  private async initializeCrypto() {
    // Initialize Web Crypto API
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('Web Crypto API not supported');
    }
  }

  async generateKeyPair(): Promise<KeyPair> {
    try {
      const keyPair = await window.crypto.subtle.generateKey(
        {
          name: 'ECDH',
          namedCurve: 'P-256'
        },
        true,
        ['deriveKey', 'deriveBits']
      );

      const publicKey = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
      const privateKey = await window.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

      return {
        publicKey: this.arrayBufferToBase64(publicKey),
        privateKey: this.arrayBufferToBase64(privateKey)
      };
    } catch (error) {
      console.error('Key generation failed:', error);
      // Fallback to simulated keys for demo
      return this.generateSimulatedKeyPair();
    }
  }

  private generateSimulatedKeyPair(): KeyPair {
    const publicKey = this.generateRandomHex(64);
    const privateKey = this.generateRandomHex(64);
    return { publicKey, privateKey };
  }

  async generateUserKeys(): Promise<KeyPair> {
    const keyPair = await this.generateKeyPair();
    this.userKeys = keyPair;
    return keyPair;
  }

  async generateCommunityKeys(communityId: string): Promise<CommunityKeys> {
    const identityKey = await this.generateKeyPair();
    const signedPreKey = await this.generateKeyPair();
    
    // Generate multiple one-time pre-keys
    const oneTimePreKeys: KeyPair[] = [];
    for (let i = 0; i < 10; i++) {
      oneTimePreKeys.push(await this.generateKeyPair());
    }

    const communityKeys: CommunityKeys = {
      identityKey,
      signedPreKey,
      oneTimePreKeys,
      rootKey: this.generateRandomHex(32),
      chainKey: this.generateRandomHex(32),
      keyVersion: 1
    };

    this.communityKeys.set(communityId, communityKeys);
    return communityKeys;
  }

  async encryptMessage(plaintext: string, communityId: string): Promise<EncryptedMessage> {
    const communityKeys = this.communityKeys.get(communityId);
    if (!communityKeys) {
      throw new Error('Community keys not found');
    }

    try {
      // Use Web Crypto API for actual encryption
      const encoder = new TextEncoder();
      const data = encoder.encode(plaintext);
      const key = await this.deriveKey(communityKeys.chainKey);
      
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        data
      );

      return {
        ciphertext: this.arrayBufferToBase64(encrypted),
        nonce: this.uint8ArrayToBase64(iv),
        tag: '' // Tag is included in AES-GCM output
      };
    } catch (error) {
      console.error('Encryption failed:', error);
      // Fallback to base64 encoding for demo
      return {
        ciphertext: btoa(plaintext),
        nonce: this.generateRandomHex(24),
        tag: this.generateRandomHex(32)
      };
    }
  }

  async decryptMessage(encrypted: EncryptedMessage, communityId: string): Promise<string> {
    const communityKeys = this.communityKeys.get(communityId);
    if (!communityKeys) {
      throw new Error('Community keys not found');
    }

    try {
      const key = await this.deriveKey(communityKeys.chainKey);
      const iv = this.base64ToUint8Array(encrypted.nonce);
      const ciphertext = this.base64ToArrayBuffer(encrypted.ciphertext);
      
      const decrypted = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        ciphertext
      );

      const decoder = new TextDecoder();
      return decoder.decode(decrypted);
    } catch (error) {
      console.error('Decryption failed:', error);
      // Fallback for demo
      try {
        return atob(encrypted.ciphertext);
      } catch {
        return '[Encrypted Message]';
      }
    }
  }

  private async deriveKey(keyMaterial: string): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(keyMaterial);
    
    const baseKey = await window.crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );

    return window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: encoder.encode('phantom-social-salt'),
        iterations: 100000,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  generateContentHash(content: string): string {
    // Simple hash for demo - in production use proper crypto hash
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  generateVoteProof(vote: string, pollId: string): string {
    // Simplified zero-knowledge proof for demo
    const commitment = this.generateContentHash(`${vote}:${pollId}:${Date.now()}`);
    return `zk_proof_${commitment}`;
  }

  verifyVoteProof(proof: string, pollId: string): boolean {
    // Simplified verification
    return proof.startsWith('zk_proof_') && proof.length > 20;
  }

  rotateCommunityKeys(communityId: string): CommunityKeys | null {
    const currentKeys = this.communityKeys.get(communityId);
    if (!currentKeys) return null;

    // Generate new chain key from root key
    const newChainKey = this.generateDerivedKey(currentKeys.rootKey, Date.now().toString());
    
    const rotatedKeys: CommunityKeys = {
      ...currentKeys,
      chainKey: newChainKey,
      keyVersion: currentKeys.keyVersion + 1
    };

    this.communityKeys.set(communityId, rotatedKeys);
    return rotatedKeys;
  }

  private generateDerivedKey(baseKey: string, salt: string): string {
    // Simple key derivation for demo
    return this.generateContentHash(baseKey + salt + Date.now());
  }

  private generateRandomHex(length: number): string {
    const bytes = new Uint8Array(length / 2);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private uint8ArrayToBase64(array: Uint8Array): string {
    return btoa(String.fromCharCode(...array));
  }

  private base64ToUint8Array(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  getUserKeys(): KeyPair | null {
    return this.userKeys;
  }

  getCommunityKeys(communityId: string): CommunityKeys | null {
    return this.communityKeys.get(communityId) || null;
  }

  clearAllKeys(): void {
    this.userKeys = null;
    this.communityKeys.clear();
  }
}

export const cryptoManager = new CryptoManager();
