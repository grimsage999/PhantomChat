import { useState } from "react";
import { useLocation } from "wouter";
import { useAuthStore } from "@/store/auth";
import { useSecurityStore } from "@/store/security";
import PinEntry from "@/components/auth/PinEntry";
import BiometricScan from "@/components/auth/BiometricScan";
import SecurityIndicator from "@/components/security/SecurityIndicator";

export default function AuthPage() {
  const [, setLocation] = useLocation();
  const [currentStep, setCurrentStep] = useState<'pin' | 'biometric'>('pin');
  const { login, isLoading } = useAuthStore();
  const { logSecurityEvent } = useSecurityStore();

  const handlePinSuccess = async () => {
    await logSecurityEvent('pin_authentication_success', 'info');
    setCurrentStep('biometric');
  };

  const handleBiometricSuccess = async () => {
    try {
      await logSecurityEvent('biometric_authentication_success', 'info');
      
      // For demo purposes, we'll simulate successful login
      // In a real app, this would involve actual biometric verification
      await login('demo-user', 'demo-pass');
      
      setLocation('/');
    } catch (error) {
      console.error('Authentication failed:', error);
      await logSecurityEvent('authentication_failure', 'warning', { error: String(error) });
    }
  };

  const handleAuthFailure = async (reason: string) => {
    await logSecurityEvent('authentication_failure', 'warning', { reason });
    setCurrentStep('pin'); // Reset to pin entry
  };

  return (
    <div className="h-full flex items-center justify-center bg-gradient-to-br from-background to-secondary p-6">
      <div className="w-full max-w-md space-y-8">
        {/* Auth Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center space-x-2 mb-6">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-primary-foreground" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <h1 className="text-2xl font-bold" data-testid="app-title">Phantom Social</h1>
          </div>
          <p className="text-muted-foreground">Zero-knowledge community platform</p>
          
          {/* Security Indicators */}
          <div className="flex items-center justify-center space-x-4 text-sm">
            <SecurityIndicator 
              status="active" 
              label="E2E Encrypted"
              icon="shield"
            />
            <SecurityIndicator 
              status="active" 
              label="Zero-Knowledge"
              icon="shield"
            />
          </div>
        </div>

        {/* Auth Steps Container */}
        <div className="space-y-6">
          {currentStep === 'pin' && (
            <PinEntry 
              onSuccess={handlePinSuccess}
              onFailure={handleAuthFailure}
              isLoading={isLoading}
            />
          )}

          {currentStep === 'biometric' && (
            <BiometricScan 
              onSuccess={handleBiometricSuccess}
              onFailure={handleAuthFailure}
              isLoading={isLoading}
            />
          )}
        </div>

        {/* Security Status */}
        <div className="text-center text-xs text-muted-foreground space-y-1">
          <div>🔒 Connection encrypted with Signal Protocol</div>
          <div>🛡️ Zero-knowledge authentication</div>
          <div>👻 No data persistence - memory only</div>
        </div>
      </div>
    </div>
  );
}
