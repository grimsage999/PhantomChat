import { useState, useEffect, useCallback } from 'react';
import { cryptoManager, type KeyPair, type CommunityKeys } from '@/lib/crypto';
import { useSecurityStore } from '@/store/security';

export function useCrypto() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [userKeys, setUserKeys] = useState<KeyPair | null>(null);
  const { logSecurityEvent } = useSecurityStore();

  // Initialize crypto manager
  useEffect(() => {
    const initializeCrypto = async () => {
      try {
        const existingKeys = cryptoManager.getUserKeys();
        if (existingKeys) {
          setUserKeys(existingKeys);
        }
        setIsInitialized(true);
        await logSecurityEvent('crypto_initialized', 'info');
      } catch (error) {
        console.error('Failed to initialize crypto:', error);
        await logSecurityEvent('crypto_initialization_failed', 'warning', { error: String(error) });
      }
    };

    initializeCrypto();
  }, [logSecurityEvent]);

  // Generate user keys
  const generateUserKeys = useCallback(async (): Promise<KeyPair> => {
    try {
      const keys = await cryptoManager.generateUserKeys();
      setUserKeys(keys);
      await logSecurityEvent('user_keys_generated', 'info');
      return keys;
    } catch (error) {
      console.error('Failed to generate user keys:', error);
      await logSecurityEvent('user_key_generation_failed', 'warning', { error: String(error) });
      throw error;
    }
  }, [logSecurityEvent]);

  // Generate community keys
  const generateCommunityKeys = useCallback(async (communityId: string): Promise<CommunityKeys> => {
    try {
      const keys = await cryptoManager.generateCommunityKeys(communityId);
      await logSecurityEvent('community_keys_generated', 'info', { communityId });
      return keys;
    } catch (error) {
      console.error('Failed to generate community keys:', error);
      await logSecurityEvent('community_key_generation_failed', 'warning', { 
        communityId, 
        error: String(error) 
      });
      throw error;
    }
  }, [logSecurityEvent]);

  // Encrypt message
  const encryptMessage = useCallback(async (plaintext: string, communityId: string) => {
    try {
      const encrypted = await cryptoManager.encryptMessage(plaintext, communityId);
      return encrypted;
    } catch (error) {
      console.error('Failed to encrypt message:', error);
      await logSecurityEvent('message_encryption_failed', 'warning', { 
        communityId, 
        error: String(error) 
      });
      throw error;
    }
  }, [logSecurityEvent]);

  // Decrypt message
  const decryptMessage = useCallback(async (encrypted: any, communityId: string) => {
    try {
      const decrypted = await cryptoManager.decryptMessage(encrypted, communityId);
      return decrypted;
    } catch (error) {
      console.error('Failed to decrypt message:', error);
      await logSecurityEvent('message_decryption_failed', 'warning', { 
        communityId, 
        error: String(error) 
      });
      throw error;
    }
  }, [logSecurityEvent]);

  // Generate content hash
  const generateContentHash = useCallback((content: string): string => {
    return cryptoManager.generateContentHash(content);
  }, []);

  // Generate vote proof for anonymous voting
  const generateVoteProof = useCallback((vote: string, pollId: string): string => {
    return cryptoManager.generateVoteProof(vote, pollId);
  }, []);

  // Verify vote proof
  const verifyVoteProof = useCallback((proof: string, pollId: string): boolean => {
    return cryptoManager.verifyVoteProof(proof, pollId);
  }, []);

  // Rotate community keys
  const rotateCommunityKeys = useCallback(async (communityId: string): Promise<CommunityKeys | null> => {
    try {
      const rotatedKeys = cryptoManager.rotateCommunityKeys(communityId);
      if (rotatedKeys) {
        await logSecurityEvent('community_keys_rotated', 'info', { 
          communityId,
          keyVersion: rotatedKeys.keyVersion 
        });
      }
      return rotatedKeys;
    } catch (error) {
      console.error('Failed to rotate community keys:', error);
      await logSecurityEvent('community_key_rotation_failed', 'warning', { 
        communityId, 
        error: String(error) 
      });
      throw error;
    }
  }, [logSecurityEvent]);

  // Get community keys
  const getCommunityKeys = useCallback((communityId: string): CommunityKeys | null => {
    return cryptoManager.getCommunityKeys(communityId);
  }, []);

  // Clear all keys (for emergency wipe)
  const clearAllKeys = useCallback(async (): Promise<void> => {
    try {
      cryptoManager.clearAllKeys();
      setUserKeys(null);
      await logSecurityEvent('all_keys_cleared', 'critical');
    } catch (error) {
      console.error('Failed to clear keys:', error);
      await logSecurityEvent('key_clearing_failed', 'warning', { error: String(error) });
      throw error;
    }
  }, [logSecurityEvent]);

  // Validate encryption status
  const validateEncryption = useCallback(async (communityId: string): Promise<boolean> => {
    try {
      const keys = getCommunityKeys(communityId);
      if (!keys) return false;

      // Test encryption/decryption with sample data
      const testMessage = 'test_encryption_' + Date.now();
      const encrypted = await encryptMessage(testMessage, communityId);
      const decrypted = await decryptMessage(encrypted, communityId);
      
      const isValid = decrypted === testMessage;
      
      if (!isValid) {
        await logSecurityEvent('encryption_validation_failed', 'warning', { communityId });
      }
      
      return isValid;
    } catch (error) {
      console.error('Encryption validation failed:', error);
      await logSecurityEvent('encryption_validation_error', 'warning', { 
        communityId, 
        error: String(error) 
      });
      return false;
    }
  }, [getCommunityKeys, encryptMessage, decryptMessage, logSecurityEvent]);

  return {
    isInitialized,
    userKeys,
    generateUserKeys,
    generateCommunityKeys,
    encryptMessage,
    decryptMessage,
    generateContentHash,
    generateVoteProof,
    verifyVoteProof,
    rotateCommunityKeys,
    getCommunityKeys,
    clearAllKeys,
    validateEncryption
  };
}
