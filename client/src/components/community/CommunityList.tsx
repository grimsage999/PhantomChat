import { useState } from "react";
import { useCommunityStore } from "@/store/community";
import { useAuthStore } from "@/store/auth";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import SecurityIndicator from "@/components/security/SecurityIndicator";
import { apiRequest } from "@/lib/queryClient";
import CreateCommunityModal from "@/components/modals/CreateCommunityModal";

interface CommunityListProps {
  onDiscoveryClick: () => void;
}

export default function CommunityList({ onDiscoveryClick }: CommunityListProps) {
  const { communities, selectedCommunity, selectCommunity } = useCommunityStore();
  const { isAuthenticated, isHydrated } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Query for user's communities - only after auth is hydrated and user is authenticated
  const { data: userCommunities, isLoading } = useQuery({
    queryKey: ['/api/communities'],
    enabled: isHydrated && isAuthenticated,
  });

  const handleCommunitySelect = (communityId: string) => {
    const community = communities.find(c => c.id === communityId);
    if (community) {
      selectCommunity(community);
    }
  };

  const handleCreateCommunity = async () => {
    setIsCreateModalOpen(true);
  };

  const filteredCommunities = communities.filter(community =>
    community.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    community.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'moderator':
        return (
          <svg className="w-3 h-3 text-success" fill="currentColor" viewBox="0 0 20 20" title="Moderator">
            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
        );
      case 'contributor':
        return (
          <svg className="w-3 h-3 text-primary" fill="currentColor" viewBox="0 0 20 20" title="Contributor">
            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/>
          </svg>
        );
      default:
        return (
          <svg className="w-3 h-3 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20" title="Observer">
            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/>
          </svg>
        );
    }
  };

  const getSecurityColor = (level: string) => {
    switch (level) {
      case 'maximum': return 'border-l-success';
      case 'high': return 'border-l-warning';
      default: return 'border-l-primary';
    }
  };

  return (
    <div className="w-80 bg-card border-r border-border flex flex-col" data-testid="community-list">
      {/* Community Discovery Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Communities</h2>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onDiscoveryClick}
              data-testid="discover-communities-button"
              title="Discover Communities"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"/>
              </svg>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCreateCommunity}
              data-testid="create-community-button"
              title="Create Community"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z"/>
              </svg>
            </Button>
          </div>
        </div>
        
        {/* Anonymous Search */}
        <div className="relative">
          <svg className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
            <path d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"/>
          </svg>
          <Input
            type="text"
            placeholder="Anonymous search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="community-search"
          />
        </div>
      </div>

      {/* Community List */}
      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="text-center py-8">
            <div className="flex items-center justify-center space-x-2 text-muted-foreground">
              <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
              <span className="text-sm">Loading communities...</span>
            </div>
          </div>
        ) : filteredCommunities.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
                <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z"/>
              </svg>
            </div>
            <p className="text-sm text-muted-foreground mb-3">No communities found</p>
            <Button variant="outline" size="sm" onClick={onDiscoveryClick} data-testid="discover-new-communities">
              Discover Communities
            </Button>
          </div>
        ) : (
          filteredCommunities.map((community) => (
            <div
              key={community.id}
              onClick={() => handleCommunitySelect(community.id)}
              className={`p-3 rounded-lg cursor-pointer hover:bg-accent/50 transition-colors border-l-4 mb-2 ${
                selectedCommunity?.id === community.id ? 'bg-accent/20' : ''
              } ${getSecurityColor(community.securityLevel)}`}
              data-testid={`community-item-${community.id}`}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-xs font-semibold text-primary-foreground">
                    {community.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-medium text-sm">{community.name}</div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {community.securityLevel} Security
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-1">
                  {getRoleIcon(community.membership?.role || 'observer')}
                  <span className="text-xs font-mono">{community.memberCount || 0}</span>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="text-xs text-muted-foreground">
                  {community.newMessages ? `${community.newMessages} new` : 'No new messages'}
                  {community.expiryTime && ` • expires in ${community.expiryTime}`}
                </div>
                <SecurityIndicator 
                  status="active"
                  label="E2E"
                  className="text-xs"
                />
              </div>
            </div>
          ))
        )}
      </div>

      {/* Federation Status */}
      <div className="p-4 border-t border-border">
        <div className="text-xs text-muted-foreground mb-2">Federation Network</div>
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2">
            <SecurityIndicator status="active" label="Connected: 12 nodes" />
          </div>
          <div className="font-mono">Latency: 23ms</div>
        </div>
      </div>

      {/* Create Community Modal */}
      <CreateCommunityModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </div>
  );
}
