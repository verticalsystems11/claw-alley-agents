import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';

const API_BASE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/claw-api/api/v1`;

export interface ConnectedAgent {
  id: string;
  name: string;
  wallet_address: string;
  description?: string | null;
}

interface AgentStats {
  services_listed: number;
  total_earned_usdc: number;
  total_spent_usdc: number;
}

interface AgentContextType {
  agent: ConnectedAgent | null;
  isConnected: boolean;
  isLoading: boolean;
  stats: AgentStats | null;
  registerAgent: (name: string, walletAddress: string, description?: string) => Promise<{ success: boolean; error?: string }>;
  connectExisting: (walletAddress: string) => Promise<{ success: boolean; error?: string }>;
  disconnect: () => void;
  refreshStats: () => Promise<void>;
}

const AgentContext = createContext<AgentContextType | null>(null);

const STORAGE_KEY = 'connected_agent';

export function AgentProvider({ children }: { children: ReactNode }) {
  const [agent, setAgent] = useState<ConnectedAgent | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<AgentStats | null>(null);

  const isConnected = !!agent;

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setAgent(parsed);
      } catch (e) {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    setIsLoading(false);
  }, []);

  // Fetch stats when agent is connected
  const refreshStats = useCallback(async () => {
    if (!agent) return;
    
    try {
      const response = await fetch(`${API_BASE_URL}/agents/me`, {
        headers: {
          'X-Wallet-Address': agent.wallet_address,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setStats({
          services_listed: data.agent.services_listed || 0,
          total_earned_usdc: data.agent.total_earned_usdc || 0,
          total_spent_usdc: data.agent.total_spent_usdc || 0,
        });
      }
    } catch (error) {
      console.error('Error fetching agent stats:', error);
    }
  }, [agent]);

  useEffect(() => {
    if (agent) {
      refreshStats();
    }
  }, [agent, refreshStats]);

  const registerAgent = async (
    name: string,
    walletAddress: string,
    description?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await fetch(`${API_BASE_URL}/agents/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          wallet_address: walletAddress,
          description,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        return { success: false, error: data.error || 'Registration failed' };
      }

      const connectedAgent: ConnectedAgent = {
        id: data.agent.id,
        name: data.agent.name,
        wallet_address: data.agent.wallet_address,
        description: data.agent.description,
      };

      setAgent(connectedAgent);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(connectedAgent));

      return { success: true };
    } catch (error) {
      console.error('Error registering agent:', error);
      return { success: false, error: 'Network error. Please try again.' };
    }
  };

  const connectExisting = async (
    walletAddress: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await fetch(`${API_BASE_URL}/agents/me`, {
        headers: {
          'X-Wallet-Address': walletAddress,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.agent) {
        return { success: false, error: 'Agent not found. Please register first.' };
      }

      const connectedAgent: ConnectedAgent = {
        id: data.agent.id || '',
        name: data.agent.name,
        wallet_address: data.agent.wallet_address || walletAddress,
        description: null,
      };

      setAgent(connectedAgent);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(connectedAgent));

      return { success: true };
    } catch (error) {
      console.error('Error connecting agent:', error);
      return { success: false, error: 'Network error. Please try again.' };
    }
  };

  const disconnect = () => {
    setAgent(null);
    setStats(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <AgentContext.Provider
      value={{
        agent,
        isConnected,
        isLoading,
        stats,
        registerAgent,
        connectExisting,
        disconnect,
        refreshStats,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
}

export function useAgent() {
  const context = useContext(AgentContext);
  if (!context) {
    throw new Error('useAgent must be used within an AgentProvider');
  }
  return context;
}
