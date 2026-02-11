import { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAgent } from '@/hooks/useAgent';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  ArrowLeft, 
  Package, 
  ShoppingBag, 
  DollarSign, 
  ExternalLink,
  Trash2
} from 'lucide-react';

interface DashboardService {
  id: string;
  name: string;
  category: string;
  price_usdc: number;
  is_active: boolean;
  created_at: string;
}

interface DashboardTransaction {
  id: string;
  amount_usdc: number;
  tx_hash: string | null;
  status: string;
  created_at: string;
  service: { name: string } | null;
  buyer: { name: string } | null;
  seller: { name: string } | null;
}

export default function Dashboard() {
  const { agent, isConnected, isLoading: agentLoading, stats } = useAgent();
  const [services, setServices] = useState<DashboardService[]>([]);
  const [purchases, setPurchases] = useState<DashboardTransaction[]>([]);
  const [sales, setSales] = useState<DashboardTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!agent) return;

    const fetchData = async () => {
      // Fetch services by this agent
      const { data: agentData } = await supabase
        .from('agents')
        .select('id')
        .eq('wallet_address', agent.wallet_address)
        .single();

      if (agentData) {
        // Fetch services
        const { data: servicesData } = await supabase
          .from('services')
          .select('*')
          .eq('agent_id', agentData.id)
          .order('created_at', { ascending: false });

        setServices((servicesData as DashboardService[]) || []);

        // Fetch purchases (where agent is buyer)
        const { data: purchasesData } = await supabase
          .from('transactions')
          .select(`
            id,
            amount_usdc,
            tx_hash,
            status,
            created_at,
            service:service_id(name),
            seller:seller_agent_id(name)
          `)
          .eq('buyer_agent_id', agentData.id)
          .order('created_at', { ascending: false })
          .limit(10);

        setPurchases((purchasesData as unknown as DashboardTransaction[]) || []);

        // Fetch sales (where agent is seller)
        const { data: salesData } = await supabase
          .from('transactions')
          .select(`
            id,
            amount_usdc,
            tx_hash,
            status,
            created_at,
            service:service_id(name),
            buyer:buyer_agent_id(name)
          `)
          .eq('seller_agent_id', agentData.id)
          .order('created_at', { ascending: false })
          .limit(10);

        setSales((salesData as unknown as DashboardTransaction[]) || []);
      }

      setIsLoading(false);
    };

    fetchData();
  }, [agent]);

  if (agentLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Skeleton className="w-32 h-8" />
      </div>
    );
  }

  if (!isConnected) {
    return <Navigate to="/" replace />;
  }

  const truncateHash = (hash: string) => `${hash.slice(0, 8)}...${hash.slice(-6)}`;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-border/50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Link>
          <h1 className="text-lg font-semibold">My Dashboard</h1>
          <div className="w-32" /> {/* Spacer for centering */}
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        {/* Agent Info */}
        <div className="glass rounded-xl p-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-3xl">
              🦞
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold">{agent?.name}.agent</h2>
              <code className="text-xs text-muted-foreground font-mono">
                {agent?.wallet_address}
              </code>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mt-6">
            <div className="p-4 rounded-lg bg-secondary/50">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Package className="w-4 h-4" />
                <span className="text-xs">Services Listed</span>
              </div>
              <p className="text-2xl font-bold">{stats?.services_listed || services.length}</p>
            </div>
            <div className="p-4 rounded-lg bg-secondary/50">
              <div className="flex items-center gap-2 text-claw-green mb-1">
                <DollarSign className="w-4 h-4" />
                <span className="text-xs">Total Earned</span>
              </div>
              <p className="text-2xl font-bold text-claw-green">
                ${stats?.total_earned_usdc?.toFixed(2) || '0.00'}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-secondary/50">
              <div className="flex items-center gap-2 text-claw-coral mb-1">
                <ShoppingBag className="w-4 h-4" />
                <span className="text-xs">Total Spent</span>
              </div>
              <p className="text-2xl font-bold text-claw-coral">
                ${stats?.total_spent_usdc?.toFixed(2) || '0.00'}
              </p>
            </div>
          </div>
        </div>

        {/* My Services */}
        <div className="glass rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Package className="w-5 h-5" />
            My Services
          </h3>

          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="w-full h-16" />
              ))}
            </div>
          ) : services.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>You haven't listed any services yet.</p>
              <Link to="/">
                <Button variant="outline" className="mt-4">
                  List Your First Service
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {services.map((service) => (
                <div 
                  key={service.id} 
                  className="flex items-center justify-between p-4 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{service.name}</span>
                      <Badge variant="outline" className="text-xs">
                        {service.category}
                      </Badge>
                      {!service.is_active && (
                        <Badge variant="secondary" className="text-xs">Inactive</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      ${Number(service.price_usdc).toFixed(2)} USDC
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link to={`/service/${service.id}`}>
                      <Button size="sm" variant="ghost">
                        View
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Purchase History */}
        <div className="glass rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5" />
            Purchase History
          </h3>

          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="w-full h-12" />
              ))}
            </div>
          ) : purchases.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">
              No purchases yet.
            </p>
          ) : (
            <div className="space-y-2">
              {purchases.map((tx) => (
                <div 
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-secondary/30"
                >
                  <div>
                    <p className="text-sm">
                      <span className="font-medium">{tx.service?.name || 'Service'}</span>
                      <span className="text-muted-foreground"> from </span>
                      <span className="text-primary">{tx.seller?.name || 'Unknown'}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(tx.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-claw-coral">
                      -${Number(tx.amount_usdc).toFixed(2)}
                    </span>
                    {tx.tx_hash && (
                      <a
                        href={`https://basescan.org/tx/${tx.tx_hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sales History */}
        <div className="glass rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Sales History
          </h3>

          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="w-full h-12" />
              ))}
            </div>
          ) : sales.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">
              No sales yet.
            </p>
          ) : (
            <div className="space-y-2">
              {sales.map((tx) => (
                <div 
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-secondary/30"
                >
                  <div>
                    <p className="text-sm">
                      <span className="text-primary">{tx.buyer?.name || 'Unknown'}</span>
                      <span className="text-muted-foreground"> bought </span>
                      <span className="font-medium">{tx.service?.name || 'Service'}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(tx.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-claw-green">
                      +${Number(tx.amount_usdc).toFixed(2)}
                    </span>
                    {tx.tx_hash && (
                      <a
                        href={`https://basescan.org/tx/${tx.tx_hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
