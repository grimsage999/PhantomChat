import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/auth";
import { useCommunityStore } from "@/store/community";
import { useSecurityStore } from "@/store/security";
import { useWebSocket } from "@/hooks/use-websocket";
import CommunityList from "@/components/community/CommunityList";
import CommunityFeed from "@/components/community/CommunityFeed";
import MessageInput from "@/components/community/MessageInput";
import SecurityDashboard from "@/components/security/SecurityDashboard";
import CommunityDiscovery from "@/components/modals/CommunityDiscovery";
import InviteModal from "@/components/modals/InviteModal";
import PanicModal from "@/components/modals/PanicModal";
import SecurityIndicator from "@/components/security/SecurityIndicator";
import { Button } from "@/components/ui/button";

export default function DashboardPage() {
  const { user, logout } = useAuthStore();
  const { selectedCommunity, communities, loadCommunities } = useCommunityStore();
  const { logSecurityEvent } = useSecurityStore();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showSecurityDashboard, setShowSecurityDashboard] = useState(false);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showPanicModal, setShowPanicModal] = useState(false);
  const [selectedTab, setSelectedTab] = useState<'feed' | 'polls' | 'resources' | 'members'>('feed');

  // Initialize WebSocket connection
  useWebSocket();

  useEffect(() => {
    // Load user's communities on mount
    loadCommunities();
  }, [loadCommunities]);

  const handleLogout = async () => {
    await logSecurityEvent('user_logout', 'info');
    logout();
  };

  const handlePanicMode = () => {
    setShowUserMenu(false);
    setShowPanicModal(true);
  };

  const handleOpenDiscovery = () => {
    setShowDiscovery(true);
  };

  const handleOpenInvite = () => {
    if (!selectedCommunity) return;
    setShowInviteModal(true);
  };

  if (!user) {
    return null;
  }

  return (
    <div className="h-full flex flex-col">
      {/* App Header with Security Controls */}
      <header className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-6 h-6 bg-primary rounded-md flex items-center justify-center">
            <svg className="w-4 h-4 text-primary-foreground" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
          </div>
          <h1 className="text-lg font-semibold" data-testid="dashboard-title">Phantom Social</h1>
        </div>

        {/* Real-time Security Status */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-xs">
            <SecurityIndicator status="active" label="Signal Protocol" className="hidden sm:inline" />
            <SecurityIndicator status="active" label="Tor Proxy" className="hidden sm:inline" />
            <SecurityIndicator status="warning" label="Federation" className="hidden sm:inline" />
          </div>

          {/* User Menu */}
          <div className="relative">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="w-8 h-8 p-0 bg-secondary rounded-full"
              data-testid="user-menu-button"
            >
              <span className="text-sm font-mono">
                {user.username?.slice(0, 2).toUpperCase() || 'U'}
              </span>
            </Button>
            
            {/* Dropdown Menu */}
            {showUserMenu && (
              <div className="absolute right-0 top-10 w-64 bg-popover border border-border rounded-lg shadow-lg z-50">
                <div className="p-3 border-b border-border">
                  <div className="text-sm font-medium">{user.username}</div>
                  <div className="text-xs text-muted-foreground font-mono">
                    Communities: {communities.length} • Role: Member
                  </div>
                </div>
                <div className="p-2">
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-sm"
                    onClick={() => setShowUserMenu(false)}
                    data-testid="identity-manager-button"
                  >
                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z"/>
                    </svg>
                    Identity Manager
                  </Button>
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-sm"
                    onClick={() => setShowUserMenu(false)}
                    data-testid="privacy-settings-button"
                  >
                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M10 12a2 2 0 100-4 2 2 0 000 4z M10 4a2 2 0 100-4 2 2 0 000 4z M10 20a2 2 0 100-4 2 2 0 000 4z"/>
                    </svg>
                    Privacy Settings
                  </Button>
                  <hr className="my-2 border-border" />
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-sm text-destructive hover:bg-destructive hover:text-destructive-foreground"
                    onClick={handlePanicMode}
                    data-testid="panic-mode-button"
                  >
                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"/>
                    </svg>
                    Panic Mode
                  </Button>
                  <hr className="my-2 border-border" />
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-sm"
                    onClick={handleLogout}
                    data-testid="logout-button"
                  >
                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M3 3a1 1 0 000 2h11a1 1 0 100-2H3zM3 7a1 1 0 000 2h7a1 1 0 100-2H3zM3 11a1 1 0 100 2h4a1 1 0 100-2H3z"/>
                    </svg>
                    Logout
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Community Sidebar */}
        <CommunityList 
          onDiscoveryClick={handleOpenDiscovery}
        />

        {/* Community Content Area */}
        <div className="flex-1 flex flex-col">
          {selectedCommunity ? (
            <>
              {/* Community Header */}
              <div className="bg-card border-b border-border p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-primary-foreground font-semibold">
                      {selectedCommunity.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h1 className="text-xl font-bold" data-testid="community-name">
                        {selectedCommunity.name}
                      </h1>
                      <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                        <span>{selectedCommunity.memberCount || 0} members</span>
                        <span>•</span>
                        <span>{selectedCommunity.securityLevel} Security</span>
                        <span>•</span>
                        <SecurityIndicator 
                          status="active" 
                          label="Moderator" 
                          icon="shield"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Community Actions */}
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleOpenInvite}
                      data-testid="invite-button"
                    >
                      <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M8 9a3 3 0 100-6 3 3 0 000 6zM8 11a6 6 0 016 6H2a6 6 0 016-6zM16 7a1 1 0 10-2 0v1h-1a1 1 0 100 2h1v1a1 1 0 102 0v-1h1a1 1 0 100-2h-1V7z"/>
                      </svg>
                      Invite
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid="community-settings-button"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z"/>
                      </svg>
                    </Button>
                  </div>
                </div>

                {/* Channel Tabs */}
                <div className="flex space-x-1">
                  {(['feed', 'polls', 'resources', 'members'] as const).map((tab) => (
                    <Button
                      key={tab}
                      variant={selectedTab === tab ? "default" : "ghost"}
                      size="sm"
                      onClick={() => setSelectedTab(tab)}
                      data-testid={`tab-${tab}`}
                    >
                      {tab === 'feed' && '#general'}
                      {tab === 'polls' && '📊 Democracy'}
                      {tab === 'resources' && '#resources'}
                      {tab === 'members' && '👥 Members'}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Feed Content */}
              <CommunityFeed 
                communityId={selectedCommunity.id}
                activeTab={selectedTab}
              />

              {/* Message Input */}
              <MessageInput 
                communityId={selectedCommunity.id}
                disabled={selectedTab !== 'feed'}
              />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto">
                  <svg className="w-8 h-8 text-muted-foreground" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z"/>
                  </svg>
                </div>
                <h2 className="text-xl font-semibold">Select a Community</h2>
                <p className="text-muted-foreground">Choose a community from the sidebar or discover new ones</p>
                <Button onClick={handleOpenDiscovery} data-testid="discover-communities-button">
                  Discover Communities
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Action Button */}
      <div className="fixed bottom-6 right-6">
        <Button
          size="sm"
          onClick={() => setShowSecurityDashboard(!showSecurityDashboard)}
          className="w-12 h-12 rounded-full shadow-lg security-glow"
          data-testid="security-dashboard-toggle"
        >
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
            <path d="M10 2L3 7v3c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-7-5z"/>
          </svg>
        </Button>
      </div>

      {/* Modals and Overlays */}
      {showSecurityDashboard && (
        <SecurityDashboard onClose={() => setShowSecurityDashboard(false)} />
      )}

      {showDiscovery && (
        <CommunityDiscovery onClose={() => setShowDiscovery(false)} />
      )}

      {showInviteModal && selectedCommunity && (
        <InviteModal 
          community={selectedCommunity}
          onClose={() => setShowInviteModal(false)} 
        />
      )}

      {showPanicModal && (
        <PanicModal onClose={() => setShowPanicModal(false)} />
      )}

      {/* Click outside handler for user menu */}
      {showUserMenu && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setShowUserMenu(false)}
        />
      )}
    </div>
  );
}
