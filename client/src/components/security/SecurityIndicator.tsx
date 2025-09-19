import { cn } from "@/lib/utils";

interface SecurityIndicatorProps {
  status: 'active' | 'warning' | 'error' | 'offline';
  label: string;
  icon?: 'shield' | 'lock' | 'wifi' | 'alert';
  className?: string;
}

export default function SecurityIndicator({ 
  status, 
  label, 
  icon = 'shield',
  className 
}: SecurityIndicatorProps) {
  const getStatusColor = () => {
    switch (status) {
      case 'active': return 'text-success';
      case 'warning': return 'text-warning';
      case 'error': return 'text-destructive';
      case 'offline': return 'text-muted-foreground';
      default: return 'text-muted-foreground';
    }
  };

  const getStatusAnimation = () => {
    switch (status) {
      case 'active': return 'animate-pulse-security';
      case 'warning': return 'animate-pulse';
      default: return '';
    }
  };

  const getIcon = () => {
    const iconClass = `w-2 h-2 rounded-full ${getStatusColor().replace('text-', 'bg-')} ${getStatusAnimation()}`;
    
    switch (icon) {
      case 'shield':
        return <div className={iconClass} />;
      case 'lock':
        return (
          <svg className={`w-3 h-3 ${getStatusColor()}`} fill="currentColor" viewBox="0 0 20 20">
            <path d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"/>
          </svg>
        );
      case 'wifi':
        return (
          <svg className={`w-3 h-3 ${getStatusColor()}`} fill="currentColor" viewBox="0 0 20 20">
            <path d="M17.778 8.222c-4.296-4.296-11.26-4.296-15.556 0A1 1 0 01.808 6.808c5.076-5.077 13.308-5.077 18.384 0a1 1 0 01-1.414 1.414zM14.95 11.05a7 7 0 00-9.9 0 1 1 0 01-1.414-1.414 9 9 0 0112.728 0 1 1 0 01-1.414 1.414zM12.12 13.88a3 3 0 00-4.242 0 1 1 0 01-1.415-1.415 5 5 0 017.072 0 1 1 0 01-1.415 1.415zM9 16a1 1 0 112 0 1 1 0 01-2 0z"/>
          </svg>
        );
      case 'alert':
        return (
          <svg className={`w-3 h-3 ${getStatusColor()}`} fill="currentColor" viewBox="0 0 20 20">
            <path d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"/>
          </svg>
        );
      default:
        return <div className={iconClass} />;
    }
  };

  return (
    <div className={cn("flex items-center space-x-1", getStatusColor(), className)} data-testid="security-indicator">
      {getIcon()}
      <span className="text-xs">{label}</span>
    </div>
  );
}
