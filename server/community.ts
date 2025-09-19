import { IStorage } from './storage';
import { CryptoService, CommunityKeys, ContextualIdentity } from './crypto';
import { Community, CommunityMembership, Message, Poll } from '@shared/schema';

export interface CommunityStats {
  memberCount: number;
  messageCount: number;
  activePollCount: number;
  onlineMemberCount: number;
  lastActivity: Date;
}

export interface MemberActivity {
  userId: string;
  username: string;
  role: string;
  lastActive: Date;
  messageCount: number;
  voteCount: number;
  contextualIdentity: ContextualIdentity;
}

export interface CommunityHealth {
  score: number; // 0-100
  factors: {
    memberEngagement: number;
    governanceParticipation: number;
    securityCompliance: number;
    contentQuality: number;
  };
  recommendations: string[];
}

export class CommunityService {
  constructor(
    private storage: IStorage,
    private cryptoService: CryptoService
  ) {}

  /**
   * Create a new community with proper encryption setup
   */
  async createCommunity(
    creatorId: string,
    name: string,
    description: string,
    securityLevel: 'standard' | 'high' | 'maximum' = 'high'
  ): Promise<Community> {
    // Generate community encryption keys
    const encryptionKeys = await this.cryptoService.generateCommunityKeys();
    
    // Set governance rules based on security level
    const governanceRules = this.getGovernanceRules(securityLevel);
    
    // Create community
    const community = await this.storage.createCommunity({
      name,
      description,
      createdBy: creatorId,
      securityLevel,
      maxMembers: securityLevel === 'maximum' ? 100 : securityLevel === 'high' ? 250 : 500,
      encryptionKeys,
      governanceRules,
      federationSettings: {
        allowDiscovery: securityLevel !== 'maximum',
        allowFederation: securityLevel === 'standard',
        requireInviteApproval: securityLevel !== 'standard'
      }
    });

    // Add creator as moderator
    const contextualIdentity = await this.cryptoService.generateContextualIdentity(creatorId, community.id);
    
    await this.storage.addCommunityMember({
      userId: creatorId,
      communityId: community.id,
      role: 'moderator',
      permissions: ['read', 'write', 'moderate', 'invite', 'govern'],
      contextualIdentity
    });

    // Log security event
    await this.storage.logSecurityEvent({
      userId: creatorId,
      communityId: community.id,
      eventType: 'community_created',
      eventData: {
        name,
        securityLevel,
        governanceRules
      },
      severity: 'info'
    });

    return community;
  }

  /**
   * Join community with invite code
   */
  async joinCommunity(userId: string, inviteCode: string): Promise<{
    community: Community;
    membership: CommunityMembership;
  }> {
    // Validate invite code
    const validation = this.cryptoService.validateInviteCode(inviteCode);
    if (!validation.valid) {
      throw new Error('Invalid invite code format');
    }
    
    if (validation.expired) {
      throw new Error('Invite code has expired');
    }

    // Find community by invite code
    const community = await this.storage.getCommunityByInviteCode(inviteCode);
    if (!community) {
      throw new Error('Community not found or invite expired');
    }

    // Check if already a member
    const existingMemberships = await this.storage.getUserCommunities(userId);
    const existingMembership = existingMemberships.find(m => m.communityId === community.id);
    
    if (existingMembership) {
      throw new Error('Already a member of this community');
    }

    // Check member limit
    const currentMembers = await this.storage.getCommunityMembers(community.id);
    if (currentMembers.length >= community.maxMembers) {
      throw new Error('Community has reached maximum member limit');
    }

    // Generate contextual identity
    const contextualIdentity = await this.cryptoService.generateContextualIdentity(userId, community.id);
    
    // Add member with observer role by default
    const membership = await this.storage.addCommunityMember({
      userId,
      communityId: community.id,
      role: 'observer',
      permissions: ['read'],
      contextualIdentity
    });

    // Log security event
    await this.storage.logSecurityEvent({
      userId,
      communityId: community.id,
      eventType: 'member_joined',
      eventData: {
        inviteCode: inviteCode.slice(0, 20) + '...',
        role: 'observer'
      },
      severity: 'info'
    });

    return { community, membership };
  }

