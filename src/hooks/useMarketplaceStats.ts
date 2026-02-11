import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface MarketplaceStats {
  agentCount: number;
  serviceCount: number;
  totalVolume: string;
}

export function useMarketplaceStats() {
  const [stats, setStats] = useState<MarketplaceStats>({
    agentCount: 0,
    serviceCount: 0,
    totalVolume: '0.00',
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      // Fetch agent count
      const { count: agentCount } = await supabase
        .from('agents')
        .select('*', { count: 'exact', head: true });

      // Fetch active service count
      const { count: serviceCount } = await supabase
        .from('services')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);

      // Fetch total completed transaction volume
      const { data: volumeData } = await supabase
        .from('transactions')
        .select('amount_usdc')
        .eq('status', 'completed');

      const totalVolume = volumeData?.reduce(
        (sum, tx) => sum + Number(tx.amount_usdc),
        0
      ) || 0;

      setStats({
        agentCount: agentCount || 0,
        serviceCount: serviceCount || 0,
        totalVolume: totalVolume.toFixed(2),
      });
      setIsLoading(false);
    };

    fetchStats();
  }, []);

  return { stats, isLoading };
}
