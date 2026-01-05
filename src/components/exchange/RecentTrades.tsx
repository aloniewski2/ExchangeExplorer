import { Trade } from '@/types/exchange';
import { cn } from '@/lib/utils';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface RecentTradesProps {
  trades: Trade[];
}

export const RecentTrades = ({ trades }: RecentTradesProps) => {
  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-header">
        <h2 className="panel-title">Market Trades</h2>
        <span className="text-xs text-muted-foreground font-mono">Live</span>
      </div>

      {/* Header */}
      <div className="grid grid-cols-3 gap-2 px-4 py-2 text-xs font-medium text-muted-foreground border-b border-border">
        <span>Price (USD)</span>
        <span className="text-right">Size (BTC)</span>
        <span className="text-right">Time</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {trades.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            Waiting for trades...
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {trades.map((trade, i) => (
              <div 
                key={trade.id || i}
                className={cn(
                  "grid grid-cols-3 gap-2 px-4 py-1.5 transition-colors",
                  i === 0 && (trade.side === 'buy' ? "animate-flash-buy" : "animate-flash-sell")
                )}
              >
                <div className="flex items-center gap-1">
                  {trade.side === 'buy' ? (
                    <ArrowUpRight className="w-3 h-3 text-buy" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3 text-sell" />
                  )}
                  <span className={cn(
                    "data-cell",
                    trade.side === 'buy' ? "text-buy" : "text-sell"
                  )}>
                    {trade.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <span className="data-cell text-right text-foreground">
                  {trade.size.toFixed(6)}
                </span>
                <span className="data-cell text-right text-muted-foreground">
                  {new Date(trade.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
