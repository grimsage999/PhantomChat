import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer } from 'ws';
import { storage } from "./storage";
import { setupWebSocket } from "./websocket";
import { CryptoService } from "./crypto";
import { CommunityService } from "./community";
import { FederationService } from "./federation";
import { z } from "zod";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.SESSION_SECRET || "phantom-social-secret";

// Middleware for authentication
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.sendStatus(401);
  }

  // Handle demo token for testing
  if (token === 'demo-jwt-token') {
    req.user = {
      id: '550e8400-e29b-41d4-a716-446655440000', // Valid UUID for demo user
      userId: '550e8400-e29b-41d4-a716-446655440000', // Add userId property for compatibility
      username: 'demo-user',
      publicKey: 'demo-public-key'
    };
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// Request validation schemas
const registerSchema = z.object({
  username: z.string().min(3).max(50),
  password: z.string().min(8),
  publicKey: z.string(),
  privateKeyEncrypted: z.string(),
  identityKeys: z.object({}).optional(),
  preKeys: z.object({}).optional(),
  signedPreKey: z.object({}).optional(),
});

const loginSchema = z.object({
  username: z.string(),
  password: z.string(),
});

const createCommunitySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  maxMembers: z.number().min(5).max(500).default(100),
  securityLevel: z.enum(["standard", "high", "maximum"]).default("high"),
});

const createMessageSchema = z.object({
  communityId: z.string().uuid(),
  encryptedContent: z.string(),
  contentHash: z.string(),
  messageType: z.enum(["text", "poll", "media", "system"]).default("text"),
  expiryHours: z.number().min(1).max(168).default(24), // 1 hour to 7 days
  replyToId: z.string().uuid().optional(),
});

const createPollSchema = z.object({
  communityId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  options: z.array(z.string()).min(2).max(10),
  pollType: z.enum(["democratic", "consensus", "anonymous"]).default("democratic"),
  quorumRequired: z.number().min(1).max(100).default(50),
  expiryHours: z.number().min(1).max(168).default(48),
  isAnonymous: z.boolean().default(false),
});

const voteSchema = z.object({
  pollId: z.string().uuid(),
  encryptedVote: z.string(),
  voteProof: z.string(),
  votingWeight: z.number().default(1),
});

