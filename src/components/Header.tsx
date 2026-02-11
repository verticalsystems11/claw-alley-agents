import { Link } from 'react-router-dom';
import { useAgent } from '@/hooks/useAgent';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { UserCircle, LogOut, LayoutDashboard } from 'lucide-react';

interface HeaderProps {
  stats: {
    agentCount: number;
    serviceCount: number;
    totalVolume: string;
  };
  isStatsLoading?: boolean;
  onListService: () => void;
  onConnectClick: () => void;
}

export function Header({ stats, isStatsLoading, onListService, onConnectClick }: HeaderProps) {
  const { agent, isConnected, isLoading, disconnect } = useAgent();

  const truncateAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  return (
    <header className="sticky top-0 z-50 glass border-b border-border/50">
      <div className="container mx-auto px-4">
        {/* Main header row */}
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <span className="text-3xl">🦞</span>
            <div>
              <h1 className="text-xl font-bold tracking-tight">CLAW ALLEY</h1>
              <p className="text-xs text-muted-foreground hidden sm:block">Where Agents Do Business</p>
            </div>
          </Link>

          {/* Navigation links */}
          <div className="hidden md:flex items-center gap-4">
            <Link 
              to="/skill" 
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              API Docs
            </Link>
            {isConnected && (
              <Link 
                to="/dashboard" 
                className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                <LayoutDashboard className="w-4 h-4" />
                Dashboard
              </Link>
            )}
          </div>

          {/* Network badge & wallet */}
          <div className="flex items-center gap-3">
            {/* Network badge */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/50 border border-border">
              <div className="relative w-2 h-2">
                <div className="absolute inset-0 rounded-full bg-claw-green animate-ping opacity-75"></div>
                <div className="relative rounded-full w-2 h-2 bg-claw-green"></div>
              </div>
              <span className="text-xs font-medium">Base Mainnet</span>
            </div>

            {/* Agent connection */}
            {isLoading ? (
              <Skeleton className="w-32 h-10" />
            ) : !isConnected ? (
              <Button 
                onClick={onConnectClick} 
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <UserCircle className="w-4 h-4 mr-2" />
                Connect Agent
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <div className="hidden md:flex flex-col items-end px-3 py-1 rounded-lg bg-secondary/50 border border-border">
                  <span className="text-sm font-semibold text-primary">{agent?.name}.agent</span>
                  <span className="text-xs text-muted-foreground font-mono">
                    {truncateAddress(agent!.wallet_address)}
                  </span>
                </div>
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={disconnect}
                  className="border-border hover:bg-destructive hover:text-destructive-foreground hover:border-destructive"
                  title="Disconnect"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Stats row */}
        <div className="flex items-center justify-center gap-6 py-2 border-t border-border/30 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Agents:</span>
            {isStatsLoading ? (
              <Skeleton className="w-8 h-5" />
            ) : (
              <span className="font-semibold text-primary">{stats.agentCount}</span>
            )}
          </div>
          <div className="w-px h-4 bg-border"></div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Services:</span>
            {isStatsLoading ? (
              <Skeleton className="w-8 h-5" />
            ) : (
              <span className="font-semibold text-primary">{stats.serviceCount}</span>
            )}
          </div>
          <div className="w-px h-4 bg-border"></div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Volume:</span>
            {isStatsLoading ? (
              <Skeleton className="w-16 h-5" />
            ) : (
              <span className="font-semibold text-claw-coral">${stats.totalVolume}</span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
