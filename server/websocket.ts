import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import jwt from 'jsonwebtoken';
import { IStorage } from './storage';

const JWT_SECRET = process.env.SESSION_SECRET || "phantom-social-secret";

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  username?: string;
  isAlive?: boolean;
  communities?: Set<string>;
}

interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: number;
  messageId: string;
}

interface CommunityConnection {
  userId: string;
  ws: AuthenticatedWebSocket;
  role: string;
  permissions: string[];
}

export class WebSocketManager {
  private wss: WebSocketServer;
  private storage: IStorage;
  private connections = new Map<string, AuthenticatedWebSocket>();
  private communityConnections = new Map<string, Set<CommunityConnection>>();
  private heartbeatInterval: NodeJS.Timeout;

  constructor(server: Server, storage: IStorage) {
    this.storage = storage;
    this.wss = new WebSocketServer({ 
      server, 
      path: '/ws',
      verifyClient: this.verifyClient.bind(this)
    });

    this.wss.on('connection', this.handleConnection.bind(this));
    this.setupHeartbeat();
  }

  private verifyClient(info: any): boolean {
    try {
      const url = new URL(info.req.url, `ws://${info.req.headers.host}`);
      const token = url.searchParams.get('token');
      
      if (!token) {
        return false;
      }

      const decoded = jwt.verify(token, JWT_SECRET) as any;
      info.req.user = decoded;
      return true;
    } catch (error) {
      console.error('WebSocket auth error:', error);
      return false;
    }
  }

  private async handleConnection(ws: AuthenticatedWebSocket, request: any) {
    const user = request.user;
    ws.userId = user.userId;
    ws.username = user.username;
    ws.isAlive = true;
    ws.communities = new Set();

    this.connections.set(user.userId, ws);

    // Set user online status
    await this.storage.setUserOnlineStatus(user.userId, true);

    // Log connection
    await this.storage.logSecurityEvent({
      userId: user.userId,
      eventType: "websocket_connected",
      eventData: { username: user.username },
      severity: "info",
    });

    ws.on('message', (data) => this.handleMessage(ws, data));
    ws.on('close', () => this.handleDisconnection(ws));
    ws.on('error', (error) => this.handleError(ws, error));
    ws.on('pong', () => { ws.isAlive = true; });

    // Send welcome message
    this.sendToClient(ws, {
      type: 'connection_established',
      payload: {
        userId: user.userId,
        username: user.username,
        timestamp: Date.now()
      }
    });

    // Load user communities and join rooms
    await this.loadUserCommunities(ws);
  }

  private async loadUserCommunities(ws: AuthenticatedWebSocket) {
    try {
      const memberships = await this.storage.getUserCommunities(ws.userId!);
      
      for (const membership of memberships) {
        await this.joinCommunityRoom(ws, membership.communityId, membership.role, membership.permissions);
      }

      // Send community list
      this.sendToClient(ws, {
        type: 'communities_loaded',
        payload: {
          communities: memberships.map(m => ({
            id: m.communityId,
            role: m.role,
            permissions: m.permissions,
            joinedAt: m.joinedAt
          }))
        }
      });
    } catch (error) {
      console.error('Load communities error:', error);
    }
  }

  private async joinCommunityRoom(ws: AuthenticatedWebSocket, communityId: string, role: string, permissions: string[]) {
    if (!this.communityConnections.has(communityId)) {
      this.communityConnections.set(communityId, new Set());
    }

    const connections = this.communityConnections.get(communityId)!;
    connections.add({
      userId: ws.userId!,
      ws,
      role,
      permissions
    });

    ws.communities!.add(communityId);

    // Notify other community members
    this.broadcastToCommunity(communityId, {
      type: 'member_online',
      payload: {
        userId: ws.userId,
        username: ws.username,
        role,
        timestamp: Date.now()
      }
    }, ws.userId);
  }