  /**
   * Generate secure invite code with expiration
   */
  async generateInviteCode(
    communityId: string,
    generatedBy: string,
    expiryMinutes: number = 15
  ): Promise<string> {
    // Check if user has invite permission
    const memberships = await this.storage.getUserCommunities(generatedBy);
    const membership = memberships.find(m => m.communityId === communityId);
    
    if (!membership || !membership.permissions.includes('invite')) {
      throw new Error('No permission to generate invites');
    }

    // Generate and store invite code
    const inviteCode = await this.storage.generateInviteCode(communityId, expiryMinutes);

    // Log security event
    await this.storage.logSecurityEvent({
      userId: generatedBy,
      communityId,
      eventType: 'invite_generated',
      eventData: {
        expiryMinutes,
        generatedBy: membership.contextualIdentity
      },
      severity: 'info'
    });

    return inviteCode;
  }

  /**
   * Update member role and permissions
   */
  async updateMemberRole(
    communityId: string,
    targetUserId: string,
    newRole: string,
    updatedBy: string
  ): Promise<void> {
    // Check if updater has moderation permission
    const updaterMemberships = await this.storage.getUserCommunities(updatedBy);
    const updaterMembership = updaterMemberships.find(m => m.communityId === communityId);
    
    if (!updaterMembership || !updaterMembership.permissions.includes('moderate')) {
      throw new Error('No permission to update member roles');
    }

    // Get new permissions based on role
    const permissions = this.getRolePermissions(newRole);
    
    await this.storage.updateMemberRole(targetUserId, communityId, newRole, permissions);

    // Log security event
    await this.storage.logSecurityEvent({
      userId: updatedBy,
      communityId,
      eventType: 'member_role_updated',
      eventData: {
        targetUserId,
        newRole,
        permissions,
        updatedBy: updaterMembership.contextualIdentity
      },
      severity: 'info'
    });
  }

  /**
   * Get community statistics
   */
  async getCommunityStats(communityId: string): Promise<CommunityStats> {
    const members = await this.storage.getCommunityMembers(communityId);
    const messages = await this.storage.getCommunityMessages(communityId, 1000);
    const polls = await this.storage.getCommunityPolls(communityId);
    
    // Count online members (simplified - would need WebSocket integration)
    const onlineMemberCount = members.filter(m => m.lastActive > new Date(Date.now() - 5 * 60 * 1000)).length;
    
    // Find last activity
    const lastMessage = messages[0];
    const lastPoll = polls[0];
    const lastActivity = new Date(Math.max(
      lastMessage?.createdAt?.getTime() || 0,
      lastPoll?.createdAt?.getTime() || 0,
      ...members.map(m => m.lastActive?.getTime() || 0)
    ));

    return {
      memberCount: members.length,
      messageCount: messages.length,
      activePollCount: polls.filter(p => p.isActive && p.expiresAt > new Date()).length,
      onlineMemberCount,
      lastActivity
    };
  }

  /**
   * Get member activity analytics
   */
  async getMemberActivity(communityId: string, days: number = 30): Promise<MemberActivity[]> {
    const members = await this.storage.getCommunityMembers(communityId);
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    const activities: MemberActivity[] = [];
    
    for (const member of members) {
      // Get user's messages in this community
      const messages = await this.storage.getCommunityMessages(communityId, 1000);
      const userMessages = messages.filter(m => 
        m.authorId === member.userId && 
        m.createdAt >= cutoffDate
      );

      // Get user's votes
      const polls = await this.storage.getCommunityPolls(communityId);
      let voteCount = 0;
      for (const poll of polls) {
        const votes = await this.storage.getPollResults(poll.id);
        voteCount += votes.filter(v => v.voterId === member.userId).length;
      }

      activities.push({
        userId: member.userId,
        username: `Agent-${member.userId.slice(0, 6)}`, // Anonymized
        role: member.role,
        lastActive: member.lastActive,
        messageCount: userMessages.length,
        voteCount,
        contextualIdentity: member.contextualIdentity as ContextualIdentity
      });
    }

    return activities.sort((a, b) => b.lastActive.getTime() - a.lastActive.getTime());
  }

