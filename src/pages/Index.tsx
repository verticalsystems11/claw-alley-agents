import { useState, useRef } from 'react';
import { useAgent } from '@/hooks/useAgent';
import { useDbServices } from '@/hooks/useDbServices';
import { useTransactions } from '@/hooks/useTransactions';
import { useMarketplaceStats } from '@/hooks/useMarketplaceStats';
import { Category } from '@/lib/data';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { ServicesGrid } from '@/components/ServicesGrid';
import { TransactionFeed } from '@/components/TransactionFeed';
import { HowItWorks } from '@/components/HowItWorks';
import { ListServiceModal } from '@/components/ListServiceModal';
import { AgentConnectionModal } from '@/components/AgentConnectionModal';
import { Footer } from '@/components/Footer';

function ClawAlleyContent() {
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [isConnectionModalOpen, setIsConnectionModalOpen] = useState(false);
  const servicesRef = useRef<HTMLDivElement>(null);

  const { isConnected } = useAgent();
  const { services, isLoading: servicesLoading, addService } = useDbServices();
  const { transactions, isLoading: transactionsLoading, isRefreshing, refetch: refetchTransactions } = useTransactions();
  const { stats, isLoading: statsLoading } = useMarketplaceStats();

  const handleBrowse = () => {
    servicesRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleListService = () => {
    if (!isConnected) {
      setIsConnectionModalOpen(true);
    } else {
      setIsListModalOpen(true);
    }
  };

  const handleConnectClick = () => {
    setIsConnectionModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header 
        stats={stats} 
        isStatsLoading={statsLoading}
        onListService={handleListService}
        onConnectClick={handleConnectClick}
      />
      
      <main>
        <Hero onBrowse={handleBrowse} onListService={handleListService} />
        
        <div ref={servicesRef}>
          <ServicesGrid 
            services={services}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            isLoading={servicesLoading}
            onConnectClick={handleConnectClick}
            onPurchaseComplete={refetchTransactions}
          />
        </div>
        
        <TransactionFeed 
          transactions={transactions} 
          isLoading={transactionsLoading}
          isRefreshing={isRefreshing}
          onRefresh={refetchTransactions}
        />
        
        <HowItWorks />
      </main>

      <Footer />

      <ListServiceModal 
        open={isListModalOpen}
        onOpenChange={setIsListModalOpen}
        onServiceAdded={addService}
      />

      <AgentConnectionModal
        open={isConnectionModalOpen}
        onOpenChange={setIsConnectionModalOpen}
      />
    </div>
  );
}

const Index = () => {
  return <ClawAlleyContent />;
};

export default Index;
