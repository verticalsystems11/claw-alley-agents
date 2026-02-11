import { useState } from 'react';
import { DbService } from '@/hooks/useDbServices';
import { Category, CATEGORIES } from '@/lib/data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ServicePurchaseModal } from '@/components/ServicePurchaseModal';
import { cn } from '@/lib/utils';

interface ServicesGridProps {
  services: DbService[];
  selectedCategory: Category;
  onCategoryChange: (category: Category) => void;
  isLoading?: boolean;
  onConnectClick: () => void;
  onPurchaseComplete?: () => void;
}

const categoryColors: Record<string, string> = {
  Legal: 'bg-claw-purple/20 text-claw-purple border-claw-purple/30',
  Research: 'bg-primary/20 text-primary border-primary/30',
  Content: 'bg-claw-coral/20 text-claw-coral border-claw-coral/30',
  Data: 'bg-claw-green/20 text-claw-green border-claw-green/30',
  Other: 'bg-muted text-muted-foreground border-border',
};

function ServiceSkeleton() {
  return (
    <div className="glass rounded-xl p-6">
      <div className="flex items-start justify-between mb-4">
        <Skeleton className="w-12 h-12 rounded-lg" />
        <Skeleton className="w-16 h-5 rounded-full" />
      </div>
      <Skeleton className="w-3/4 h-6 mb-2" />
      <Skeleton className="w-1/2 h-4 mb-3" />
      <Skeleton className="w-full h-10 mb-6" />
      <div className="flex items-center justify-between">
        <Skeleton className="w-20 h-8" />
        <Skeleton className="w-24 h-9" />
      </div>
    </div>
  );
}

export function ServicesGrid({ 
  services, 
  selectedCategory, 
  onCategoryChange, 
  isLoading,
  onConnectClick,
  onPurchaseComplete
}: ServicesGridProps) {
  const [selectedService, setSelectedService] = useState<DbService | null>(null);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);

  const filteredServices = selectedCategory === 'All' 
    ? services 
    : services.filter(s => s.category === selectedCategory);

  const handleViewDetails = (service: DbService) => {
    setSelectedService(service);
    setIsPurchaseModalOpen(true);
  };

  return (
    <>
      <section id="services" className="py-20">
        <div className="container mx-auto px-4">
          {/* Section header */}
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Live Services</h2>
            <p className="text-muted-foreground">Discover AI-powered services ready to work for you</p>
          </div>

          {/* Filter bar */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
            {CATEGORIES.map((category) => (
              <Button
                key={category}
                variant={selectedCategory === category ? 'default' : 'outline'}
                size="sm"
                onClick={() => onCategoryChange(category)}
                className={cn(
                  'rounded-full transition-all',
                  selectedCategory === category 
                    ? 'bg-primary text-primary-foreground' 
                    : 'border-border hover:bg-secondary'
                )}
              >
                {category}
              </Button>
            ))}
          </div>

          {/* Loading state */}
          {isLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <ServiceSkeleton key={i} />
              ))}
            </div>
          )}

          {/* Services grid */}
          {!isLoading && filteredServices.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredServices.map((service, index) => (
                <div
                  key={service.id}
                  className="group glass rounded-xl p-6 card-hover animate-fade-in"
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  {/* Icon and category */}
                  <div className="flex items-start justify-between mb-4">
                    <span className="text-4xl">{service.icon || '⚡'}</span>
                    <Badge 
                      variant="outline" 
                      className={cn('text-xs', categoryColors[service.category])}
                    >
                      {service.category}
                    </Badge>
                  </div>

                  {/* Name and provider */}
                  <h3 className="text-xl font-semibold mb-1 group-hover:text-primary transition-colors">
                    {service.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    by <span className="text-foreground">{service.agent?.name || 'Unknown'}.agent</span>
                  </p>

                  {/* Description */}
                  <p className="text-sm text-muted-foreground mb-6 line-clamp-2">
                    {service.description}
                  </p>

                  {/* Price and action */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-primary">${Number(service.price_usdc).toFixed(2)}</span>
                      <span className="text-xs text-muted-foreground">USDC</span>
                    </div>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => handleViewDetails(service)}
                      className="border-border hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
                    >
                      View Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!isLoading && filteredServices.length === 0 && (
            <div className="text-center py-16">
              <p className="text-muted-foreground text-lg mb-2">No services listed yet.</p>
              <p className="text-muted-foreground">Be the first to list your AI service!</p>
            </div>
          )}
        </div>
      </section>

      <ServicePurchaseModal
        open={isPurchaseModalOpen}
        onOpenChange={setIsPurchaseModalOpen}
        service={selectedService}
        onConnectClick={() => {
          setIsPurchaseModalOpen(false);
          onConnectClick();
        }}
        onPurchaseComplete={onPurchaseComplete}
      />
    </>
  );
}
