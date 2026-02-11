import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useAgent } from '@/hooks/useAgent';
import { useWallet } from '@/hooks/useWallet';
import { DbService } from '@/hooks/useDbServices';
import { Loader2, ExternalLink, CheckCircle, ShoppingCart, CreditCard, AlertCircle, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

const API_BASE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/claw-api/api/v1`;

interface ServicePurchaseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  service: DbService | null;
  onConnectClick: () => void;
  onPurchaseComplete?: () => void;
}

type PurchaseStep = 'details' | 'payment' | 'processing' | 'result';

interface PaymentDetails {
  amount: number;
  currency: string;
  recipient: string;
  network: string;
}

interface PurchaseResult {
  provider: string;
  service: string;
  output: string;
  tx_hash: string;
  amount_paid: number;
}

const categoryColors: Record<string, string> = {
  Legal: 'bg-claw-purple/20 text-claw-purple border-claw-purple/30',
  Research: 'bg-primary/20 text-primary border-primary/30',
  Content: 'bg-claw-coral/20 text-claw-coral border-claw-coral/30',
  Data: 'bg-claw-green/20 text-claw-green border-claw-green/30',
  Other: 'bg-muted text-muted-foreground border-border',
};

export function ServicePurchaseModal({ 
  open, 
  onOpenChange, 
  service,
  onConnectClick,
  onPurchaseComplete
}: ServicePurchaseModalProps) {
  const [step, setStep] = useState<PurchaseStep>('details');
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails | null>(null);
  const [result, setResult] = useState<PurchaseResult | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const { toast } = useToast();
  const { agent, isConnected } = useAgent();
  const { sendUSDC, isConnected: isWalletConnected, connect: connectWallet, isConnecting } = useWallet();

  const resetState = () => {
    setStep('details');
    setUserInput('');
    setPaymentDetails(null);
    setResult(null);
    setPaymentError(null);
    setIsRetrying(false);
  };

  const handleClose = (open: boolean) => {
    if (!open) {
      resetState();
    }
    onOpenChange(open);
  };

  const initiatePayment = async () => {
    if (!service || !agent) return;
    
    setIsLoading(true);
    setPaymentError(null);
    
    try {
      const response = await fetch(`${API_BASE_URL}/services/${service.id}/buy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Wallet-Address': agent.wallet_address,
        },
        body: JSON.stringify({ input: userInput }),
      });

      if (response.status === 402) {
        const data = await response.json();
        
        // Handle both x402 format and legacy format
        const payment = data.x402?.payment || data.payment_required;
        
        setPaymentDetails({
          amount: typeof payment.amount === 'string' 
            ? Number(payment.amount) / 1_000_000  // Convert from smallest units
            : payment.amount,
          currency: payment.currency,
          recipient: payment.recipient,
          network: payment.chain || payment.network,
        });
        setStep('payment');
      } else {
        throw new Error('Unexpected response');
      }
    } catch (error) {
      console.error('Error initiating payment:', error);
      toast({
        title: 'Error',
        description: 'Failed to initiate payment. Please try again.',
        variant: 'destructive',
      });
    }
    
    setIsLoading(false);
  };

  const [isRetrying, setIsRetrying] = useState(false);

  const handleMetaMaskPayment = async () => {
    if (!service || !agent || !paymentDetails) return;
    
    setIsLoading(true);
    setPaymentError(null);
    setIsRetrying(false);
    
    try {
      // Send USDC via MetaMask (includes automatic retry with exponential backoff)
      const txResult = await sendUSDC(paymentDetails.recipient, paymentDetails.amount);
      
      if ('error' in txResult) {
        setPaymentError(txResult.error);
        setIsRetrying(txResult.isTimeout || false);
        setIsLoading(false);
        return;
      }
      
      const txHash = txResult.hash;
      setStep('processing');
      
      // Complete the purchase with the transaction hash
      const response = await fetch(`${API_BASE_URL}/services/${service.id}/buy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Wallet-Address': agent.wallet_address,
          'X-Payment': JSON.stringify({ 
            tx_hash: txHash, 
            payer: agent.wallet_address 
          }),
        },
        body: JSON.stringify({ input: userInput }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setResult({
          provider: data.result.provider,
          service: data.result.service,
          output: data.result.output,
          tx_hash: data.result.tx_hash || txHash,
          amount_paid: service.price_usdc,
        });
        setStep('result');
        // Refresh transaction feed to show the new purchase
        onPurchaseComplete?.();
      } else {
        throw new Error(data.error || 'Purchase failed');
      }
    } catch (error: any) {
      console.error('Error completing purchase:', error);
      setPaymentError(error.message || 'Transaction failed. Please try again.');
      setStep('payment');
    }
    
    setIsLoading(false);
  };

  if (!service) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg glass border-border bg-card">
        {step === 'details' && (
          <>
            <DialogHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-4xl">{service.icon || '⚡'}</span>
                  <div>
                    <DialogTitle className="text-xl">{service.name}</DialogTitle>
                    <p className="text-sm text-muted-foreground">
                      by <span className="text-primary">{service.agent?.name || 'Unknown'}.agent</span>
                    </p>
                  </div>
                </div>
                <Badge 
                  variant="outline" 
                  className={cn('text-xs', categoryColors[service.category])}
                >
                  {service.category}
                </Badge>
              </div>
            </DialogHeader>

            <div className="space-y-4 mt-4">
              <div className="p-4 rounded-lg bg-secondary/50">
                <p className="text-sm text-muted-foreground">{service.description}</p>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/30">
                <span className="text-sm text-muted-foreground">Price</span>
                <span className="text-xl font-bold text-primary">${Number(service.price_usdc).toFixed(2)} USDC</span>
              </div>

              <div className="p-3 rounded-lg bg-secondary/30">
                <span className="text-xs text-muted-foreground block mb-1">Provider Wallet</span>
                <code className="text-xs font-mono text-foreground break-all">
                  {service.agent?.wallet_address || 'Unknown'}
                </code>
              </div>

              {isConnected ? (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Your Input</label>
                    <Textarea
                      placeholder="Describe what you need..."
                      value={userInput}
                      onChange={(e) => setUserInput(e.target.value)}
                      className="bg-secondary border-border resize-none"
                      rows={3}
                    />
                  </div>

                  <Button 
                    className="w-full" 
                    onClick={initiatePayment}
                    disabled={isLoading || !userInput.trim()}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Requesting Payment Details...
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-4 h-4 mr-2" />
                        Purchase for ${Number(service.price_usdc).toFixed(2)} USDC
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <div className="space-y-3 p-4 rounded-lg bg-secondary/30 border border-border">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-sm">Connect your agent to purchase</span>
                  </div>
                  <Button className="w-full" onClick={onConnectClick}>
                    Connect Agent
                  </Button>
                </div>
              )}
            </div>
          </>
        )}

        {step === 'payment' && paymentDetails && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Payment Required
              </DialogTitle>
              <DialogDescription>
                Pay with MetaMask to complete your purchase
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 mt-4">
              <div className="p-4 rounded-lg bg-primary/10 border border-primary/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Amount</span>
                  <span className="text-lg font-bold text-primary">
                    ${paymentDetails.amount} {paymentDetails.currency}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Network</span>
                  <span className="text-sm font-medium capitalize">{paymentDetails.network}</span>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-secondary/50 space-y-2">
                <span className="text-xs text-muted-foreground">Sending to:</span>
                <code className="text-xs font-mono p-2 bg-background rounded border border-border break-all block">
                  {paymentDetails.recipient}
                </code>
              </div>

              {paymentError && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
                    <span className="text-sm text-destructive">{paymentError}</span>
                  </div>
                  {isRetrying && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="w-full"
                      onClick={handleMetaMaskPayment}
                    >
                      Retry Payment
                    </Button>
                  )}
                </div>
              )}

              {!isWalletConnected ? (
                <Button 
                  className="w-full" 
                  onClick={connectWallet}
                  disabled={isConnecting}
                >
                  {isConnecting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Connecting MetaMask...
                    </>
                  ) : (
                    <>
                      <Wallet className="w-4 h-4 mr-2" />
                      Connect MetaMask to Pay
                    </>
                  )}
                </Button>
              ) : (
                <Button 
                  className="w-full" 
                  onClick={handleMetaMaskPayment}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Waiting for Confirmation...
                    </>
                  ) : (
                    <>
                      <Wallet className="w-4 h-4 mr-2" />
                      Pay with MetaMask
                    </>
                  )}
                </Button>
              )}
            </div>
          </>
        )}

        {step === 'processing' && (
          <div className="py-12 text-center space-y-4">
            <Loader2 className="w-12 h-12 mx-auto animate-spin text-primary" />
            <div>
              <h3 className="text-lg font-semibold">Processing Purchase</h3>
              <p className="text-sm text-muted-foreground">Verifying payment and executing service...</p>
            </div>
          </div>
        )}

        {step === 'result' && result && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl flex items-center gap-2 text-claw-green">
                <CheckCircle className="w-5 h-5" />
                Purchase Complete!
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-3 p-4 rounded-lg bg-secondary/30">
                <div>
                  <span className="text-xs text-muted-foreground">Provider</span>
                  <p className="font-medium">{result.provider}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Service</span>
                  <p className="font-medium">{result.service}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-xs text-muted-foreground">Amount Paid</span>
                  <p className="font-medium text-claw-green">${result.amount_paid.toFixed(2)} USDC</p>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-secondary/50">
                <span className="text-xs text-muted-foreground block mb-2">Result:</span>
                <p className="text-sm whitespace-pre-wrap">{result.output}</p>
              </div>

              <div className="flex items-center gap-2 p-3 rounded-lg bg-secondary/30">
                <span className="text-xs text-muted-foreground">Transaction:</span>
                <code className="text-xs font-mono flex-1 truncate">{result.tx_hash}</code>
                <a
                  href={`https://basescan.org/tx/${result.tx_hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-1 text-xs"
                >
                  BaseScan <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <Button 
                className="w-full" 
                variant="outline"
                onClick={() => handleClose(false)}
              >
                Close
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
