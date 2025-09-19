import { cryptoManager } from './crypto';

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: number;
  messageId: string;
}

export interface CommunityMessage {
  id: string;
  communityId: string;
  authorId: string;
  author: {
    id: string;
    username: string;
  };
  encryptedContent: string;
  contentHash: string;
  messageType: string;
  createdAt: string;
  expiresAt: string;
  reactions: Record<string, number>;
  replyToId?: string;
}

export interface TypingUser {
  userId: string;
  username: string;
  timestamp: number;
}

export type WebSocketEventHandler = (data: any) => void;

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private eventHandlers = new Map<string, Set<WebSocketEventHandler>>();
  private connectionPromise: Promise<void> | null = null;
  private isConnecting = false;

  constructor() {
    // Auto-connect will be handled by the hook
  }

  async connect(token: string): Promise<void> {
    if (this.isConnecting || (this.ws && this.ws.readyState === WebSocket.OPEN)) {
      return this.connectionPromise || Promise.resolve();
    }

    this.isConnecting = true;
    this.token = token;

    this.connectionPromise = new Promise((resolve, reject) => {
      try {
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
        
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          console.log('🔗 WebSocket connected');
          this.reconnectAttempts = 0;
          this.isConnecting = false;
          this.emit('connection_status', { connected: true });
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
          }
        };

        this.ws.onclose = (event) => {
          console.log('🔌 WebSocket disconnected:', event.code);
          this.isConnecting = false;
          this.emit('connection_status', { connected: false });
          
          if (!event.wasClean && this.token) {
            this.scheduleReconnect();
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.isConnecting = false;
          reject(error);
        };

      } catch (error) {
        this.isConnecting = false;
        reject(error);
      }
    });

    return this.connectionPromise;
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
    
    setTimeout(() => {
      if (this.token) {
        this.connect(this.token);
      }
    }, delay);
  }

  private handleMessage(message: WebSocketMessage): void {
    switch (message.type) {
      case 'connection_established':
        this.emit('connected', message.payload);
        break;
      
      case 'communities_loaded':
        this.emit('communities_loaded', message.payload);
        break;
      
      case 'community_joined':
        this.emit('community_joined', message.payload);
        break;
      
      case 'community_left':
        this.emit('community_left', message.payload);
        break;
      
      case 'new_message':
        this.handleNewMessage(message.payload);
        break;
      
      case 'new_poll':
        this.emit('new_poll', message.payload);
        break;
      
      case 'poll_updated':
        this.emit('poll_updated', message.payload);
        break;
      
      case 'member_online':
        this.emit('member_online', message.payload);
        break;
      
      case 'member_offline':
        this.emit('member_offline', message.payload);
        break;
      
      case 'user_typing':
        this.emit('user_typing', message.payload);
        break;
      
      case 'user_stopped_typing':
        this.emit('user_stopped_typing', message.payload);
        break;
      
      case 'keys_rotated':
        this.emit('keys_rotated', message.payload);
        break;
      
      case 'error':
        console.error('WebSocket error:', message.payload);
        this.emit('error', message.payload);
        break;
      
      case 'pong':
        // Handle ping/pong for keepalive
        break;
      
      default:
        console.log('Unknown WebSocket message type:', message.type);
    }
  }

  private async handleNewMessage(payload: { message: CommunityMessage }): Promise<void> {
    const { message } = payload;
    
    try {
      // Attempt to decrypt the message content for display
      const decryptedContent = await cryptoManager.decryptMessage(
        {
          ciphertext: message.encryptedContent,
          nonce: '',
          tag: ''
        },
        message.communityId
      );
      
      const decryptedMessage = {
        ...message,
        decryptedContent
      };
      
      this.emit('new_message', { message: decryptedMessage });
    } catch (error) {
      console.error('Failed to decrypt message:', error);
      // Emit the message as-is if decryption fails
      this.emit('new_message', payload);
    }
  }

  send(type: string, payload: any): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('WebSocket not connected, cannot send message');
      return;
    }

    const message: WebSocketMessage = {
      type,
      payload,
      timestamp: Date.now(),
      messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    this.ws.send(JSON.stringify(message));
  }

  async sendMessage(communityId: string, content: string, messageType = 'text', expiryHours = 24): Promise<void> {
    try {
      // Encrypt the message content
      const encrypted = await cryptoManager.encryptMessage(content, communityId);
      const contentHash = cryptoManager.generateContentHash(content);

      this.send('send_message', {
        communityId,
        encryptedContent: encrypted.ciphertext,
        contentHash,
        messageType,
        expiryHours
      });
    } catch (error) {
      console.error('Failed to send message:', error);
      throw error;
    }
  }

  joinCommunity(communityId: string, inviteCode?: string): void {
    this.send('join_community', { communityId, inviteCode });
  }

  leaveCommunity(communityId: string): void {
    this.send('leave_community', { communityId });
  }

  createPoll(communityId: string, title: string, description: string, options: string[], pollType = 'democratic', expiryHours = 48, isAnonymous = false): void {
    this.send('create_poll', {
      communityId,
      title,
      description,
      options,
      pollType,
      expiryHours,
      isAnonymous
    });
  }

  votePoll(pollId: string, vote: string): void {
    const encryptedVote = btoa(vote); // Simplified encryption
    const voteProof = cryptoManager.generateVoteProof(vote, pollId);

    this.send('vote_poll', {
      pollId,
      encryptedVote,
      voteProof
    });
  }

  startTyping(communityId: string): void {
    this.send('typing_start', { communityId });
  }

  stopTyping(communityId: string): void {
    this.send('typing_stop', { communityId });
  }

  requestKeyRotation(communityId: string): void {
    this.send('request_key_rotation', { communityId });
  }

  ping(): void {
    this.send('ping', { timestamp: Date.now() });
  }

  on(event: string, handler: WebSocketEventHandler): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);
  }

  off(event: string, handler: WebSocketEventHandler): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  private emit(event: string, data: any): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`Error in WebSocket event handler for ${event}:`, error);
        }
      });
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
    this.token = null;
    this.eventHandlers.clear();
    this.connectionPromise = null;
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  getConnectionState(): number {
    return this.ws?.readyState ?? WebSocket.CLOSED;
  }
}

export const wsManager = new WebSocketManager();