  /**
   * Assess community health
   */
  async assessCommunityHealth(communityId: string): Promise<CommunityHealth> {
    const stats = await this.getCommunityStats(communityId);
    const activities = await this.getMemberActivity(communityId, 7); // Last 7 days
    const community = await this.storage.getCommunity(communityId);
    
    if (!community) {
      throw new Error('Community not found');
    }

    // Calculate engagement score (0-100)
    const activeMembers = activities.filter(a => a.lastActive > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
    const memberEngagement = Math.min(100, (activeMembers.length / stats.memberCount) * 100);

    // Calculate governance participation
    const totalVotes = activities.reduce((sum, a) => sum + a.voteCount, 0);
    const governanceParticipation = Math.min(100, (totalVotes / stats.memberCount) * 20);

    // Security compliance (based on security events)
    const securityEvents = await this.storage.getSecurityEvents(undefined, communityId);
    const criticalEvents = securityEvents.filter(e => e.severity === 'critical').length;
    const securityCompliance = Math.max(0, 100 - criticalEvents * 10);

    // Content quality (messages per active member)
    const avgMessagesPerMember = activeMembers.length > 0 ? stats.messageCount / activeMembers.length : 0;
    const contentQuality = Math.min(100, avgMessagesPerMember * 10);

    const factors = {
      memberEngagement,
      governanceParticipation,
      securityCompliance,
      contentQuality
    };

    // Overall score
    const score = Math.round(
      (memberEngagement * 0.3) +
      (governanceParticipation * 0.3) +
      (securityCompliance * 0.3) +
      (contentQuality * 0.1)
    );

    // Generate recommendations
    const recommendations: string[] = [];
    if (memberEngagement < 50) {
      recommendations.push('Encourage more member participation through events and discussions');
    }
    if (governanceParticipation < 30) {
      recommendations.push('Create more polls and governance decisions to increase democratic participation');
    }
    if (securityCompliance < 80) {
      recommendations.push('Review security settings and address any critical security issues');
    }
    if (contentQuality < 40) {
      recommendations.push('Foster higher quality discussions and knowledge sharing');
    }

    return {
      score,
      factors,
      recommendations
    };
  }

  /**
   * Rotate community encryption keys
   */
  async rotateCommunityKeys(communityId: string, initiatedBy: string): Promise<void> {
    // Check if user has moderation permission
    const memberships = await this.storage.getUserCommunities(initiatedBy);
    const membership = memberships.find(m => m.communityId === communityId);
    
    if (!membership || !membership.permissions.includes('moderate')) {
      throw new Error('No permission to rotate keys');
    }

    const community = await this.storage.getCommunity(communityId);
    if (!community) {
      throw new Error('Community not found');
    }

    // Rotate keys
    const currentKeys = community.encryptionKeys as CommunityKeys;
    const newKeys = this.cryptoService.rotateCommunityKeys(currentKeys);
    
    await this.storage.updateCommunityKeys(communityId, newKeys);

    // Log security event
    await this.storage.logSecurityEvent({
      userId: initiatedBy,
      communityId,
      eventType: 'keys_rotated',
      eventData: {
        keyVersion: newKeys.keyVersion,
        initiatedBy: membership.contextualIdentity
      },
      severity: 'info'
    });
  }

  /**
   * Emergency community lockdown
   */
  async emergencyLockdown(communityId: string, initiatedBy: string, reason: string): Promise<void> {
    // Check if user has moderation permission
    const memberships = await this.storage.getUserCommunities(initiatedBy);
    const membership = memberships.find(m => m.communityId === communityId);
    
    if (!membership || !membership.permissions.includes('moderate')) {
      throw new Error('No permission to initiate lockdown');
    }

    // Rotate keys immediately
    await this.rotateCommunityKeys(communityId, initiatedBy);

    // Log critical security event
    await this.storage.logSecurityEvent({
      userId: initiatedBy,
      communityId,
      eventType: 'emergency_lockdown',
      eventData: {
        reason,
        initiatedBy: membership.contextualIdentity,
        timestamp: new Date()
      },
      severity: 'critical'
    });
  }

  /**
   * Get governance rules based on security level
   */
  private getGovernanceRules(securityLevel: string): Record<string, any> {
    switch (securityLevel) {
      case 'maximum':
        return {
          votingThreshold: 80,
          quorumRequired: 75,
          memberApprovalRequired: true,
          autoKeyRotation: true,
          keyRotationHours: 12,
          maxInviteExpiry: 5, // minutes
          requireProof: true
        };
      case 'high':
        return {
          votingThreshold: 65,
          quorumRequired: 60,
          memberApprovalRequired: true,
          autoKeyRotation: true,
          keyRotationHours: 24,
          maxInviteExpiry: 15,
          requireProof: false
        };
      default: // standard
        return {
          votingThreshold: 50,
          quorumRequired: 40,
          memberApprovalRequired: false,
          autoKeyRotation: false,
          keyRotationHours: 168, // 7 days
          maxInviteExpiry: 60,
          requireProof: false
        };
    }
  }

  /**
   * Get permissions based on role
   */
  private getRolePermissions(role: string): string[] {
    switch (role) {
      case 'moderator':
        return ['read', 'write', 'moderate', 'invite', 'govern'];
      case 'contributor':
        return ['read', 'write', 'invite'];
      case 'observer':
      default:
        return ['read'];
    }
  }
}
