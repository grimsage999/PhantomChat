import { 
  users, 
  communities, 
  communityMemberships, 
  messages, 
  polls, 
  pollVotes, 
  federationNodes, 
  securityEvents,
  type User, 
  type InsertUser,
  type Community,
  type InsertCommunity,
  type Message,
  type InsertMessage,
  type Poll,
  type InsertPoll,
  type PollVote,
  type InsertPollVote,
  type CommunityMembership,
  type InsertCommunityMembership,
  type FederationNode,
  type SecurityEvent
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, lt, gt, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // User management
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserKeys(id: string, keys: any): Promise<void>;
  setUserOnlineStatus(id: string, isOnline: boolean): Promise<void>;

  // Community management
  getCommunity(id: string): Promise<Community | undefined>;
  getCommunityByInviteCode(code: string): Promise<Community | undefined>;
  createCommunity(community: InsertCommunity): Promise<Community>;
  updateCommunityKeys(id: string, keys: any): Promise<void>;
  generateInviteCode(communityId: string, expiryMinutes: number): Promise<string>;

  // Community membership
  getCommunityMembers(communityId: string): Promise<CommunityMembership[]>;
  getUserCommunities(userId: string): Promise<CommunityMembership[]>;
  addCommunityMember(membership: InsertCommunityMembership): Promise<CommunityMembership>;
  updateMemberRole(userId: string, communityId: string, role: string, permissions: string[]): Promise<void>;
  removeCommunityMember(userId: string, communityId: string): Promise<void>;

  // Message management
  createMessage(message: InsertMessage): Promise<Message>;
  getCommunityMessages(communityId: string, limit: number): Promise<Message[]>;
  deleteExpiredMessages(): Promise<void>;
  addMessageReaction(messageId: string, reaction: string, userId: string): Promise<void>;

  // Democratic polls
  createPoll(poll: InsertPoll): Promise<Poll>;
  getCommunityPolls(communityId: string): Promise<Poll[]>;
  getPoll(id: string): Promise<Poll | undefined>;
  votePoll(vote: InsertPollVote): Promise<PollVote>;
  getPollResults(pollId: string): Promise<PollVote[]>;
  updatePollResults(pollId: string, results: any): Promise<void>;

  // Federation
  getFederationNodes(): Promise<FederationNode[]>;
  addFederationNode(node: Partial<FederationNode>): Promise<FederationNode>;
  updateNodeStatus(nodeUrl: string, latency: number, isOnline: boolean): Promise<void>;

  // Security and audit
  logSecurityEvent(event: Partial<SecurityEvent>): Promise<SecurityEvent>;
  getSecurityEvents(userId?: string, communityId?: string): Promise<SecurityEvent[]>;
  
  // Emergency operations
  emergencyWipe(userId: string): Promise<void>;
  emergencyWipeCommunity(communityId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUserKeys(id: string, keys: any): Promise<void> {
    await db
      .update(users)
      .set({ 
        identityKeys: keys.identityKeys,
        preKeys: keys.preKeys,
        signedPreKey: keys.signedPreKey 
      })
      .where(eq(users.id, id));
  }

  async setUserOnlineStatus(id: string, isOnline: boolean): Promise<void> {
    await db
      .update(users)
      .set({ 
        isOnline,
        lastActive: new Date()
      })
      .where(eq(users.id, id));
  }

  async getCommunity(id: string): Promise<Community | undefined> {
    const [community] = await db.select().from(communities).where(eq(communities.id, id));
    return community || undefined;
  }

  async getCommunityByInviteCode(code: string): Promise<Community | undefined> {
    const [community] = await db
      .select()
      .from(communities)
      .where(and(
        eq(communities.inviteCode, code),
        gt(communities.inviteCodeExpiry, new Date())
      ));
    return community || undefined;
  }

  async createCommunity(insertCommunity: InsertCommunity): Promise<Community> {
    const [community] = await db
      .insert(communities)
      .values(insertCommunity)
      .returning();
    return community;
  }

  async updateCommunityKeys(id: string, keys: any): Promise<void> {
    await db
      .update(communities)
      .set({ encryptionKeys: keys })
      .where(eq(communities.id, id));
  }

  async generateInviteCode(communityId: string, expiryMinutes: number): Promise<string> {
    const inviteCode = `phantom-${randomUUID().slice(0, 8)}`;
    const expiryDate = new Date(Date.now() + expiryMinutes * 60 * 1000);
    
    await db
      .update(communities)
      .set({ 
        inviteCode,
        inviteCodeExpiry: expiryDate
      })
      .where(eq(communities.id, communityId));
    
    return inviteCode;
  }

  async getCommunityMembers(communityId: string): Promise<CommunityMembership[]> {
    return await db
      .select()
      .from(communityMemberships)
      .where(and(
        eq(communityMemberships.communityId, communityId),
        eq(communityMemberships.isActive, true)
      ));
  }

  async getUserCommunities(userId: string): Promise<CommunityMembership[]> {
    return await db
      .select()
      .from(communityMemberships)
      .where(and(
        eq(communityMemberships.userId, userId),
        eq(communityMemberships.isActive, true)
      ));
  }

  async addCommunityMember(membership: InsertCommunityMembership): Promise<CommunityMembership> {
    const [member] = await db
      .insert(communityMemberships)
      .values(membership)
      .returning();
    return member;
  }

  async updateMemberRole(userId: string, communityId: string, role: string, permissions: string[]): Promise<void> {
    await db
      .update(communityMemberships)
      .set({ role, permissions })
      .where(and(
        eq(communityMemberships.userId, userId),
        eq(communityMemberships.communityId, communityId)
      ));
  }

  async removeCommunityMember(userId: string, communityId: string): Promise<void> {
    await db
      .update(communityMemberships)
      .set({ isActive: false })
      .where(and(
        eq(communityMemberships.userId, userId),
        eq(communityMemberships.communityId, communityId)
      ));
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db
      .insert(messages)
      .values(message)
      .returning();
    return newMessage;
  }

  async getCommunityMessages(communityId: string, limit: number = 50): Promise<Message[]> {
    return await db
      .select()
      .from(messages)
      .where(and(
        eq(messages.communityId, communityId),
        gt(messages.expiresAt, new Date())
      ))
      .orderBy(desc(messages.createdAt))
      .limit(limit);
  }

  async deleteExpiredMessages(): Promise<void> {
    await db
      .delete(messages)
      .where(lt(messages.expiresAt, new Date()));
  }

  async addMessageReaction(messageId: string, reaction: string, userId: string): Promise<void> {
    // This would need more complex logic to handle reactions properly
    // For now, we'll update the reactions JSON field
    await db.execute(
      sql`UPDATE messages SET reactions = reactions || ${JSON.stringify({[reaction]: 1})} WHERE id = ${messageId}`
    );
  }

  async createPoll(poll: InsertPoll): Promise<Poll> {
    const [newPoll] = await db
      .insert(polls)
      .values(poll)
      .returning();
    return newPoll;
  }

  async getCommunityPolls(communityId: string): Promise<Poll[]> {
    return await db
      .select()
      .from(polls)
      .where(and(
        eq(polls.communityId, communityId),
        eq(polls.isActive, true),
        gt(polls.expiresAt, new Date())
      ))
      .orderBy(desc(polls.createdAt));
  }

  async getPoll(id: string): Promise<Poll | undefined> {
    const [poll] = await db.select().from(polls).where(eq(polls.id, id));
    return poll || undefined;
  }

  async votePoll(vote: InsertPollVote): Promise<PollVote> {
    const [newVote] = await db
      .insert(pollVotes)
      .values(vote)
      .returning();
    return newVote;
  }

  async getPollResults(pollId: string): Promise<PollVote[]> {
    return await db
      .select()
      .from(pollVotes)
      .where(eq(pollVotes.pollId, pollId));
  }

  async updatePollResults(pollId: string, results: any): Promise<void> {
    await db
      .update(polls)
      .set({ votingResults: results })
      .where(eq(polls.id, pollId));
  }

  async getFederationNodes(): Promise<FederationNode[]> {
    return await db
      .select()
      .from(federationNodes)
      .where(eq(federationNodes.isVerified, true))
      .orderBy(federationNodes.latency);
  }

  async addFederationNode(node: Partial<FederationNode>): Promise<FederationNode> {
    const [newNode] = await db
      .insert(federationNodes)
      .values(node as any)
      .returning();
    return newNode;
  }

  async updateNodeStatus(nodeUrl: string, latency: number, isOnline: boolean): Promise<void> {
    await db
      .update(federationNodes)
      .set({ 
        latency,
        lastSeen: new Date(),
        isVerified: isOnline
      })
      .where(eq(federationNodes.nodeUrl, nodeUrl));
  }

  async logSecurityEvent(event: Partial<SecurityEvent>): Promise<SecurityEvent> {
    const [newEvent] = await db
      .insert(securityEvents)
      .values(event as any)
      .returning();
    return newEvent;
  }

  async getSecurityEvents(userId?: string, communityId?: string): Promise<SecurityEvent[]> {
    let query = db.select().from(securityEvents);
    
    if (userId) {
      query = query.where(eq(securityEvents.userId, userId));
    }
    
    if (communityId) {
      query = query.where(eq(securityEvents.communityId, communityId));
    }
    
    return await query
      .orderBy(desc(securityEvents.timestamp))
      .limit(100);
  }

  async emergencyWipe(userId: string): Promise<void> {
    // Delete user data in reverse dependency order
    await db.delete(pollVotes).where(eq(pollVotes.voterId, userId));
    await db.delete(messages).where(eq(messages.authorId, userId));
    await db.delete(communityMemberships).where(eq(communityMemberships.userId, userId));
    await db.delete(polls).where(eq(polls.createdBy, userId));
    await db.delete(securityEvents).where(eq(securityEvents.userId, userId));
    await db.delete(users).where(eq(users.id, userId));
  }

  async emergencyWipeCommunity(communityId: string): Promise<void> {
    // Delete community data in reverse dependency order
    await db.delete(pollVotes).where(sql`poll_id IN (SELECT id FROM polls WHERE community_id = ${communityId})`);
    await db.delete(polls).where(eq(polls.communityId, communityId));
    await db.delete(messages).where(eq(messages.communityId, communityId));
    await db.delete(communityMemberships).where(eq(communityMemberships.communityId, communityId));
    await db.delete(securityEvents).where(eq(securityEvents.communityId, communityId));
    await db.delete(communities).where(eq(communities.id, communityId));
  }
}

export const storage = new DatabaseStorage();
