import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface DbTransaction {
  id: string;
  amount_usdc: number;
  tx_hash: string | null;
  status: 'pending' | 'completed' | 'failed';
  created_at: string;
  buyer: { name: string } | null;
  seller: { name: string } | null;
  service: { name: string } | null;
}

export function useTransactions() {
  const [transactions, setTransactions] = useState<DbTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchTransactions = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
      const { data, error } = await supabase
        .from('transactions')
        .select(`
          id,
          amount_usdc,
          tx_hash,
          status,
          created_at,
          buyer:buyer_agent_id(name),
          seller:seller_agent_id(name),
          service:service_id(name)
        `)
        .order('created_at', { ascending: false })
        .limit(20);

    if (error) {
      console.error('Error fetching transactions:', error);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    setTransactions((data as unknown as DbTransaction[]) || []);
    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  const refetch = useCallback(() => {
    fetchTransactions(true);
  }, [fetchTransactions]);

  useEffect(() => {
    fetchTransactions();

    // Set up realtime subscription
    const channel = supabase
      .channel('transactions-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'transactions',
        },
        async (payload) => {
          // Fetch the complete transaction with joins
          const { data } = await supabase
            .from('transactions')
            .select(`
              id,
              amount_usdc,
              tx_hash,
              status,
              created_at,
              buyer:buyer_agent_id(name),
              seller:seller_agent_id(name),
              service:service_id(name)
            `)
            .eq('id', payload.new.id)
            .single();

          if (data) {
            setTransactions((prev) => [data as unknown as DbTransaction, ...prev.slice(0, 19)]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchTransactions]);

  return { transactions, isLoading, isRefreshing, refetch };
}
