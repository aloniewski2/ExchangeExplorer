import { MarketData } from '@/types/exchange';
import { TrendingUp, TrendingDown, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MarketHeaderProps {
  data: MarketData;
  previousPrice: number;
}

export const MarketHeader = ({ data, previousPrice }: MarketHeaderProps) => {
  const priceUp = data.price >= previousPrice || previousPrice === 0;
  const isPositive = data.changePercent24h >= 0;
  const hasPrice = data.price > 0;

  return (
    <div className="panel">
      <div className="p-4 flex items-center gap-8 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-warning/20 flex items-center justify-center">
            <span className="text-warning font-bold text-lg">₿</span>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">{data.symbol}</h1>
            <p className="text-xs text-muted-foreground">Bitcoin / US Dollar</p>
          </div>
        </div>

        <div className="flex-1 flex items-center gap-8 flex-wrap">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Last Price</p>
            <div className="flex items-center gap-2">
              {hasPrice ? (
                <>
                  <span className={cn(
                    "text-2xl font-mono font-semibold transition-colors",
                    priceUp ? "text-buy" : "text-sell"
                  )}>
                    ${data.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                  {priceUp ? (
                    <TrendingUp className="w-5 h-5 text-buy" />
                  ) : (
                    <TrendingDown className="w-5 h-5 text-sell" />
                  )}
                </>
              ) : (
                <span className="text-2xl font-mono text-muted-foreground animate-pulse">
                  Connecting...
                </span>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-1">24h Change</p>
            <span className={cn(
              "text-lg font-mono font-medium",
              isPositive ? "text-buy" : "text-sell"
            )}>
              {isPositive ? '+' : ''}{data.change24h.toFixed(2)} ({isPositive ? '+' : ''}{data.changePercent24h.toFixed(2)}%)
            </span>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-1">24h High</p>
            <span className="text-lg font-mono text-foreground">
              ${data.high24h.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-1">24h Low</p>
            <span className="text-lg font-mono text-foreground">
              ${data.low24h === Infinity ? '—' : data.low24h.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-1">24h Volume</p>
            <span className="text-lg font-mono text-foreground">
              {data.volume24h.toFixed(2)} BTC
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 bg-success/10 rounded-full">
          <Activity className="w-4 h-4 text-success" />
          <span className="text-xs font-medium text-success">Live</span>
        </div>
      </div>
    </div>
  );
};
