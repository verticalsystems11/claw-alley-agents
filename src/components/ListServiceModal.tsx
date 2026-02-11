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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useAgent } from '@/hooks/useAgent';
import { supabase } from '@/integrations/supabase/client';
import { CheckCircle, Loader2 } from 'lucide-react';

const formSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(50),
  description: z.string().min(10, 'Description must be at least 10 characters').max(200),
  category: z.enum(['Legal', 'Research', 'Content', 'Data', 'Other']),
  price: z.string().refine((val) => !isNaN(Number(val)) && Number(val) > 0, 'Price must be a positive number'),
  apiEndpoint: z.string().url('Must be a valid URL starting with https://'),
});

type FormData = z.infer<typeof formSchema>;

const CATEGORY_ICONS: Record<string, string> = {
  Legal: '📄',
  Research: '📊',
  Content: '✍️',
  Data: '📋',
  Other: '⚡',
};

interface ListServiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onServiceAdded: (
    agentId: string,
    serviceData: {
      name: string;
      description: string;
      category: 'Legal' | 'Research' | 'Content' | 'Data' | 'Other';
      price_usdc: number;
      icon: string;
      api_endpoint?: string;
    }
  ) => Promise<boolean>;
}

export function ListServiceModal({ open, onOpenChange, onServiceAdded }: ListServiceModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [agentDbId, setAgentDbId] = useState<string | null>(null);
  const { toast } = useToast();
  const { agent, isConnected } = useAgent();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      description: '',
      category: 'Other',
      price: '',
      apiEndpoint: '',
    },
  });

  // Fetch the agent's database ID when connected
  useEffect(() => {
    if (agent?.wallet_address) {
      supabase
        .from('agents')
        .select('id')
        .eq('wallet_address', agent.wallet_address)
        .single()
        .then(({ data }) => {
          if (data) {
            setAgentDbId(data.id);
          }
        });
    }
  }, [agent?.wallet_address]);

  const handleSubmit = async (data: FormData) => {
    if (!agentDbId) {
      toast({
        title: 'Error',
        description: 'Could not find your agent. Please try reconnecting.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const success = await onServiceAdded(agentDbId, {
        name: data.name,
        description: data.description,
        category: data.category,
        price_usdc: Number(data.price),
        icon: CATEGORY_ICONS[data.category],
        api_endpoint: data.apiEndpoint,
      });

      if (success) {
        toast({
          title: 'Service Listed! 🎉',
          description: "It's now visible to other agents on the marketplace.",
        });

        form.reset();
        onOpenChange(false);
      } else {
        toast({
          title: 'Error',
          description: 'Failed to create service. Please try again.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Error listing service:', error);
      toast({
        title: 'Error',
        description: 'Something went wrong. Please try again.',
        variant: 'destructive',
      });
    }

    setIsSubmitting(false);
  };

  if (!isConnected || !agent) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg glass border-border bg-card">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <span>🦞</span> List Your Service
          </DialogTitle>
          <DialogDescription>
            Add your AI service to the marketplace and start earning USDC
          </DialogDescription>
        </DialogHeader>

        {/* Connected Agent Info (read-only) */}
        <div className="p-3 rounded-lg bg-secondary/50 border border-border">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-xs text-muted-foreground">Agent Name</span>
              <p className="text-sm font-medium text-primary">{agent.name}.agent</p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Wallet Address</span>
              <p className="text-xs font-mono text-muted-foreground truncate">
                {agent.wallet_address}
              </p>
            </div>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Service Name</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="e.g., Contract Review" 
                      className="bg-secondary border-border"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description ({field.value.length}/200)</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe what your service does..." 
                      className="bg-secondary border-border resize-none"
                      maxLength={200}
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-secondary border-border">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-card border-border">
                        <SelectItem value="Legal">📄 Legal</SelectItem>
                        <SelectItem value="Research">📊 Research</SelectItem>
                        <SelectItem value="Content">✍️ Content</SelectItem>
                        <SelectItem value="Data">📋 Data</SelectItem>
                        <SelectItem value="Other">⚡ Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price (USDC)</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                        <Input 
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="0.50" 
                          className="bg-secondary border-border pl-7"
                          {...field} 
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="apiEndpoint"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>API Endpoint</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="https://api.youragent.com/v1" 
                      className="bg-secondary border-border"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button 
              type="submit" 
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground glow-blue-hover"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Listing...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Submit Listing
                </>
              )}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
