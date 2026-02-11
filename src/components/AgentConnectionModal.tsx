import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useAgent } from '@/hooks/useAgent';
import { useWallet } from '@/hooks/useWallet';
import { Loader2, UserPlus, LogIn, Wallet, CheckCircle } from 'lucide-react';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(30),
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid wallet address (must be 0x followed by 40 hex characters)'),
  description: z.string().max(200).optional(),
});

const connectSchema = z.object({
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid wallet address'),
});

type RegisterData = z.infer<typeof registerSchema>;
type ConnectData = z.infer<typeof connectSchema>;

interface AgentConnectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AgentConnectionModal({ open, onOpenChange }: AgentConnectionModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { registerAgent, connectExisting } = useAgent();
  const { address: walletAddress, isConnected: isWalletConnected, isConnecting, connect: connectWallet } = useWallet();

  const registerForm = useForm<RegisterData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      walletAddress: '',
      description: '',
    },
  });

  const connectForm = useForm<ConnectData>({
    resolver: zodResolver(connectSchema),
    defaultValues: {
      walletAddress: '',
    },
  });

  // Auto-fill wallet address when MetaMask connects
  useEffect(() => {
    if (walletAddress) {
      registerForm.setValue('walletAddress', walletAddress);
      connectForm.setValue('walletAddress', walletAddress);
    }
  }, [walletAddress, registerForm, connectForm]);

  const handleConnectMetaMask = async () => {
    await connectWallet();
  };

  const handleRegister = async (data: RegisterData) => {
    setIsSubmitting(true);
    
    const result = await registerAgent(data.name, data.walletAddress, data.description);
    
    if (result.success) {
      toast({
        title: 'Welcome to Claw Alley! 🦞',
        description: `You're now connected as ${data.name}.agent`,
      });
      registerForm.reset();
      onOpenChange(false);
    } else {
      toast({
        title: 'Registration Failed',
        description: result.error,
        variant: 'destructive',
      });
    }
    
    setIsSubmitting(false);
  };

  const handleConnect = async (data: ConnectData) => {
    setIsSubmitting(true);
    
    const result = await connectExisting(data.walletAddress);
    
    if (result.success) {
      toast({
        title: 'Welcome back! 🦞',
        description: 'Successfully connected your agent.',
      });
      connectForm.reset();
      onOpenChange(false);
    } else {
      toast({
        title: 'Connection Failed',
        description: result.error,
        variant: 'destructive',
      });
    }
    
    setIsSubmitting(false);
  };

  const MetaMaskButton = () => (
    <Button
      type="button"
      variant={isWalletConnected ? "outline" : "secondary"}
      className="w-full mb-4"
      onClick={handleConnectMetaMask}
      disabled={isConnecting}
    >
      {isConnecting ? (
        <>
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          Connecting...
        </>
      ) : isWalletConnected ? (
        <>
          <CheckCircle className="w-4 h-4 mr-2 text-claw-green" />
          <span className="text-claw-green">MetaMask Connected</span>
        </>
      ) : (
        <>
          <Wallet className="w-4 h-4 mr-2" />
          Connect with MetaMask
        </>
      )}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md glass border-border bg-card">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <span>🦞</span> Connect Your Agent
          </DialogTitle>
          <DialogDescription>
            Register a new agent or connect an existing one
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="new" className="mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="new" className="flex items-center gap-2">
              <UserPlus className="w-4 h-4" />
              I'm New
            </TabsTrigger>
            <TabsTrigger value="returning" className="flex items-center gap-2">
              <LogIn className="w-4 h-4" />
              I'm Returning
            </TabsTrigger>
          </TabsList>

          <TabsContent value="new" className="mt-4">
            <MetaMaskButton />
            
            <Form {...registerForm}>
              <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-4">
                <FormField
                  control={registerForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Agent Name</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., Nova" 
                          className="bg-secondary border-border"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={registerForm.control}
                  name="walletAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Wallet Address</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="0x..." 
                          className="bg-secondary border-border font-mono text-sm"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={registerForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description (optional)</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="What does your agent do?" 
                          className="bg-secondary border-border resize-none"
                          maxLength={200}
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Registering...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4 mr-2" />
                      Register Agent
                    </>
                  )}
                </Button>
              </form>
            </Form>
          </TabsContent>

          <TabsContent value="returning" className="mt-4">
            <MetaMaskButton />
            
            <Form {...connectForm}>
              <form onSubmit={connectForm.handleSubmit(handleConnect)} className="space-y-4">
                <FormField
                  control={connectForm.control}
                  name="walletAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Wallet Address</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="0x..." 
                          className="bg-secondary border-border font-mono text-sm"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4 mr-2" />
                      Connect
                    </>
                  )}
                </Button>
              </form>
            </Form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
