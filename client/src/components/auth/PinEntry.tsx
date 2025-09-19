import { useState } from "react";
import { Button } from "@/components/ui/button";

interface PinEntryProps {
  onSuccess: () => void;
  onFailure: (reason: string) => void;
  isLoading?: boolean;
}

export default function PinEntry({ onSuccess, onFailure, isLoading }: PinEntryProps) {
  const [pin, setPin] = useState<string[]>(['', '', '', '']);
  const [currentIndex, setCurrentIndex] = useState(0);

  const handleNumberClick = (number: string) => {
    if (currentIndex < 4) {
      const newPin = [...pin];
      newPin[currentIndex] = number;
      setPin(newPin);
      setCurrentIndex(currentIndex + 1);

      // Auto-proceed when all digits are entered
      if (currentIndex === 3) {
        setTimeout(() => {
          // For demo purposes, accept any 4-digit PIN
          // In a real app, this would validate against stored PIN
          onSuccess();
        }, 500);
      }
    }
  };

  const handleBackspace = () => {
    if (currentIndex > 0) {
      const newPin = [...pin];
      newPin[currentIndex - 1] = '';
      setPin(newPin);
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleClear = () => {
    setPin(['', '', '', '']);
    setCurrentIndex(0);
  };

  return (
    <div className="space-y-4" data-testid="pin-entry">
      <div className="text-center">
        <h2 className="text-xl font-semibold mb-2">Enter Security PIN</h2>
        <p className="text-muted-foreground text-sm">Enter your 4-digit security code</p>
      </div>
      
      {/* PIN Input Display */}
      <div className="flex justify-center space-x-3 mb-6">
        {pin.map((digit, index) => (
          <div 
            key={index}
            className={`w-12 h-12 border-2 rounded-lg flex items-center justify-center text-xl font-mono ${
              index === currentIndex ? 'border-primary security-glow' : 
              digit ? 'border-success' : 'border-border'
            }`}
            data-testid={`pin-digit-${index}`}
          >
            {digit && '•'}
          </div>
        ))}
      </div>

      {/* PIN Keypad */}
      <div className="grid grid-cols-3 gap-3 max-w-xs mx-auto">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => (
          <Button
            key={number}
            variant="outline"
            className="w-16 h-16 text-lg font-semibold"
            onClick={() => handleNumberClick(number.toString())}
            disabled={isLoading || currentIndex >= 4}
            data-testid={`pin-key-${number}`}
          >
            {number}
          </Button>
        ))}
        
        <Button
          variant="outline"
          className="w-16 h-16 text-lg font-semibold"
          onClick={handleClear}
          disabled={isLoading}
          data-testid="pin-key-clear"
        >
          C
        </Button>
        
        <Button
          variant="outline"
          className="w-16 h-16 text-lg font-semibold"
          onClick={() => handleNumberClick('0')}
          disabled={isLoading || currentIndex >= 4}
          data-testid="pin-key-0"
        >
          0
        </Button>
        
        <Button
          variant="outline"
          className="w-16 h-16 text-lg font-semibold"
          onClick={handleBackspace}
          disabled={isLoading || currentIndex === 0}
          data-testid="pin-key-backspace"
        >
          ⌫
        </Button>
      </div>

      {isLoading && (
        <div className="text-center">
          <div className="flex items-center justify-center space-x-2 text-primary">
            <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
            <span className="text-sm">Verifying...</span>
          </div>
        </div>
      )}
    </div>
  );
}
