import { useState, useEffect } from "react";

interface BiometricScanProps {
  onSuccess: () => void;
  onFailure: (reason: string) => void;
  isLoading?: boolean;
}

export default function BiometricScan({ onSuccess, onFailure, isLoading }: BiometricScanProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<'scanning' | 'success' | 'failed'>('scanning');

  useEffect(() => {
    // Start scanning animation
    setIsScanning(true);
    
    // Simulate biometric scan process
    const scanTimer = setTimeout(() => {
      setScanStatus('success');
      setTimeout(() => {
        onSuccess();
      }, 1000);
    }, 2000);

    return () => {
      clearTimeout(scanTimer);
    };
  }, [onSuccess]);

  return (
    <div className="space-y-4" data-testid="biometric-scan">
      <div className="text-center">
        <h2 className="text-xl font-semibold mb-2">Biometric Verification</h2>
        <p className="text-muted-foreground text-sm">
          {scanStatus === 'scanning' && 'Verifying your identity securely'}
          {scanStatus === 'success' && 'Verification successful'}
          {scanStatus === 'failed' && 'Verification failed'}
        </p>
      </div>
      
      {/* Biometric Scanner */}
      <div className="relative w-32 h-32 mx-auto">
        <div className={`w-full h-full border-4 rounded-full flex items-center justify-center security-glow ${
          scanStatus === 'success' ? 'border-success' : 
          scanStatus === 'failed' ? 'border-destructive' : 
          'border-primary'
        }`}>
          <svg 
            className={`w-16 h-16 ${
              scanStatus === 'success' ? 'text-success' : 
              scanStatus === 'failed' ? 'text-destructive' : 
              'text-primary'
            }`} 
            fill="currentColor" 
            viewBox="0 0 20 20"
            data-testid="biometric-icon"
          >
            {scanStatus === 'success' ? (
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
            ) : scanStatus === 'failed' ? (
              <path d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"/>
            ) : (
              <path d="M10 2L3 7v3c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-7-5z"/>
            )}
          </svg>
        </div>
        
        {/* Scanning Animation */}
        {isScanning && scanStatus === 'scanning' && (
          <div className="absolute inset-0 rounded-full overflow-hidden">
            <div className="scan-line absolute inset-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent animate-scan" />
          </div>
        )}
      </div>

      {/* Status Display */}
      <div className="text-center">
        <div className={`flex items-center justify-center space-x-2 ${
          scanStatus === 'success' ? 'text-success' : 
          scanStatus === 'failed' ? 'text-destructive' : 
          'text-primary'
        }`}>
          <div className={`w-2 h-2 rounded-full ${
            scanStatus === 'scanning' ? 'animate-pulse bg-primary' : 
            scanStatus === 'success' ? 'bg-success' : 
            'bg-destructive'
          }`} />
          <span className="text-sm" data-testid="scan-status">
            {scanStatus === 'scanning' && 'Scanning...'}
            {scanStatus === 'success' && 'Verified'}
            {scanStatus === 'failed' && 'Failed'}
          </span>
        </div>
      </div>

      {/* Security Notice */}
      <div className="text-center text-xs text-muted-foreground">
        <div>🔐 Biometric data processed locally</div>
        <div>🛡️ No biometric data transmitted or stored</div>
      </div>
    </div>
  );
}
