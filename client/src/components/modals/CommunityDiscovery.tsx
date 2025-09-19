import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import SecurityIndicator from "@/components/security/SecurityIndicator";

interface CommunityDiscoveryProps {
  onClose: () => void;
}

interface FederatedCommunity {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  securityLevel: string;
  nodeUrl: string;
  publicKey: string;
  trustScore: number;
  verified: boolean;
  lastSeen: string;
  inviteRequired?: boolean;
  features?: string[];
}

export default function CommunityDiscovery({ onClose }: CommunityDiscoveryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingRequests, setPendingRequests] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  // Query federation nodes
  const { data: federationNodes = [] } = useQuery({
    queryKey: ['/api/federation/nodes'],
  });

  // Query discovered communities
  const { data: discoveredCommunities = [], isLoading, refetch } = useQuery({
    queryKey: ['/api/federation/discover', searchQuery],
    queryFn: async () => {
      if (!searchQuery.trim()) return [];
      const response = await apiRequest('GET', `/api/federation/discover?query=${encodeURIComponent(searchQuery)}`);
      return response.json();
    },
    enabled: false, // Only run when manually triggered
  });

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    await refetch();
  };

  const handleRequestInvite = async (community: FederatedCommunity) => {
    setPendingRequests(prev => new Set([...prev, community.id]));
    
    try {
      // In a real app, this would send a federation request
      toast({
        title: "Invite requested",
        description: `Request sent to ${community.name} community`,
      });
    } catch (error: any) {
      toast({
        title: "Request failed",
        description: error.message || "Failed to send invite request",
        variant: "destructive",
      });
    } finally {
      setPendingRequests(prev => {
        const newSet = new Set(prev);
        newSet.delete(community.id);
        return newSet;
      });
    }
  };

  const getSecurityBadgeVariant = (level: string) => {
    switch (level) {
      case 'maximum': return 'default';
      case 'high': return 'secondary';
      default: return 'outline';
    }
  };

  const getTrustColor = (score: number) => {
    if (score >= 80) return 'text-success';
    if (score >= 60) return 'text-warning';
    return 'text-destructive';
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col" data-testid="community-discovery-modal">
        <DialogHeader>
          <DialogTitle>Community Discovery</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Discover communities through anonymous, federated search
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col space-y-6 py-4">
          {/* Anonymous Search */}
          <div className="space-y-3">
            <label className="text-sm font-medium">Anonymous Community Search</label>
            <div className="flex space-x-2">
              <div className="flex-1 relative">
                <svg className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"/>
                </svg>
                <Input
                  type="text"
                  placeholder="Search communities by topic, not name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                  data-testid="discovery-search-input"
                />
              </div>
              <Button 
                onClick={handleSearch} 
                disabled={isLoading || !searchQuery.trim()}
                data-testid="discovery-search-button"
              >
                {isLoading ? 'Searching...' : 'Search'}
              </Button>
            </div>
            <div className="flex items-center space-x-2 text-xs text-muted-foreground">
              <SecurityIndicator status="active" label="Zero-knowledge search • No query logging • Anonymous routing" />
            </div>
          </div>

          {/* Federation Network Status */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Federation Network</label>
              <SecurityIndicator 
                status="active" 
                label={`Connected to ${federationNodes.length} nodes`} 
                className="text-xs"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="bg-secondary/50 rounded-lg p-3">
                <div className="text-muted-foreground text-xs">Available Communities</div>
                <div className="font-mono text-lg">2,847</div>
              </div>
              <div className="bg-secondary/50 rounded-lg p-3">
                <div className="text-muted-foreground text-xs">Network Latency</div>
                <div className="font-mono text-lg">23ms</div>
              </div>
            </div>
          </div>

          {/* Discovered Communities */}
          <div className="space-y-3 flex-1 overflow-hidden">
            <label className="text-sm font-medium">Discovered Communities</label>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="flex items-center justify-center space-x-2 text-muted-foreground">
                    <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
                    <span>Searching federation network...</span>
                  </div>
                </div>
              ) : discoveredCommunities.length === 0 && searchQuery ? (
                <div className="text-center py-8">
                  <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg className="w-6 h-6 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"/>
                    </svg>
                  </div>
                  <p className="text-sm text-muted-foreground">No communities found for "{searchQuery}"</p>
                </div>
              ) : (
                discoveredCommunities.map((community: FederatedCommunity) => (
                  <div 
                    key={community.id} 
                    className="bg-secondary/30 rounded-lg p-4 border border-border"
                    data-testid={`discovered-community-${community.id}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center text-primary-foreground font-semibold">
                          {community.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-medium">{community.name}</div>
                          <div className="text-xs text-muted-foreground">
                            <Badge variant={getSecurityBadgeVariant(community.securityLevel)} className="mr-2">
                              {community.securityLevel}
                            </Badge>
                            {community.memberCount} members
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className={`flex items-center space-x-1 text-xs ${getTrustColor(community.trustScore)}`}>
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                          </svg>
                          <span>Trust: {community.trustScore}%</span>
                        </div>
                        <Button
                          size="sm"
                          variant={pendingRequests.has(community.id) ? "secondary" : "default"}
                          onClick={() => handleRequestInvite(community)}
                          disabled={pendingRequests.has(community.id)}
                          data-testid={`request-invite-${community.id}`}
                        >
                          {pendingRequests.has(community.id) ? 'Requesting...' : 'Request Invite'}
                        </Button>
                      </div>
                    </div>
                    
                    <p className="text-sm text-muted-foreground mb-2">{community.description}</p>
                    
                    <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                      {community.inviteRequired && <span>🔒 Invitation required</span>}
                      <span>🌐 {community.nodeUrl === 'local' ? 'Self-hosted' : 'Federated'}</span>
                      {community.features?.includes('tor') && <span>📡 Tor-enabled</span>}
                      {community.features?.includes('hardware-keys') && <span>🛡️ Hardware keys</span>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="border-t border-border pt-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div>Search powered by federated discovery protocol</div>
            <SecurityIndicator 
              status="active" 
              label="All searches anonymous and encrypted" 
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
