import { useState, useEffect } from 'react';
import { Balance, Position, Trade, OrderBook as OrderBookType } from '@/types/exchange';
import { cn } from '@/lib/utils';
import { 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  BarChart3, 
  Activity,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface MiniExchangeProps {
  balances: Balance[];
  positions: Position[];
  trades: Trade[];
  orderBook: OrderBookType;
  currentPrice: number;
  previousPrice: number;
  isRunning: boolean;
  currentAction?: string;
}

export const MiniExchange = ({
  balances,
  positions,
  trades,
  orderBook,
  currentPrice,
  previousPrice,
  isRunning,
  currentAction,
}: MiniExchangeProps) => {
  const priceChange = currentPrice - previousPrice;
  const priceUp = priceChange >= 0;

  return (
    <div className={cn(
      "panel border-2 transition-all duration-300",
      isRunning ? "border-primary/50 shadow-lg shadow-primary/10" : "border-border"
    )}>
      <div className={cn(
        "panel-header transition-colors",
        isRunning && "bg-primary/10"
      )}>
        <div className="flex items-center gap-2">
          <Activity className={cn(
            "w-4 h-4",
            isRunning ? "text-primary animate-pulse" : "text-muted-foreground"
          )} />
          <h3 className="text-sm font-medium text-foreground">Live Exchange State</h3>
        </div>
        {currentAction && (
          <span className="text-xs text-primary animate-pulse px-2 py-0.5 bg-primary/20 rounded">
            {currentAction}
          </span>
        )}
      </div>

      <div className="p-4 space-y-4">
        {/* Price Display */}
        <div className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg">
          <div>
            <p className="text-xs text-muted-foreground">BTC/USD</p>
            <div className="flex items-center gap-2">
              <span className={cn(
                "text-2xl font-mono font-bold transition-colors",
                priceUp ? "text-buy" : "text-sell"
              )}>
                ${currentPrice.toLocaleString()}
              </span>
              <div className={cn(
                "flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded",
                priceUp ? "bg-buy/20 text-buy" : "bg-sell/20 text-sell"
              )}>
                {priceUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {Math.abs(priceChange).toFixed(2)}
              </div>
            </div>
          </div>
          <BarChart3 className="w-8 h-8 text-muted-foreground/30" />
        </div>

        {/* Mini Order Book */}
        <div className="grid grid-cols-2 gap-3">
          {/* Bids */}
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground mb-1">Bids</p>
            {orderBook.bids.slice(0, 5).map((bid, i) => (
              <div 
                key={i}
                className="relative flex justify-between text-xs font-mono py-0.5 px-1.5 rounded"
              >
                <div 
                  className="absolute inset-0 bg-buy/10 rounded origin-right transition-all"
                  style={{ width: `${Math.min(bid.depth, 100)}%` }}
                />
                <span className="relative text-buy">{bid.price.toFixed(0)}</span>
                <span className="relative text-muted-foreground">{bid.size.toFixed(4)}</span>
              </div>
            ))}
          </div>

          {/* Asks */}
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground mb-1">Asks</p>
            {orderBook.asks.slice(0, 5).map((ask, i) => (
              <div 
                key={i}
                className="relative flex justify-between text-xs font-mono py-0.5 px-1.5 rounded"
              >
                <div 
                  className="absolute inset-0 bg-sell/10 rounded origin-left transition-all"
                  style={{ width: `${Math.min(ask.depth, 100)}%` }}
                />
                <span className="relative text-sell">{ask.price.toFixed(0)}</span>
                <span className="relative text-muted-foreground">{ask.size.toFixed(4)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Balances */}
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Wallet className="w-3.5 h-3.5 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">Balances</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {balances.map((balance) => (
              <div 
                key={balance.asset}
                className={cn(
                  "p-2 bg-secondary/30 rounded text-center transition-all",
                  balance.total !== balance.available && "ring-1 ring-primary/30"
                )}
              >
                <p className="text-xs text-muted-foreground">{balance.asset}</p>
                <p className={cn(
                  "text-sm font-mono font-medium",
                  balance.available < 0 ? "text-sell" : "text-foreground"
                )}>
                  {balance.asset === 'USD' 
                    ? `$${balance.available.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                    : balance.available.toFixed(6)
                  }
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Positions */}
        {positions.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground mb-2">Open Positions</p>
            <div className="space-y-1">
              {positions.map((position) => (
                <div 
                  key={position.symbol}
                  className="flex items-center justify-between p-2 bg-secondary/30 rounded"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{position.symbol}</span>
                    <span className="text-xs text-muted-foreground font-mono">
                      {position.quantity.toFixed(6)}
                    </span>
                  </div>
                  <div className={cn(
                    "flex items-center gap-1 text-xs font-mono",
                    position.pnl >= 0 ? "text-buy" : "text-sell"
                  )}>
                    {position.pnl >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    ${Math.abs(position.pnl).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Trades */}
        {trades.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground mb-2">Recent Trades</p>
            <ScrollArea className="h-24">
              <div className="space-y-1">
                {trades.slice(0, 10).map((trade, i) => (
                  <div 
                    key={trade.id}
                    className={cn(
                      "flex items-center justify-between text-xs p-1.5 rounded transition-all",
                      i === 0 && "animate-in slide-in-from-top duration-300",
                      trade.side === 'buy' ? "bg-buy/5" : "bg-sell/5"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-medium uppercase",
                        trade.side === 'buy' ? "bg-buy/20 text-buy" : "bg-sell/20 text-sell"
                      )}>
                        {trade.side}
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {trade.size.toFixed(4)} @ ${trade.price.toFixed(2)}
                      </span>
                    </div>
                    <span className={cn(
                      "font-mono",
                      trade.status === 'filled' ? "text-buy" : "text-muted-foreground"
                    )}>
                      {trade.status}
                    </span>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* Empty state */}
        {trades.length === 0 && positions.length === 0 && (
          <div className="text-center py-4 text-muted-foreground text-xs">
            Run tests to see trades and positions appear here
          </div>
        )}
      </div>
    </div>
  );
};
