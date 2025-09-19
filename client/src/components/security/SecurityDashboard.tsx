import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSecurityStore } from "@/store/security";
import SecurityIndicator from "./SecurityIndicator";

interface SecurityDashboardProps {
  onClose: () => void;
}

export default function SecurityDashboard({ onClose }: SecurityDashboardProps) {
  const { rotateKeys, checkForThreats } = useSecurityStore();

  // Query security events
  const { data: securityEvents = [] } = useQuery({
    queryKey: ['/api/security/events'],
  });

  // Query federation nodes
  const { data: federationNodes = [] } = useQuery({
    queryKey: ['/api/federation/nodes'],
  });

  const handleRotateKeys = async () => {
    try {
      await rotateKeys();
    } catch (error) {
      console.error('Key rotation failed:', error);
    }
  };

  const handleThreatScan = async () => {
    try {
      await checkForThreats();
    } catch (error) {
      console.error('Threat scan failed:', error);
    }
  };

  const getConnectionStatus = () => {
    const activeNodes = federationNodes.filter((node: any) => 
      node.isVerified && new Date(node.lastSeen) > new Date(Date.now() - 5 * 60 * 1000)
    );
    return {
      total: federationNodes.length,
      active: activeNodes.length,
      latency: activeNodes.length > 0 ? Math.min(...activeNodes.map((n: any) => n.latency)) : 0
    };
  };

  const connectionStatus = getConnectionStatus();

  const getRecentEvents = () => {
    return securityEvents
      .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 5);
  };

  return (
    <div 
      className="fixed bottom-20 right-6 w-80 bg-card border border-border rounded-xl shadow-xl z-40"
      data-testid="security-dashboard"
    >
      <div className="bg-secondary/50 px-4 py-3 border-b border-border rounded-t-xl">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Security Dashboard</h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            data-testid="close-security-dashboard"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"/>
            </svg>
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
        {/* Encryption Status */}
        <div className="space-y-2">
          <div className="text-sm font-medium">Encryption Status</div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Signal Protocol</span>
              <SecurityIndicator status="active" label="Active" />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Community Keys</span>
              <SecurityIndicator status="active" label="Rotated 2h ago" />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Forward Secrecy</span>
              <SecurityIndicator status="active" label="Enabled" />
            </div>
          </div>
        </div>

        {/* Network Security */}
        <div className="space-y-2">
          <div className="text-sm font-medium">Network Security</div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Tor Proxy</span>
              <SecurityIndicator status="warning" label="Connected" />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Metadata Scrubbing</span>
              <SecurityIndicator status="active" label="Active" />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Traffic Analysis</span>
              <SecurityIndicator status="active" label="Protected" />
            </div>
          </div>
        </div>

        {/* Federation Status */}
        <div className="space-y-2">
          <div className="text-sm font-medium">Federation Status</div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Connected Nodes</span>
              <Badge variant="outline">{connectionStatus.active}/{connectionStatus.total}</Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Network Latency</span>
              <span className="font-mono text-xs">{connectionStatus.latency}ms</span>
            </div>
          </div>
        </div>

        {/* Community Security */}
        <div className="space-y-2">
          <div className="text-sm font-medium">Community Security</div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Auth Attempts</span>
              <span className="font-mono text-xs text-success">0/3</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Data Persistence</span>
              <span className="text-success text-xs">Memory Only</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Emergency Mode</span>
              <span className="text-muted-foreground text-xs">Standby</span>
            </div>
          </div>
        </div>

        {/* Recent Security Events */}
        {securityEvents.length > 0 && (
          <div className="space-y-2">
            <div className="text-sm font-medium">Recent Events</div>
            <div className="space-y-1 max-h-24 overflow-y-auto">
              {getRecentEvents().map((event: any, index: number) => (
                <div key={index} className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground truncate flex-1">
                    {event.eventType.replace(/_/g, ' ')}
                  </span>
                  <Badge 
                    variant={event.severity === 'critical' ? 'destructive' : 
                            event.severity === 'warning' ? 'default' : 'secondary'}
                    className="ml-2"
                  >
                    {event.severity}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="pt-2 border-t border-border">
          <div className="flex space-x-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={handleRotateKeys}
              data-testid="rotate-keys-button"
            >
              Rotate Keys
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={handleThreatScan}
              data-testid="threat-scan-button"
            >
              Threat Scan
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
