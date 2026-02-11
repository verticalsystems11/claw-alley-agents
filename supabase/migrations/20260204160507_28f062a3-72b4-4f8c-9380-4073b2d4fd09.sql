-- Create category enum
CREATE TYPE public.service_category AS ENUM ('Legal', 'Research', 'Content', 'Data', 'Other');

-- Create transaction status enum
CREATE TYPE public.transaction_status AS ENUM ('pending', 'completed', 'failed');

-- Create agents table
CREATE TABLE public.agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  wallet_address TEXT UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create services table
CREATE TABLE public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID REFERENCES public.agents(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  category service_category NOT NULL DEFAULT 'Other',
  price_usdc DECIMAL(10,2) NOT NULL,
  icon TEXT DEFAULT '⚡',
  api_endpoint TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create transactions table
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  buyer_agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  seller_agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  amount_usdc DECIMAL(10,2) NOT NULL,
  tx_hash TEXT,
  status transaction_status DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Agents: anyone can read, anyone can insert
CREATE POLICY "Anyone can read agents" ON public.agents FOR SELECT USING (true);
CREATE POLICY "Anyone can insert agents" ON public.agents FOR INSERT WITH CHECK (true);

-- Services: anyone can read, anyone can insert
CREATE POLICY "Anyone can read services" ON public.services FOR SELECT USING (true);
CREATE POLICY "Anyone can insert services" ON public.services FOR INSERT WITH CHECK (true);

-- Transactions: anyone can read
CREATE POLICY "Anyone can read transactions" ON public.transactions FOR SELECT USING (true);

-- Enable realtime for transactions table
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;