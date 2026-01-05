import { Trade } from '@/types/exchange';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { ArrowUpRight, ArrowDownRight, Clock } from 'lucide-react';

interface TradeHistoryProps {
  trades: Trade[];
}

export const TradeHistory = ({ trades }: TradeHistoryProps) => {
  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-header">
        <h2 className="panel-title">Recent Trades</h2>
        <span className="text-xs text-muted-foreground">{trades.length} orders</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {trades.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <Clock className="w-8 h-8 mb-2 opacity-50" />
            <p className="text-sm">No trades yet</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {trades.map(trade => (
              <div 
                key={trade.id}
                className="p-3 hover:bg-secondary/30 transition-colors animate-fade-in"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "w-6 h-6 rounded-full flex items-center justify-center",
                      trade.side === 'buy' ? "bg-buy/20" : "bg-sell/20"
                    )}>
                      {trade.side === 'buy' ? (
                        <ArrowUpRight className="w-3.5 h-3.5 text-buy" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5 text-sell" />
                      )}
                    </div>
                    <div>
                      <span className={cn(
                        "text-sm font-medium",
                        trade.side === 'buy' ? "text-buy" : "text-sell"
                      )}>
                        {trade.side.toUpperCase()}
                      </span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {trade.type}
                      </span>
                    </div>
                  </div>
                  <span className={cn(
                    "text-xs px-2 py-0.5 rounded-full",
                    trade.status === 'filled' && "bg-success/20 text-success",
                    trade.status === 'partial' && "bg-warning/20 text-warning",
                    trade.status === 'rejected' && "bg-destructive/20 text-destructive"
                  )}>
                    {trade.status}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-muted-foreground">Price</p>
                    <p className="font-mono text-foreground">${trade.price.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Size</p>
                    <p className="font-mono text-foreground">{trade.filledSize.toFixed(6)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Fee</p>
                    <p className="font-mono text-foreground">${trade.fee.toFixed(2)}</p>
                  </div>
                </div>
                {trade.slippage !== undefined && trade.slippage !== 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Slippage: {trade.slippage > 0 ? '+' : ''}{trade.slippage.toFixed(4)}%
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {formatDistanceToNow(trade.timestamp, { addSuffix: true })}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
