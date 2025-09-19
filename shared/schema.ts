import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, json, uuid } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table for basic identity management
export const users = pgTable("users", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  username: varchar("username", { length: 50 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  publicKey: text("public_key").notNull(),
  privateKeyEncrypted: text("private_key_encrypted").notNull(),
  identityKeys: json("identity_keys").$type<Record<string, any>>().default({}),
  preKeys: json("pre_keys").$type<Record<string, any>>().default({}),
  signedPreKey: json("signed_pre_key").$type<Record<string, any>>(),
  createdAt: timestamp("created_at").defaultNow(),
  lastActive: timestamp("last_active").defaultNow(),
  isOnline: boolean("is_online").default(false),
});

// Communities table for community metadata
export const communities = pgTable("communities", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  inviteCode: varchar("invite_code", { length: 50 }).unique(),
  inviteCodeExpiry: timestamp("invite_code_expiry"),
  maxMembers: integer("max_members").default(500),
  securityLevel: varchar("security_level", { length: 20 }).default("high"),
  encryptionKeys: json("encryption_keys").$type<Record<string, any>>().default({}),
  governanceRules: json("governance_rules").$type<Record<string, any>>().default({}),
  federationSettings: json("federation_settings").$type<Record<string, any>>().default({}),
  createdAt: timestamp("created_at").defaultNow(),
  createdBy: uuid("created_by").references(() => users.id),
  isActive: boolean("is_active").default(true),
});

// Community memberships with roles and permissions
export const communityMemberships = pgTable("community_memberships", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  communityId: uuid("community_id").references(() => communities.id).notNull(),
  role: varchar("role", { length: 20 }).default("observer"), // observer, contributor, moderator
  permissions: json("permissions").$type<string[]>().default([]),
  contextualIdentity: json("contextual_identity").$type<Record<string, any>>().default({}),
  joinedAt: timestamp("joined_at").defaultNow(),
  lastActive: timestamp("last_active").defaultNow(),
  isActive: boolean("is_active").default(true),
});

// Ephemeral messages - minimal metadata only
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  communityId: uuid("community_id").references(() => communities.id).notNull(),
  authorId: uuid("author_id").references(() => users.id).notNull(),
  messageType: varchar("message_type", { length: 20 }).default("text"), // text, poll, media, system
  encryptedContent: text("encrypted_content").notNull(),
  contentHash: varchar("content_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  replyToId: uuid("reply_to_id").references(() => messages.id),
  reactions: json("reactions").$type<Record<string, number>>().default({}),
  isEphemeral: boolean("is_ephemeral").default(true),
});

// Democratic polls and governance votes
export const polls = pgTable("polls", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  communityId: uuid("community_id").references(() => communities.id).notNull(),
  createdBy: uuid("created_by").references(() => users.id).notNull(),
  title: text("title").notNull(),
  description: text("description"),
  options: json("options").$type<string[]>().notNull(),
  pollType: varchar("poll_type", { length: 20 }).default("democratic"), // democratic, consensus, anonymous
  votingResults: json("voting_results").$type<Record<string, any>>().default({}),
  quorumRequired: integer("quorum_required").default(50), // percentage
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  isActive: boolean("is_active").default(true),
  isAnonymous: boolean("is_anonymous").default(false),
});

// Poll votes - cryptographically verified
export const pollVotes = pgTable("poll_votes", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  pollId: uuid("poll_id").references(() => polls.id).notNull(),
  voterId: uuid("voter_id").references(() => users.id).notNull(),
  encryptedVote: text("encrypted_vote").notNull(),
  voteProof: text("vote_proof").notNull(), // Zero-knowledge proof
  votingWeight: integer("voting_weight").default(1),
  votedAt: timestamp("voted_at").defaultNow(),
});

// Federation nodes for inter-community communication
export const federationNodes = pgTable("federation_nodes", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  nodeUrl: text("node_url").notNull().unique(),
  publicKey: text("public_key").notNull(),
  nodeType: varchar("node_type", { length: 20 }).default("community"), // community, discovery, relay
  isVerified: boolean("is_verified").default(false),
  lastSeen: timestamp("last_seen").defaultNow(),
  latency: integer("latency").default(0),
  trustScore: integer("trust_score").default(50),
  metadata: json("metadata").$type<Record<string, any>>().default({}),
});

// Security events and audit logs
export const securityEvents = pgTable("security_events", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id),
  communityId: uuid("community_id").references(() => communities.id),
  eventType: varchar("event_type", { length: 50 }).notNull(),
  eventData: json("event_data").$type<Record<string, any>>().default({}),
  severity: varchar("severity", { length: 20 }).default("info"), // info, warning, critical
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  timestamp: timestamp("timestamp").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  communities: many(communityMemberships),
  messages: many(messages),
  polls: many(polls),
  votes: many(pollVotes),
  securityEvents: many(securityEvents),
}));

export const communitiesRelations = relations(communities, ({ one, many }) => ({
  creator: one(users, { fields: [communities.createdBy], references: [users.id] }),
  members: many(communityMemberships),
  messages: many(messages),
  polls: many(polls),
  securityEvents: many(securityEvents),
}));

export const communityMembershipsRelations = relations(communityMemberships, ({ one }) => ({
  user: one(users, { fields: [communityMemberships.userId], references: [users.id] }),
  community: one(communities, { fields: [communityMemberships.communityId], references: [communities.id] }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  author: one(users, { fields: [messages.authorId], references: [users.id] }),
  community: one(communities, { fields: [messages.communityId], references: [communities.id] }),
  replyTo: one(messages, { fields: [messages.replyToId], references: [messages.id] }),
}));

export const pollsRelations = relations(polls, ({ one, many }) => ({
  creator: one(users, { fields: [polls.createdBy], references: [users.id] }),
  community: one(communities, { fields: [polls.communityId], references: [communities.id] }),
  votes: many(pollVotes),
}));

export const pollVotesRelations = relations(pollVotes, ({ one }) => ({
  poll: one(polls, { fields: [pollVotes.pollId], references: [polls.id] }),
  voter: one(users, { fields: [pollVotes.voterId], references: [users.id] }),
}));

// Zod schemas for validation
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  lastActive: true,
  isOnline: true,
});

export const insertCommunitySchema = createInsertSchema(communities).omit({
  id: true,
  createdAt: true,
  isActive: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export const insertPollSchema = createInsertSchema(polls).omit({
  id: true,
  createdAt: true,
  isActive: true,
});

export const insertPollVoteSchema = createInsertSchema(pollVotes).omit({
  id: true,
  votedAt: true,
});

export const insertCommunityMembershipSchema = createInsertSchema(communityMemberships).omit({
  id: true,
  joinedAt: true,
  lastActive: true,
  isActive: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Community = typeof communities.$inferSelect;
export type InsertCommunity = z.infer<typeof insertCommunitySchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Poll = typeof polls.$inferSelect;
export type InsertPoll = z.infer<typeof insertPollSchema>;
export type PollVote = typeof pollVotes.$inferSelect;
export type InsertPollVote = z.infer<typeof insertPollVoteSchema>;
export type CommunityMembership = typeof communityMemberships.$inferSelect;
export type InsertCommunityMembership = z.infer<typeof insertCommunityMembershipSchema>;
export type FederationNode = typeof federationNodes.$inferSelect;
export type SecurityEvent = typeof securityEvents.$inferSelect;
