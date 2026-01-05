import { Position, Balance } from '@/types/exchange';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Wallet } from 'lucide-react';

interface PositionsProps {
  positions: Position[];
  balances: Balance[];
}

export const Positions = ({ positions, balances }: PositionsProps) => {
  const totalValue = positions.reduce((acc, p) => acc + p.value, 0) +
    (balances.find(b => b.asset === 'USD')?.total || 0);
  
  const totalPnl = positions.reduce((acc, p) => acc + p.pnl, 0);
  const totalPnlPercent = positions.length > 0 
    ? positions.reduce((acc, p) => acc + p.pnlPercent * (p.value / (totalValue - (balances.find(b => b.asset === 'USD')?.total || 0))), 0)
    : 0;

  return (
    <div className="panel h-full flex flex-col overflow-hidden">
      <div className="panel-header shrink-0">
        <h2 className="panel-title">Portfolio</h2>
      </div>

      <div className="panel-content flex-1 flex flex-col gap-4 overflow-y-auto">
        {/* Total Value */}
        <div className="p-4 bg-secondary/50 rounded-lg">
          <p className="text-xs text-muted-foreground mb-1">Total Value</p>
          <p className="text-2xl font-mono font-semibold text-foreground">
            ${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <div className={cn(
            "flex items-center gap-1 mt-1",
            totalPnl >= 0 ? "text-buy" : "text-sell"
          )}>
            {totalPnl >= 0 ? (
              <TrendingUp className="w-4 h-4" />
            ) : (
              <TrendingDown className="w-4 h-4" />
            )}
            <span className="text-sm font-mono font-medium">
              {totalPnl >= 0 ? '+' : ''}{totalPnl.toFixed(2)} ({totalPnl >= 0 ? '+' : ''}{totalPnlPercent.toFixed(2)}%)
            </span>
          </div>
        </div>

        {/* Positions */}
        <div className="flex-1">
          <h3 className="text-xs font-medium text-muted-foreground mb-3">Positions</h3>
          <div className="space-y-2">
            {positions.map(pos => (
              <div 
                key={pos.symbol}
                className="p-3 bg-secondary/30 rounded-lg hover:bg-secondary/50 transition-colors"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-warning/20 flex items-center justify-center">
                      <span className="text-warning font-bold text-sm">₿</span>
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{pos.symbol}</p>
                      <p className="text-xs text-muted-foreground font-mono">{pos.quantity.toFixed(6)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-medium text-foreground">
                      ${pos.value.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </p>
                    <p className={cn(
                      "text-xs font-mono",
                      pos.pnl >= 0 ? "text-buy" : "text-sell"
                    )}>
                      {pos.pnl >= 0 ? '+' : ''}{pos.pnl.toFixed(2)} ({pos.pnl >= 0 ? '+' : ''}{pos.pnlPercent.toFixed(2)}%)
                    </p>
                  </div>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Avg: ${pos.averagePrice.toFixed(2)}</span>
                  <span>Current: ${pos.currentPrice.toFixed(2)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Balances */}
        <div>
          <h3 className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-2">
            <Wallet className="w-3.5 h-3.5" />
            Available Balances
          </h3>
          <div className="space-y-2">
            {balances.map(bal => (
              <div 
                key={bal.asset}
                className="flex justify-between items-center py-2 px-3 bg-secondary/20 rounded min-w-0 gap-2"
              >
                <span className="text-sm text-foreground shrink-0">{bal.asset}</span>
                <span className="font-mono text-sm text-foreground truncate text-right">
                  {bal.asset === 'USD' 
                    ? `$${bal.available.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                    : bal.available.toFixed(6)
                  }
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
