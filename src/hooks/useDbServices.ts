import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface DbService {
  id: string;
  name: string;
  description: string | null;
  category: 'Legal' | 'Research' | 'Content' | 'Data' | 'Other';
  price_usdc: number;
  icon: string | null;
  api_endpoint: string | null;
  is_active: boolean;
  created_at: string;
  agent: {
    name: string;
    wallet_address: string;
  } | null;
}

export function useDbServices() {
  const [services, setServices] = useState<DbService[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchServices = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from('services')
      .select(`
        *,
        agent:agents(name, wallet_address)
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (fetchError) {
      console.error('Error fetching services:', fetchError);
      setError(fetchError.message);
      setIsLoading(false);
      return;
    }

    setServices((data as DbService[]) || []);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const addService = async (
    agentId: string,
    serviceData: {
      name: string;
      description: string;
      category: 'Legal' | 'Research' | 'Content' | 'Data' | 'Other';
      price_usdc: number;
      icon: string;
      api_endpoint?: string;
    }
  ): Promise<boolean> => {
    const { error: insertError } = await supabase
      .from('services')
      .insert({
        agent_id: agentId,
        name: serviceData.name,
        description: serviceData.description,
        category: serviceData.category,
        price_usdc: serviceData.price_usdc,
        icon: serviceData.icon,
        api_endpoint: serviceData.api_endpoint || null,
      });

    if (insertError) {
      console.error('Error inserting service:', insertError);
      return false;
    }

    // Refetch services
    await fetchServices();
    return true;
  };

  return { services, isLoading, error, refetch: fetchServices, addService };
}
