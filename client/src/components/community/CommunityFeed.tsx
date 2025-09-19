import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import SecurityIndicator from "@/components/security/SecurityIndicator";

interface CommunityFeedProps {
  communityId: string;
  activeTab: 'feed' | 'polls' | 'resources' | 'members';
}

interface Message {
  id: string;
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

interface Poll {
  id: string;
  title: string;
  description: string;
  options: string[];
  pollType: string;
  votingResults: any;
  quorumRequired: number;
  expiresAt: string;
  createdAt: string;
  isActive: boolean;
  isAnonymous: boolean;
}

export default function CommunityFeed({ communityId, activeTab }: CommunityFeedProps) {
  const [expandedPolls, setExpandedPolls] = useState<Set<string>>(new Set());

  // Query messages
  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: [`/api/communities/${communityId}/messages`],
    enabled: activeTab === 'feed',
  });

  // Query polls
  const { data: polls = [], isLoading: pollsLoading } = useQuery({
    queryKey: [`/api/communities/${communityId}/polls`],
    enabled: activeTab === 'polls',
  });

  const handleReaction = async (messageId: string, reaction: string) => {
    // TODO: Implement reaction functionality
    console.log('React to message:', messageId, reaction);
  };

  const handleVote = async (pollId: string, option: string) => {
    // TODO: Implement voting functionality
    console.log('Vote on poll:', pollId, option);
  };

  const togglePollExpansion = (pollId: string) => {
    const newExpanded = new Set(expandedPolls);
    if (newExpanded.has(pollId)) {
      newExpanded.delete(pollId);
    } else {
      newExpanded.add(pollId);
    }
    setExpandedPolls(newExpanded);
  };

  const formatTimeRemaining = (expiresAt: string) => {
    const now = new Date();
    const expiry = new Date(expiresAt);
    const diff = expiry.getTime() - now.getTime();
    
    if (diff <= 0) return 'Expired';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const getExpiryStatus = (expiresAt: string) => {
    const now = new Date();
    const expiry = new Date(expiresAt);
    const diff = expiry.getTime() - now.getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    
    if (minutes <= 0) return 'expired';
    if (minutes <= 60) return 'urgent';
    if (minutes <= 360) return 'warning';
    return 'normal';
  };

  if (activeTab === 'feed') {
    if (messagesLoading) {
      return (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex items-center space-x-2 text-muted-foreground">
            <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
            <span>Loading messages...</span>
          </div>
        </div>
      );
    }

    return (
      <div className="flex-1 overflow-y-auto p-4 space-y-4" data-testid="community-feed">
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
                <path d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z"/>
              </svg>
            </div>
            <h3 className="text-lg font-semibold mb-2">No messages yet</h3>
            <p className="text-muted-foreground">Start the conversation with your first message</p>
          </div>
        ) : (
          messages.map((message: Message) => (
            <div key={message.id} className="bg-card rounded-lg border border-border p-4">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center text-sm font-mono">
                  {message.author.username.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="font-medium text-sm">{message.author.username}</span>
                    <svg className="w-3 h-3 text-primary" fill="currentColor" viewBox="0 0 20 20" title="Verified Member">
                      <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                    </svg>
                    <span className="text-xs text-muted-foreground">
                      {new Date(message.createdAt).toLocaleTimeString()}
                    </span>
                    
                    {/* Expiry Timer */}
                    <div className={`flex items-center space-x-1 ${
                      getExpiryStatus(message.expiresAt) === 'urgent' ? 'text-destructive' :
                      getExpiryStatus(message.expiresAt) === 'warning' ? 'text-warning' :
                      'text-muted-foreground'
                    }`}>
                      <svg className={`w-3 h-3 ${
                        getExpiryStatus(message.expiresAt) === 'urgent' ? 'animate-countdown' : ''
                      }`} fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V5z"/>
                      </svg>
                      <span className="text-xs font-mono">
                        {formatTimeRemaining(message.expiresAt)}
                      </span>
                    </div>
                  </div>
                  
                  <div className="mb-3">
                    <p className="text-sm">{message.encryptedContent}</p>
                  </div>

                  {/* Post Actions */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleReaction(message.id, 'like')}
                        data-testid={`like-message-${message.id}`}
                      >
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M2 10.5a1.5 1.5 0 113 0v6a1.5 1.5 0 01-3 0v-6zM6 10.333v5.43a2 2 0 001.106 1.79l.05.025A4 4 0 008.943 18h5.416a2 2 0 001.962-1.608l1.2-6A2 2 0 0015.56 8H12V4a2 2 0 00-2-2 1 1 0 00-1 1v.667a4 4 0 01-.8 2.4L6.8 7.933a4 4 0 00-.8 2.4z"/>
                        </svg>
                        <span className="text-xs">{message.reactions?.like || 0}</span>
                      </Button>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        data-testid={`reply-message-${message.id}`}
                      >
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z"/>
                        </svg>
                        <span className="text-xs">Reply</span>
                      </Button>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        data-testid={`share-message-${message.id}`}
                      >
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M15 8a3 3 0 10-2.977-2.63l-4.94 2.47a3 3 0 100 4.319l4.94 2.47a3 3 0 10.895-1.789l-4.94-2.47a3.027 3.027 0 000-.74l4.94-2.47C13.456 7.68 14.19 8 15 8z"/>
                        </svg>
                        <span className="text-xs">Share</span>
                      </Button>
                    </div>
                    
                    <SecurityIndicator 
                      status="active"
                      label="E2E encrypted • Self-destructs"
                      className="text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (activeTab === 'polls') {
    if (pollsLoading) {
      return (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex items-center space-x-2 text-muted-foreground">
            <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
            <span>Loading polls...</span>
          </div>
        </div>
      );
    }

    return (
      <div className="flex-1 overflow-y-auto p-4 space-y-4" data-testid="community-polls">
        {polls.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <h3 className="text-lg font-semibold mb-2">No polls yet</h3>
            <p className="text-muted-foreground">Community democracy starts with your first poll</p>
          </div>
        ) : (
          polls.map((poll: Poll) => (
            <div key={poll.id} className="bg-card rounded-lg border border-border p-4">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-sm font-mono text-primary-foreground">
                  📊
                </div>
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="font-medium text-sm">Community Poll</span>
                    <Badge variant={poll.isActive ? "default" : "secondary"}>
                      {poll.isActive ? 'Active' : 'Closed'}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {new Date(poll.createdAt).toLocaleTimeString()}
                    </span>
                    <div className="flex items-center space-x-1 text-primary">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V5z"/>
                      </svg>
                      <span className="text-xs font-mono">
                        {formatTimeRemaining(poll.expiresAt)}
                      </span>
                    </div>
                  </div>
                  
                  <div className="mb-4">
                    <h3 className="text-sm font-medium mb-2">{poll.title}</h3>
                    {poll.description && (
                      <p className="text-sm text-muted-foreground mb-3">{poll.description}</p>
                    )}

                    {/* Voting Options */}
                    <div className="space-y-2 mb-3">
                      {poll.options.map((option, index) => (
                        <Button
                          key={index}
                          variant="outline"
                          className="w-full justify-between text-left h-auto p-3"
                          onClick={() => handleVote(poll.id, option)}
                          disabled={!poll.isActive}
                          data-testid={`poll-option-${poll.id}-${index}`}
                        >
                          <span className="text-sm">{option}</span>
                          <div className="flex items-center space-x-2 text-xs">
                            <span className="font-mono">
                              {poll.votingResults?.options?.[index]?.votes || 0} votes
                            </span>
                            <div className="w-16 bg-muted h-2 rounded-full">
                              <div 
                                className="bg-primary h-full rounded-full" 
                                style={{
                                  width: `${poll.votingResults?.options?.[index]?.percentage || 0}%`
                                }}
                              />
                            </div>
                            <span>{poll.votingResults?.options?.[index]?.percentage || 0}%</span>
                          </div>
                        </Button>
                      ))}
                    </div>

                    {/* Vote Status */}
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2 text-muted-foreground">
                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        <span>
                          {poll.votingResults?.totalVotes || 0} members voted • 
                          Quorum: {poll.quorumRequired}%
                        </span>
                      </div>
                      {poll.votingResults?.consensusReached && (
                        <div className="text-primary font-medium">
                          <span>Consensus reached</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Poll Actions */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => togglePollExpansion(poll.id)}
                        data-testid={`poll-details-${poll.id}`}
                      >
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z"/>
                        </svg>
                        <span className="text-xs">View details</span>
                      </Button>
                    </div>
                    
                    <SecurityIndicator 
                      status="active"
                      label="Zero-knowledge voting • Cryptographically verified"
                      className="text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  // Other tabs (resources, members) - placeholder content
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto">
          <svg className="w-8 h-8 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
            <path d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 4a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2V8z"/>
          </svg>
        </div>
        <h3 className="text-lg font-semibold">Coming Soon</h3>
        <p className="text-muted-foreground">
          {activeTab === 'resources' && 'Resource sharing and collaborative documents'}
          {activeTab === 'members' && 'Member directory and management'}
        </p>
      </div>
    </div>
  );
}