  private async handleMessage(ws: AuthenticatedWebSocket, data: Buffer) {
    try {
      const message: WebSocketMessage = JSON.parse(data.toString());
      
      switch (message.type) {
        case 'join_community':
          await this.handleJoinCommunity(ws, message.payload);
          break;
        
        case 'leave_community':
          await this.handleLeaveCommunity(ws, message.payload);
          break;
        
        case 'send_message':
          await this.handleSendMessage(ws, message.payload);
          break;
        
        case 'create_poll':
          await this.handleCreatePoll(ws, message.payload);
          break;
        
        case 'vote_poll':
          await this.handleVotePoll(ws, message.payload);
          break;
        
        case 'typing_start':
          this.handleTyping(ws, message.payload, true);
          break;
        
        case 'typing_stop':
          this.handleTyping(ws, message.payload, false);
          break;
        
        case 'request_key_rotation':
          await this.handleKeyRotation(ws, message.payload);
          break;
        
        case 'ping':
          this.sendToClient(ws, { type: 'pong', payload: { timestamp: Date.now() } });
          break;
        
        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Message handling error:', error);
      this.sendError(ws, 'Invalid message format');
    }
  }

  private async handleJoinCommunity(ws: AuthenticatedWebSocket, payload: { communityId: string, inviteCode?: string }) {
    try {
      const { communityId, inviteCode } = payload;
      
      if (inviteCode) {
        // Handle invite code join
        const community = await this.storage.getCommunityByInviteCode(inviteCode);
        if (!community) {
          return this.sendError(ws, 'Invalid or expired invite code');
        }

        // Add member (this would be handled by API endpoint normally)
        // For WebSocket, we assume the user is already a member
      }

      // Get user's membership
      const memberships = await this.storage.getUserCommunities(ws.userId!);
      const membership = memberships.find(m => m.communityId === communityId);
      
      if (!membership) {
        return this.sendError(ws, 'Not a member of this community');
      }

      await this.joinCommunityRoom(ws, communityId, membership.role, membership.permissions);
      
      // Send recent messages
      const messages = await this.storage.getCommunityMessages(communityId, 20);
      this.sendToClient(ws, {
        type: 'community_joined',
        payload: {
          communityId,
          messages: messages.reverse(), // Oldest first
          memberCount: this.getCommunityMemberCount(communityId)
        }
      });
    } catch (error) {
      console.error('Join community error:', error);
      this.sendError(ws, 'Failed to join community');
    }
  }

  private async handleLeaveCommunity(ws: AuthenticatedWebSocket, payload: { communityId: string }) {
    const { communityId } = payload;
    
    this.leaveCommunityRoom(ws, communityId);
    
    this.sendToClient(ws, {
      type: 'community_left',
      payload: { communityId }
    });
  }

  private leaveCommunityRoom(ws: AuthenticatedWebSocket, communityId: string) {
    const connections = this.communityConnections.get(communityId);
    if (connections) {
      for (const connection of connections) {
        if (connection.userId === ws.userId) {
          connections.delete(connection);
          break;
        }
      }
    }

    ws.communities?.delete(communityId);

    // Notify other members
    this.broadcastToCommunity(communityId, {
      type: 'member_offline',
      payload: {
        userId: ws.userId,
        timestamp: Date.now()
      }
    }, ws.userId);
  }

  private async handleSendMessage(ws: AuthenticatedWebSocket, payload: any) {
    try {
      const { communityId, encryptedContent, contentHash, messageType, expiryHours, replyToId } = payload;
      
      // Check permissions
      const connection = this.getCommunityConnection(ws.userId!, communityId);
      if (!connection || !connection.permissions.includes('write')) {
        return this.sendError(ws, 'No write permission');
      }

      // Create message in database
      const expiresAt = new Date(Date.now() + (expiryHours || 24) * 60 * 60 * 1000);
      const message = await this.storage.createMessage({
        communityId,
        authorId: ws.userId!,
        encryptedContent,
        contentHash,
        messageType: messageType || 'text',
        expiresAt,
        replyToId,
      });

      // Broadcast to community
      this.broadcastToCommunity(communityId, {
        type: 'new_message',
        payload: {
          message: {
            ...message,
            author: {
              id: ws.userId,
              username: ws.username
            }
          }
        }
      });
    } catch (error) {
      console.error('Send message error:', error);
      this.sendError(ws, 'Failed to send message');
    }
  }

  private async handleCreatePoll(ws: AuthenticatedWebSocket, payload: any) {
    try {
      const { communityId, title, description, options, pollType, expiryHours, isAnonymous } = payload;
      
      // Check permissions
      const connection = this.getCommunityConnection(ws.userId!, communityId);
      if (!connection || !connection.permissions.includes('govern')) {
        return this.sendError(ws, 'No governance permission');
      }

      const expiresAt = new Date(Date.now() + (expiryHours || 48) * 60 * 60 * 1000);
      const poll = await this.storage.createPoll({
        communityId,
        createdBy: ws.userId!,
        title,
        description,
        options,
        pollType: pollType || 'democratic',
        expiresAt,
        isAnonymous: isAnonymous || false,
      });

      // Broadcast to community
      this.broadcastToCommunity(communityId, {
        type: 'new_poll',
        payload: { poll }
      });
    } catch (error) {
      console.error('Create poll error:', error);
      this.sendError(ws, 'Failed to create poll');
    }
  }

  private async handleVotePoll(ws: AuthenticatedWebSocket, payload: any) {
    try {
      const { pollId, encryptedVote, voteProof } = payload;
      
      const poll = await this.storage.getPoll(pollId);
      if (!poll) {
        return this.sendError(ws, 'Poll not found');
      }

      // Check permissions
      const connection = this.getCommunityConnection(ws.userId!, poll.communityId);
      if (!connection || !connection.permissions.includes('read')) {
        return this.sendError(ws, 'No voting permission');
      }

      const vote = await this.storage.votePoll({
        pollId,
        voterId: ws.userId!,
        encryptedVote,
        voteProof,
      });

      // Update poll results and broadcast
      const allVotes = await this.storage.getPollResults(pollId);
      const results = { totalVotes: allVotes.length }; // Simplified
      
      await this.storage.updatePollResults(pollId, results);

      this.broadcastToCommunity(poll.communityId, {
        type: 'poll_updated',
        payload: {
          pollId,
          results,
          newVoteId: vote.id
        }
      });
    } catch (error) {
      console.error('Vote poll error:', error);
      this.sendError(ws, 'Failed to vote');
    }
  }

  private handleTyping(ws: AuthenticatedWebSocket, payload: { communityId: string }, isTyping: boolean) {
    const { communityId } = payload;
    
    // Check if user is in community
    if (!ws.communities?.has(communityId)) {
      return;
    }

    this.broadcastToCommunity(communityId, {
      type: isTyping ? 'user_typing' : 'user_stopped_typing',
      payload: {
        userId: ws.userId,
        username: ws.username,
        timestamp: Date.now()
      }
    }, ws.userId);
  }

  private async handleKeyRotation(ws: AuthenticatedWebSocket, payload: { communityId: string }) {
    try {
      const { communityId } = payload;
      
      // Check if user has moderator permissions
      const connection = this.getCommunityConnection(ws.userId!, communityId);
      if (!connection || !connection.permissions.includes('moderate')) {
        return this.sendError(ws, 'No moderation permission');
      }

      // Generate new keys (simplified)
      const newKeys = { rotatedAt: Date.now(), keyVersion: Date.now() };
      await this.storage.updateCommunityKeys(communityId, newKeys);

      // Broadcast key rotation event
      this.broadcastToCommunity(communityId, {
        type: 'keys_rotated',
        payload: {
          communityId,
          timestamp: Date.now(),
          initiatedBy: ws.userId
        }
      });

      await this.storage.logSecurityEvent({
        userId: ws.userId!,
        communityId,
        eventType: "keys_rotated",
        eventData: { initiatedBy: ws.username },
        severity: "info",
      });
    } catch (error) {
      console.error('Key rotation error:', error);
      this.sendError(ws, 'Failed to rotate keys');
    }
  }

  private getCommunityConnection(userId: string, communityId: string): CommunityConnection | undefined {
    const connections = this.communityConnections.get(communityId);
    if (!connections) return undefined;
    
    for (const connection of connections) {
      if (connection.userId === userId) {
        return connection;
      }
    }
    return undefined;
  }

  private getCommunityMemberCount(communityId: string): number {
    const connections = this.communityConnections.get(communityId);
    return connections ? connections.size : 0;
  }

  private broadcastToCommunity(communityId: string, message: Partial<WebSocketMessage>, excludeUserId?: string) {
    const connections = this.communityConnections.get(communityId);
    if (!connections) return;

    const fullMessage: WebSocketMessage = {
      type: message.type!,
      payload: message.payload,
      timestamp: Date.now(),
      messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    for (const connection of connections) {
      if (excludeUserId && connection.userId === excludeUserId) continue;
      if (connection.ws.readyState === WebSocket.OPEN) {
        this.sendToClient(connection.ws, fullMessage);
      }
    }
  }

  private sendToClient(ws: AuthenticatedWebSocket, message: Partial<WebSocketMessage>) {
    if (ws.readyState === WebSocket.OPEN) {
      const fullMessage: WebSocketMessage = {
        type: message.type!,
        payload: message.payload,
        timestamp: Date.now(),
        messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      };
      
      ws.send(JSON.stringify(fullMessage));
    }
  }

  private sendError(ws: AuthenticatedWebSocket, error: string) {
    this.sendToClient(ws, {
      type: 'error',
      payload: { error, timestamp: Date.now() }
    });
  }

  private async handleDisconnection(ws: AuthenticatedWebSocket) {
    if (ws.userId) {
      // Remove from connections
      this.connections.delete(ws.userId);
      
      // Leave all community rooms
      if (ws.communities) {
        for (const communityId of ws.communities) {
          this.leaveCommunityRoom(ws, communityId);
        }
      }

      // Set user offline
      await this.storage.setUserOnlineStatus(ws.userId, false);

      // Log disconnection
      await this.storage.logSecurityEvent({
        userId: ws.userId,
        eventType: "websocket_disconnected",
        eventData: { username: ws.username },
        severity: "info",
      });
    }
  }

  private handleError(ws: AuthenticatedWebSocket, error: Error) {
    console.error('WebSocket error:', error);
    this.sendError(ws, 'Connection error occurred');
  }

  private setupHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      this.wss.clients.forEach((ws: AuthenticatedWebSocket) => {
        if (ws.isAlive === false) {
          return ws.terminate();
        }
        
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000); // 30 seconds
  }

  public getConnectionCount(): number {
    return this.connections.size;
  }

  public getCommunityConnectionCount(communityId: string): number {
    return this.getCommunityMemberCount(communityId);
  }
}

export function setupWebSocket(server: Server, storage: IStorage, authenticateToken?: any) {
  return new WebSocketManager(server, storage);
}
