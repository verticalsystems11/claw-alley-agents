import { supabase } from '@/integrations/supabase/client';

export interface Agent {
  id: string;
  name: string;
  wallet_address: string;
  description: string | null;
  created_at: string;
}

export async function findOrCreateAgent(
  name: string,
  walletAddress: string,
  description?: string
): Promise<Agent | null> {
  // First try to find by wallet address
  const { data: existing } = await supabase
    .from('agents')
    .select('*')
    .eq('wallet_address', walletAddress)
    .maybeSingle();

  if (existing) {
    return existing as Agent;
  }

  // Create new agent
  const { data: created, error } = await supabase
    .from('agents')
    .insert({
      name,
      wallet_address: walletAddress,
      description: description || null,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating agent:', error);
    return null;
  }

  return created as Agent;
}
