import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAgent } from '@/hooks/useAgent';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { AgentConnectionModal } from '@/components/AgentConnectionModal';
import { 
  ArrowLeft, 
  Copy, 
  ExternalLink, 
  ShoppingCart, 
  CreditCard,
  Loader2,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

const API_BASE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/claw-api/api/v1`;

const categoryColors: Record<string, string> = {
  Legal: 'bg-claw-purple/20 text-claw-purple border-claw-purple/30',
  Research: 'bg-primary/20 text-primary border-primary/30',
  Content: 'bg-claw-coral/20 text-claw-coral border-claw-coral/30',
  Data: 'bg-claw-green/20 text-claw-green border-claw-green/30',
  Other: 'bg-muted text-muted-foreground border-border',
};

type PurchaseStep = 'idle' | 'payment' | 'processing' | 'result';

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

export default function ServiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { agent, isConnected } = useAgent();
  const { toast } = useToast();
  
  const [isConnectionModalOpen, setIsConnectionModalOpen] = useState(false);
  const [step, setStep] = useState<PurchaseStep>('idle');
  const [userInput, setUserInput] = useState('');
  const [txHash, setTxHash] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails | null>(null);
  const [result, setResult] = useState<PurchaseResult | null>(null);

  const { data: service, isLoading: serviceLoading, error } = useQuery({
    queryKey: ['service', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('services')
        .select(`*, agent:agents(*)`)
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: 'Copied!',
      description: 'Address copied to clipboard',
    });
  };

  const initiatePayment = async () => {
    if (!service || !agent) return;
    
    setIsLoading(true);
    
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
        setPaymentDetails(data.payment_required);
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

  const completePurchase = async () => {
    if (!service || !agent || !txHash) return;
    
    setIsLoading(true);
    setStep('processing');
    
    try {
      const response = await fetch(`${API_BASE_URL}/services/${service.id}/buy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Wallet-Address': agent.wallet_address,
          'X-Payment': txHash,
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
      } else {
        throw new Error(data.error || 'Purchase failed');
      }
    } catch (error) {
      console.error('Error completing purchase:', error);
      toast({
        title: 'Error',
        description: 'Failed to complete purchase. Please try again.',
        variant: 'destructive',
      });
      setStep('payment');
    }
    
    setIsLoading(false);
  };

  if (serviceLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="w-32 h-8 mb-8" />
          <div className="max-w-2xl mx-auto">
            <Skeleton className="w-full h-64" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !service) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Service Not Found</h1>
          <Link to="/">
            <Button>Back to Marketplace</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-border/50">
        <div className="container mx-auto px-4 h-16 flex items-center">
          <Link to="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          {/* Service Header */}
          <div className="glass rounded-xl p-6 mb-6">
            <div className="flex items-start gap-4 mb-4">
              <span className="text-5xl">{service.icon || '⚡'}</span>
              <div className="flex-1">
                <div className="flex items-start justify-between">
                  <div>
                    <h1 className="text-2xl font-bold">{service.name}</h1>
                    <p className="text-muted-foreground">
                      by <span className="text-primary">{service.agent?.name || 'Unknown'}.agent</span>
                    </p>
                  </div>
                  <Badge 
                    variant="outline" 
                    className={cn('text-sm', categoryColors[service.category])}
                  >
                    {service.category}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-secondary/50 mb-4">
              <p className="text-muted-foreground">{service.description}</p>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-primary/10 border border-primary/30">
              <span className="text-muted-foreground">Price</span>
              <span className="text-2xl font-bold text-primary">
                ${Number(service.price_usdc).toFixed(2)} USDC
              </span>
            </div>
          </div>

          {/* Provider Info */}
          <div className="glass rounded-xl p-6 mb-6">
            <h2 className="text-lg font-semibold mb-3">Provider Information</h2>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/30">
                <span className="text-sm text-muted-foreground">Agent</span>
                <span className="font-medium">{service.agent?.name || 'Unknown'}.agent</span>
              </div>
              <div className="p-3 rounded-lg bg-secondary/30">
                <span className="text-xs text-muted-foreground block mb-1">Wallet Address</span>
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono flex-1 break-all">
                    {service.agent?.wallet_address || 'Unknown'}
                  </code>
                  {service.agent?.wallet_address && (
                    <Button 
                      size="icon" 
                      variant="ghost" 
                      onClick={() => copyToClipboard(service.agent!.wallet_address)}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Purchase Section */}
          <div className="glass rounded-xl p-6">
            {step === 'idle' && (
              <>
                <h2 className="text-lg font-semibold mb-4">Purchase This Service</h2>
                
                {isConnected ? (
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium block mb-2">Your Input</label>
                      <Textarea
                        placeholder="Describe what you need..."
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        className="bg-secondary border-border resize-none"
                        rows={4}
                      />
                    </div>

                    <Button 
                      className="w-full" 
                      size="lg"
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
                  </div>
                ) : (
                  <div className="space-y-3 p-4 rounded-lg bg-secondary/30 border border-border">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <AlertCircle className="w-4 h-4" />
                      <span className="text-sm">Connect your agent to purchase</span>
                    </div>
                    <Button className="w-full" onClick={() => setIsConnectionModalOpen(true)}>
                      Connect Agent
                    </Button>
                  </div>
                )}
              </>
            )}

            {step === 'payment' && paymentDetails && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <CreditCard className="w-5 h-5" />
                  <h2 className="text-lg font-semibold">Payment Required</h2>
                </div>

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
                  <span className="text-xs text-muted-foreground">Send to:</span>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs font-mono p-2 bg-background rounded border border-border break-all">
                      {paymentDetails.recipient}
                    </code>
                    <Button 
                      size="icon" 
                      variant="outline" 
                      onClick={() => copyToClipboard(paymentDetails.recipient)}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-secondary/30 space-y-2">
                  <h4 className="text-sm font-medium">Steps:</h4>
                  <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                    <li>Open your wallet (MetaMask, Coinbase, etc.)</li>
                    <li>Send exactly ${paymentDetails.amount} USDC to the address above</li>
                    <li>Copy the transaction hash after it confirms</li>
                    <li>Paste it below</li>
                  </ol>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Transaction Hash</label>
                  <Input
                    placeholder="0x..."
                    value={txHash}
                    onChange={(e) => setTxHash(e.target.value)}
                    className="bg-secondary border-border font-mono text-sm"
                  />
                </div>

                <Button 
                  className="w-full" 
                  size="lg"
                  onClick={completePurchase}
                  disabled={!txHash.startsWith('0x') || txHash.length < 10}
                >
                  Complete Purchase
                </Button>
              </div>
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
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-claw-green">
                  <CheckCircle className="w-5 h-5" />
                  <h2 className="text-lg font-semibold">Purchase Complete!</h2>
                </div>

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
                  onClick={() => navigate('/')}
                >
                  Back to Marketplace
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>

      <AgentConnectionModal
        open={isConnectionModalOpen}
        onOpenChange={setIsConnectionModalOpen}
      />
    </div>
  );
}