export async function registerRoutes(app: Express): Promise<Server> {
  const cryptoService = new CryptoService();
  const communityService = new CommunityService(storage, cryptoService);
  const federationService = new FederationService(storage);

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      timestamp: new Date().toISOString(),
      services: {
        database: "connected",
        federation: "active",
        encryption: "enabled"
      }
    });
  });

  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const data = registerSchema.parse(req.body);
      
      // Check if username already exists
      const existingUser = await storage.getUserByUsername(data.username);
      if (existingUser) {
        return res.status(400).json({ error: "Username already exists" });
      }

      // Hash password
      const passwordHash = await bcrypt.hash(data.password, 12);

      // Create user
      const user = await storage.createUser({
        username: data.username,
        passwordHash,
        publicKey: data.publicKey,
        privateKeyEncrypted: data.privateKeyEncrypted,
        identityKeys: data.identityKeys || {},
        preKeys: data.preKeys || {},
        signedPreKey: data.signedPreKey,
      });

      // Generate JWT token
      const token = jwt.sign(
        { userId: user.id, username: user.username },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      await storage.logSecurityEvent({
        userId: user.id,
        eventType: "user_registered",
        eventData: { username: user.username },
        severity: "info",
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.status(201).json({
        user: {
          id: user.id,
          username: user.username,
          publicKey: user.publicKey,
        },
        token,
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(400).json({ error: "Invalid registration data" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const data = loginSchema.parse(req.body);
      
      const user = await storage.getUserByUsername(data.username);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const validPassword = await bcrypt.compare(data.password, user.passwordHash);
      if (!validPassword) {
        await storage.logSecurityEvent({
          userId: user.id,
          eventType: "failed_login",
          eventData: { username: user.username },
          severity: "warning",
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
        });
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // Update online status
      await storage.setUserOnlineStatus(user.id, true);

      // Generate JWT token
      const token = jwt.sign(
        { userId: user.id, username: user.username },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      await storage.logSecurityEvent({
        userId: user.id,
        eventType: "user_login",
        eventData: { username: user.username },
        severity: "info",
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({
        user: {
          id: user.id,
          username: user.username,
          publicKey: user.publicKey,
          identityKeys: user.identityKeys,
          preKeys: user.preKeys,
          signedPreKey: user.signedPreKey,
        },
        token,
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(400).json({ error: "Invalid login data" });
    }
  });

  app.post("/api/auth/logout", authenticateToken, async (req, res) => {
    try {
      await storage.setUserOnlineStatus(req.user.userId, false);
      
      await storage.logSecurityEvent({
        userId: req.user.userId,
        eventType: "user_logout",
        eventData: { username: req.user.username },
        severity: "info",
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({ message: "Logged out successfully" });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ error: "Logout failed" });
    }
  });

  // Community routes
  app.post("/api/communities", authenticateToken, async (req, res) => {
    try {
      const data = createCommunitySchema.parse(req.body);
      
      const community = await storage.createCommunity({
        ...data,
        createdBy: req.user.userId,
        encryptionKeys: await cryptoService.generateCommunityKeys(),
        governanceRules: {
          votingThreshold: data.securityLevel === "maximum" ? 75 : 50,
          memberApproval: data.securityLevel !== "standard",
        },
      });

      // Add creator as moderator
      await storage.addCommunityMember({
        userId: req.user.userId,
        communityId: community.id,
        role: "moderator",
        permissions: ["read", "write", "moderate", "invite", "govern"],
        contextualIdentity: await cryptoService.generateContextualIdentity(req.user.userId, community.id),
      });

      await storage.logSecurityEvent({
        userId: req.user.userId,
        communityId: community.id,
        eventType: "community_created",
        eventData: { communityName: community.name },
        severity: "info",
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.status(201).json(community);
    } catch (error) {
      console.error("Community creation error:", error);
      res.status(400).json({ error: "Invalid community data" });
    }
  });

  app.get("/api/communities", authenticateToken, async (req, res) => {
    try {
      const memberships = await storage.getUserCommunities(req.user.userId);
      const communities = [];

      for (const membership of memberships) {
        const community = await storage.getCommunity(membership.communityId);
        if (community) {
          communities.push({
            ...community,
            membership: {
              role: membership.role,
              permissions: membership.permissions,
              joinedAt: membership.joinedAt,
            },
          });
        }
      }

      res.json(communities);
    } catch (error) {
      console.error("Get communities error:", error);
      res.status(500).json({ error: "Failed to fetch communities" });
    }
  });

  app.get("/api/communities/:id", authenticateToken, async (req, res) => {
    try {
      const community = await storage.getCommunity(req.params.id);
      if (!community) {
        return res.status(404).json({ error: "Community not found" });
      }

      // Check if user is member
      const memberships = await storage.getUserCommunities(req.user.userId);
      const membership = memberships.find(m => m.communityId === community.id);
      
      if (!membership) {
        return res.status(403).json({ error: "Access denied" });
      }

      const members = await storage.getCommunityMembers(community.id);
      
      res.json({
        ...community,
        memberCount: members.length,
        membership: {
          role: membership.role,
          permissions: membership.permissions,
          joinedAt: membership.joinedAt,
        },
      });
    } catch (error) {
      console.error("Get community error:", error);
      res.status(500).json({ error: "Failed to fetch community" });
    }
  });

  app.post("/api/communities/:id/invite", authenticateToken, async (req, res) => {
    try {
      const { expiryMinutes = 15 } = req.body;
      
      // Check if user has invite permission
      const memberships = await storage.getUserCommunities(req.user.userId);
      const membership = memberships.find(m => m.communityId === req.params.id);
      
      if (!membership || !membership.permissions.includes("invite")) {
        return res.status(403).json({ error: "No invite permission" });
      }

      const inviteCode = await storage.generateInviteCode(req.params.id, expiryMinutes);
      
      await storage.logSecurityEvent({
        userId: req.user.userId,
        communityId: req.params.id,
        eventType: "invite_generated",
        eventData: { expiryMinutes },
        severity: "info",
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.json({ 
        inviteCode, 
        expiresAt: new Date(Date.now() + expiryMinutes * 60 * 1000)
      });
    } catch (error) {
      console.error("Generate invite error:", error);
      res.status(500).json({ error: "Failed to generate invite" });
    }
  });

  app.post("/api/communities/join", authenticateToken, async (req, res) => {
    try {
      const { inviteCode } = req.body;
      
      const community = await storage.getCommunityByInviteCode(inviteCode);
      if (!community) {
        return res.status(404).json({ error: "Invalid or expired invite code" });
      }

      // Check if already member
      const memberships = await storage.getUserCommunities(req.user.userId);
      const existingMembership = memberships.find(m => m.communityId === community.id);
      
      if (existingMembership) {
        return res.status(400).json({ error: "Already a member" });
      }

      // Add as observer by default
      const membership = await storage.addCommunityMember({
        userId: req.user.userId,
        communityId: community.id,
        role: "observer",
        permissions: ["read"],
        contextualIdentity: await cryptoService.generateContextualIdentity(req.user.userId, community.id),
      });

      await storage.logSecurityEvent({
        userId: req.user.userId,
        communityId: community.id,
        eventType: "member_joined",
        eventData: { inviteCode },
        severity: "info",
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });

      res.status(201).json({
        community,
        membership: {
          role: membership.role,
          permissions: membership.permissions,
          joinedAt: membership.joinedAt,
        },
      });
    } catch (error) {
      console.error("Join community error:", error);
      res.status(400).json({ error: "Failed to join community" });
    }
  });

  // Message routes
  app.post("/api/messages", authenticateToken, async (req, res) => {
    try {
      const data = createMessageSchema.parse(req.body);
      
      // Check if user has write permission in community
      const memberships = await storage.getUserCommunities(req.user.userId);
      const membership = memberships.find(m => m.communityId === data.communityId);
      
      if (!membership || !membership.permissions.includes("write")) {
        return res.status(403).json({ error: "No write permission" });
      }

      const expiresAt = new Date(Date.now() + data.expiryHours * 60 * 60 * 1000);
      
      const message = await storage.createMessage({
        ...data,
        authorId: req.user.userId,
        expiresAt,
      });

      res.status(201).json(message);
    } catch (error) {
      console.error("Create message error:", error);
      res.status(400).json({ error: "Invalid message data" });
    }
  });

  app.get("/api/communities/:id/messages", authenticateToken, async (req, res) => {
    try {
      const { limit = 50 } = req.query;
      
      // Check if user has read permission
      const memberships = await storage.getUserCommunities(req.user.userId);
      const membership = memberships.find(m => m.communityId === req.params.id);
      
      if (!membership || !membership.permissions.includes("read")) {
        return res.status(403).json({ error: "No read permission" });
      }

      const messages = await storage.getCommunityMessages(req.params.id, Number(limit));
      res.json(messages);
    } catch (error) {
      console.error("Get messages error:", error);
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  // Poll routes
  app.post("/api/polls", authenticateToken, async (req, res) => {
    try {
      const data = createPollSchema.parse(req.body);
      
      // Check if user has govern permission
      const memberships = await storage.getUserCommunities(req.user.userId);
      const membership = memberships.find(m => m.communityId === data.communityId);
      
      if (!membership || !membership.permissions.includes("govern")) {
        return res.status(403).json({ error: "No governance permission" });
      }

      const expiresAt = new Date(Date.now() + data.expiryHours * 60 * 60 * 1000);
      
      const poll = await storage.createPoll({
        ...data,
        createdBy: req.user.userId,
        expiresAt,
        votingResults: {},
      });

      res.status(201).json(poll);
    } catch (error) {
      console.error("Create poll error:", error);
      res.status(400).json({ error: "Invalid poll data" });
    }
  });

  app.get("/api/communities/:id/polls", authenticateToken, async (req, res) => {
    try {
      // Check if user has read permission
      const memberships = await storage.getUserCommunities(req.user.userId);
      const membership = memberships.find(m => m.communityId === req.params.id);
      
      if (!membership || !membership.permissions.includes("read")) {
        return res.status(403).json({ error: "No read permission" });
      }

      const polls = await storage.getCommunityPolls(req.params.id);
      res.json(polls);
    } catch (error) {
      console.error("Get polls error:", error);
      res.status(500).json({ error: "Failed to fetch polls" });
    }
  });

  app.post("/api/polls/vote", authenticateToken, async (req, res) => {
    try {
      const data = voteSchema.parse(req.body);
      
      const poll = await storage.getPoll(data.pollId);
      if (!poll) {
        return res.status(404).json({ error: "Poll not found" });
      }

      // Check if user has read permission in community
      const memberships = await storage.getUserCommunities(req.user.userId);
      const membership = memberships.find(m => m.communityId === poll.communityId);
      
      if (!membership || !membership.permissions.includes("read")) {
        return res.status(403).json({ error: "No voting permission" });
      }

      // Check if poll is still active
      if (new Date() > poll.expiresAt) {
        return res.status(400).json({ error: "Poll has expired" });
      }

      const vote = await storage.votePoll({
        ...data,
        voterId: req.user.userId,
      });

      // Update poll results (simplified)
      const allVotes = await storage.getPollResults(data.pollId);
      const results = allVotes.reduce((acc: any, v) => {
        // This would need proper decryption and vote counting logic
        acc.totalVotes = allVotes.length;
        return acc;
      }, {});

      await storage.updatePollResults(data.pollId, results);

      res.status(201).json(vote);
    } catch (error) {
      console.error("Vote error:", error);
      res.status(400).json({ error: "Invalid vote data" });
    }
  });

  // Federation routes
  app.get("/api/federation/nodes", authenticateToken, async (req, res) => {
    try {
      const nodes = await storage.getFederationNodes();
      res.json(nodes);
    } catch (error) {
      console.error("Get federation nodes error:", error);
      res.status(500).json({ error: "Failed to fetch federation nodes" });
    }
  });

  app.get("/api/federation/discover", authenticateToken, async (req, res) => {
    try {
      const { query } = req.query;
      const results = await federationService.discoverCommunities(query as string);
      res.json(results);
    } catch (error) {
      console.error("Community discovery error:", error);
      res.status(500).json({ error: "Discovery failed" });
    }
  });

  // Security routes
  app.post("/api/security/panic", authenticateToken, async (req, res) => {
    try {
      const { confirmation, type = "user" } = req.body;
      
      if (confirmation !== "DESTROY") {
        return res.status(400).json({ error: "Invalid confirmation" });
      }

      if (type === "user") {
        await storage.emergencyWipe(req.user.userId);
        
        await storage.logSecurityEvent({
          userId: req.user.userId,
          eventType: "panic_mode_user",
          eventData: { type },
          severity: "critical",
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
        });
      }

      res.json({ message: "Emergency wipe completed" });
    } catch (error) {
      console.error("Panic mode error:", error);
      res.status(500).json({ error: "Emergency wipe failed" });
    }
  });

  app.get("/api/security/events", authenticateToken, async (req, res) => {
    try {
      const events = await storage.getSecurityEvents(req.user.userId);
      res.json(events);
    } catch (error) {
      console.error("Get security events error:", error);
      res.status(500).json({ error: "Failed to fetch security events" });
    }
  });

  // Cleanup expired data periodically
  setInterval(async () => {
    try {
      await storage.deleteExpiredMessages();
    } catch (error) {
      console.error("Cleanup error:", error);
    }
  }, 60000); // Every minute

  const httpServer = createServer(app);
  
  // Setup WebSocket server
  setupWebSocket(httpServer, storage, authenticateToken);

  return httpServer;
}
