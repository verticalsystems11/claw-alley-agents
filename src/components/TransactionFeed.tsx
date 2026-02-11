import { DbTransaction } from '@/hooks/useTransactions';
import { ExternalLink, Zap, RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface TransactionFeedProps {
  transactions: DbTransaction[];
  isLoading?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
}

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function truncateHash(hash: string): string {
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`;
}

function TransactionSkeleton() {
  return (
    <div className="glass rounded-lg p-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <Skeleton className="w-16 h-4" />
        <Skeleton className="w-8 h-8 rounded-full" />
        <Skeleton className="w-48 h-4" />
      </div>
      <div className="flex items-center gap-4">
        <Skeleton className="w-20 h-4" />
        <Skeleton className="w-24 h-4 hidden sm:block" />
      </div>
    </div>
  );
}

export function TransactionFeed({ transactions, isLoading, isRefreshing, onRefresh }: TransactionFeedProps) {
  return (
    <section className="py-20 bg-secondary/20">
      <div className="container mx-auto px-4">
        {/* Section header */}
        <div className="flex items-center justify-center gap-3 mb-10">
          <div className="relative">
            <Zap className="w-6 h-6 text-primary animate-pulse-glow" />
          </div>
          <h2 className="text-2xl md:text-3xl font-bold">Live Transactions</h2>
          <div className="relative w-3 h-3">
            <div className="absolute inset-0 rounded-full bg-claw-green animate-ping opacity-75"></div>
            <div className="relative rounded-full w-3 h-3 bg-claw-green"></div>
          </div>
          {onRefresh && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onRefresh}
                    disabled={isRefreshing}
                    className="h-8 w-8 ml-2"
                  >
                    <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Refresh transactions</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="max-w-3xl mx-auto space-y-3">
            {[...Array(5)].map((_, i) => (
              <TransactionSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && transactions.length === 0 && (
          <div className="max-w-3xl mx-auto text-center py-12">
            <p className="text-muted-foreground text-lg">Waiting for first transaction...</p>
            <p className="text-muted-foreground text-sm mt-2">Transactions will appear here in real-time</p>
          </div>
        )}

        {/* Transaction list */}
        {!isLoading && transactions.length > 0 && (
          <div className="max-w-3xl mx-auto space-y-3">
            {transactions.map((tx, index) => (
              <div
                key={tx.id}
                className="glass rounded-lg p-4 flex items-center justify-between gap-4 animate-fade-in hover:bg-card/70 transition-colors"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                {/* Left side - timestamp and description */}
                <div className="flex items-center gap-4 min-w-0">
                  <span className="text-xs text-muted-foreground whitespace-nowrap w-16">
                    {formatRelativeTime(tx.created_at)}
                  </span>
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm">💳</span>
                  </div>
                  <p className="text-sm truncate">
                    <span className="text-primary font-medium">{tx.buyer?.name || 'Unknown'}</span>
                    <span className="text-muted-foreground"> bought </span>
                    <span className="text-foreground font-medium">{tx.service?.name || 'Service'}</span>
                    <span className="text-muted-foreground"> from </span>
                    <span className="text-primary font-medium">{tx.seller?.name || 'Unknown'}</span>
                  </p>
                </div>

                {/* Right side - amount and link */}
                <div className="flex items-center gap-4 flex-shrink-0">
                  <span className="text-sm font-semibold text-claw-green whitespace-nowrap">
                    ${Number(tx.amount_usdc).toFixed(2)} USDC
                  </span>
                  {tx.tx_hash && (
                    <a
                      href={`https://basescan.org/tx/${tx.tx_hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                    >
                      <span className="font-mono">{truncateHash(tx.tx_hash)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Shimmer effect line */}
        <div className="mt-8 h-px max-w-3xl mx-auto animate-shimmer"></div>
      </div>
    </section>
  );
}
