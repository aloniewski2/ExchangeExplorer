import { Balance, Position, Trade, OrderBook as OrderBookType } from '@/types/exchange';
import { cn } from '@/lib/utils';
import { 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

interface InlineExchangeStateProps {
  balances: Balance[];
  positions: Position[];
  trades: Trade[];
  orderBook: OrderBookType;
  currentPrice: number;
  previousPrice: number;
}

export const InlineExchangeState = ({
  balances,
  positions,
  trades,
  orderBook,
  currentPrice,
  previousPrice,
}: InlineExchangeStateProps) => {
  const priceChange = currentPrice - previousPrice;
  const priceUp = priceChange >= 0;

  return (
    <div className="mt-3 pt-3 border-t border-primary/20 animate-in slide-in-from-top duration-300">
      <div className="grid grid-cols-2 gap-3">
        {/* Price & Order Book */}
        <div className="space-y-2">
          <div className="flex items-center justify-between p-2 bg-secondary/50 rounded">
            <div>
              <p className="text-[10px] text-muted-foreground">BTC/USD</p>
              <div className="flex items-center gap-1.5">
                <span className={cn(
                  "text-lg font-mono font-bold",
                  priceUp ? "text-buy" : "text-sell"
                )}>
                  ${currentPrice.toLocaleString()}
                </span>
                <div className={cn(
                  "flex items-center text-[10px] px-1 py-0.5 rounded",
                  priceUp ? "bg-buy/20 text-buy" : "bg-sell/20 text-sell"
                )}>
                  {priceUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                </div>
              </div>
            </div>
          </div>

          {/* Mini Order Book */}
          <div className="grid grid-cols-2 gap-1 text-[10px] font-mono">
            <div className="space-y-0.5">
              {orderBook.bids.slice(0, 3).map((bid, i) => (
                <div key={i} className="flex justify-between px-1 py-0.5 bg-buy/5 rounded">
                  <span className="text-buy">{bid.price.toFixed(0)}</span>
                  <span className="text-muted-foreground">{bid.size.toFixed(3)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-0.5">
              {orderBook.asks.slice(0, 3).map((ask, i) => (
                <div key={i} className="flex justify-between px-1 py-0.5 bg-sell/5 rounded">
                  <span className="text-sell">{ask.price.toFixed(0)}</span>
                  <span className="text-muted-foreground">{ask.size.toFixed(3)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Balances & Positions */}
        <div className="space-y-2">
          {/* Balances */}
          <div className="flex gap-1">
            {balances.slice(0, 2).map((balance) => (
              <div 
                key={balance.asset}
                className={cn(
                  "flex-1 p-1.5 bg-secondary/30 rounded text-center",
                  balance.available < 0 && "ring-1 ring-sell/30"
                )}
              >
                <p className="text-[10px] text-muted-foreground">{balance.asset}</p>
                <p className={cn(
                  "text-xs font-mono font-medium truncate",
                  balance.available < 0 ? "text-sell" : "text-foreground"
                )}>
                  {balance.asset === 'USD' 
                    ? `$${balance.available.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
                    : balance.available.toFixed(4)
                  }
                </p>
              </div>
            ))}
          </div>

          {/* Positions */}
          {positions.length > 0 ? (
            <div className="space-y-1">
              {positions.slice(0, 2).map((position) => (
                <div 
                  key={position.symbol}
                  className="flex items-center justify-between p-1.5 bg-secondary/30 rounded text-[10px]"
                >
                  <span className="font-medium">{position.symbol} {position.quantity.toFixed(4)}</span>
                  <span className={cn(
                    "flex items-center gap-0.5 font-mono",
                    position.pnl >= 0 ? "text-buy" : "text-sell"
                  )}>
                    {position.pnl >= 0 ? <ArrowUpRight className="w-2.5 h-2.5" /> : <ArrowDownRight className="w-2.5 h-2.5" />}
                    ${Math.abs(position.pnl).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[10px] text-muted-foreground text-center py-2">
              No positions
            </div>
          )}

          {/* Recent Trade */}
          {trades.length > 0 && (
            <div className={cn(
              "flex items-center justify-between p-1.5 rounded text-[10px] animate-in fade-in duration-200",
              trades[0].side === 'buy' ? "bg-buy/10" : "bg-sell/10"
            )}>
              <span className={cn(
                "px-1 py-0.5 rounded font-medium uppercase",
                trades[0].side === 'buy' ? "bg-buy/20 text-buy" : "bg-sell/20 text-sell"
              )}>
                {trades[0].side}
              </span>
              <span className="font-mono text-muted-foreground">
                {trades[0].size.toFixed(4)} @ ${trades[0].price.toFixed(0)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
