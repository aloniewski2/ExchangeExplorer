import { useEffect, useRef, useState } from 'react';
import { Balance, Position, Trade, OrderBook as OrderBookType } from '@/types/exchange';
import { SimulationEvent } from './LiveTestSimulation';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  TrendingUp, 
  TrendingDown, 
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  CheckCircle,
  XCircle,
  Loader2,
  Wallet,
  BarChart3,
  ShoppingCart,
  DollarSign,
  Zap,
} from 'lucide-react';

interface VisualExchangeSimulationProps {
  isRunning: boolean;
  currentStep?: string;
  currentScenario?: string;
  events: SimulationEvent[];
  balances: Balance[];
  positions: Position[];
  trades: Trade[];
  orderBook: OrderBookType;
  currentPrice: number;
  previousPrice: number;
}

// Flash animation for value changes
const FlashValue = ({ 
  value, 
  previousValue, 
  format, 
  prefix = '',
  suffix = '',
  className,
}: { 
  value: number; 
  previousValue?: number;
  format?: (v: number) => string;
  prefix?: string;
  suffix?: string;
  className?: string;
}) => {
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const prevRef = useRef(value);

  useEffect(() => {
    if (previousValue !== undefined && value !== previousValue) {
      setFlash(value > previousValue ? 'up' : 'down');
      const timer = setTimeout(() => setFlash(null), 500);
      return () => clearTimeout(timer);
    }
  }, [value, previousValue]);

  const formatted = format ? format(value) : value.toString();

  return (
    <span className={cn(
      "transition-all duration-300 font-mono",
      flash === 'up' && "text-buy animate-pulse bg-buy/20 px-1 rounded",
      flash === 'down' && "text-sell animate-pulse bg-sell/20 px-1 rounded",
      className
    )}>
      {prefix}{formatted}{suffix}
    </span>
  );
};

// Animated order book row
const OrderBookRow = ({ 
  price, 
  size, 
  depth, 
  side,
  isHighlighted,
}: { 
  price: number; 
  size: number; 
  depth: number;
  side: 'bid' | 'ask';
  isHighlighted?: boolean;
}) => {
  return (
    <div className={cn(
      "relative flex justify-between text-xs font-mono py-1 px-2 rounded transition-all duration-300",
      isHighlighted && side === 'bid' && "ring-2 ring-buy/50 animate-pulse",
      isHighlighted && side === 'ask' && "ring-2 ring-sell/50 animate-pulse",
    )}>
      <div 
        className={cn(
          "absolute inset-0 rounded transition-all duration-500",
          side === 'bid' ? "bg-buy/15 origin-right" : "bg-sell/15 origin-left"
        )}
        style={{ width: `${Math.min(depth, 100)}%` }}
      />
      <span className={cn("relative z-10", side === 'bid' ? "text-buy" : "text-sell")}>
        ${price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
      <span className="relative z-10 text-muted-foreground">{size.toFixed(4)}</span>
    </div>
  );
};

// Trade execution animation
const TradeExecution = ({ trade, isNew }: { trade: Trade; isNew: boolean }) => {
  const [show, setShow] = useState(isNew);

  useEffect(() => {
    if (isNew) {
      setShow(true);
      const timer = setTimeout(() => setShow(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isNew, trade.id]);

  return (
    <div className={cn(
      "relative flex items-center justify-between p-2 rounded-lg text-xs transition-all duration-500",
      isNew && "animate-in slide-in-from-right-5 duration-300",
      trade.side === 'buy' ? "bg-buy/10 border border-buy/20" : "bg-sell/10 border border-sell/20",
      show && "ring-2 ring-offset-2 ring-offset-background",
      show && trade.side === 'buy' && "ring-buy/50",
      show && trade.side === 'sell' && "ring-sell/50",
    )}>
      {/* Execution flash overlay */}
      {show && (
        <div className={cn(
          "absolute inset-0 rounded-lg animate-ping opacity-30",
          trade.side === 'buy' ? "bg-buy" : "bg-sell"
        )} />
      )}
      
      <div className="flex items-center gap-2 relative z-10">
        <div className={cn(
          "flex items-center justify-center w-6 h-6 rounded-full",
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
            "font-semibold uppercase",
            trade.side === 'buy' ? "text-buy" : "text-sell"
          )}>
            {trade.side}
          </span>
          <span className="text-muted-foreground ml-1">{trade.type}</span>
        </div>
      </div>
      
      <div className="flex items-center gap-3 relative z-10">
        <div className="text-right">
          <p className="text-muted-foreground text-[10px]">Size</p>
          <p className="font-mono text-foreground">{trade.size.toFixed(4)}</p>
        </div>
        <div className="text-right">
          <p className="text-muted-foreground text-[10px]">Price</p>
          <p className="font-mono text-foreground">${trade.price.toLocaleString()}</p>
        </div>
        <div className={cn(
          "px-2 py-1 rounded text-[10px] font-medium uppercase",
          trade.status === 'filled' ? "bg-buy/20 text-buy" : "bg-muted text-muted-foreground"
        )}>
          {trade.status}
        </div>
      </div>
    </div>
  );
};

// Position card with animations
const PositionCard = ({ position, isNew }: { position: Position; isNew: boolean }) => {
  return (
    <div className={cn(
      "p-3 rounded-lg border transition-all duration-500",
      isNew && "animate-in slide-in-from-bottom-3 duration-300",
      position.pnl >= 0 
        ? "bg-buy/5 border-buy/20" 
        : "bg-sell/5 border-sell/20"
    )}>
      <div className="flex items-center justify-between mb-2">
        <span className="font-semibold text-foreground">{position.symbol}</span>
        <div className={cn(
          "flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono",
          position.pnl >= 0 ? "bg-buy/20 text-buy" : "bg-sell/20 text-sell"
        )}>
          {position.pnl >= 0 ? (
            <TrendingUp className="w-3 h-3" />
          ) : (
            <TrendingDown className="w-3 h-3" />
          )}
          ${Math.abs(position.pnl).toFixed(2)}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <p className="text-muted-foreground">Qty</p>
          <p className="font-mono text-foreground">{position.quantity.toFixed(4)}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Avg Price</p>
          <p className="font-mono text-foreground">${position.averagePrice.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Value</p>
          <p className="font-mono text-foreground">${position.value.toFixed(2)}</p>
        </div>
      </div>
    </div>
  );
};

// Balance display with change animations
const BalanceDisplay = ({ balance, previousBalance }: { balance: Balance; previousBalance?: number }) => {
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    if (previousBalance !== undefined && balance.available !== previousBalance) {
      setFlash(balance.available > previousBalance ? 'up' : 'down');
      const timer = setTimeout(() => setFlash(null), 800);
      return () => clearTimeout(timer);
    }
  }, [balance.available, previousBalance]);

  return (
    <div className={cn(
      "p-3 rounded-lg border transition-all duration-300",
      flash === 'up' && "bg-buy/10 border-buy/30 ring-1 ring-buy/50",
      flash === 'down' && "bg-sell/10 border-sell/30 ring-1 ring-sell/50",
      !flash && "bg-card border-border"
    )}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-muted-foreground">{balance.asset}</span>
        {flash && (
          <div className={cn(
            "w-2 h-2 rounded-full animate-ping",
            flash === 'up' ? "bg-buy" : "bg-sell"
          )} />
        )}
      </div>
      <p className={cn(
        "font-mono text-lg font-semibold transition-colors duration-300",
        flash === 'up' && "text-buy",
        flash === 'down' && "text-sell",
        !flash && "text-foreground"
      )}>
        {balance.asset === 'USD' 
          ? `$${balance.available.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : balance.available.toFixed(6)
        }
      </p>
      {balance.locked > 0 && (
        <p className="text-[10px] text-muted-foreground mt-1">
          Locked: {balance.locked.toFixed(4)}
        </p>
      )}
    </div>
  );
};

export const VisualExchangeSimulation = ({
  isRunning,
  currentStep,
  currentScenario,
  events,
  balances,
  positions,
  trades,
  orderBook,
  currentPrice,
  previousPrice,
}: VisualExchangeSimulationProps) => {
  const eventLogRef = useRef<HTMLDivElement>(null);
  const [previousBalances, setPreviousBalances] = useState<Record<string, number>>({});
  const [highlightedPrice, setHighlightedPrice] = useState<number | null>(null);
  const [newTradeIds, setNewTradeIds] = useState<Set<string>>(new Set());
  const [newPositionSymbols, setNewPositionSymbols] = useState<Set<string>>(new Set());
  const priceChange = currentPrice - previousPrice;
  const priceUp = priceChange >= 0;

  // Track balance changes
  useEffect(() => {
    const newPrev: Record<string, number> = {};
    balances.forEach(b => {
      newPrev[b.asset] = previousBalances[b.asset] ?? b.available;
    });
    // Delay update to allow flash animation
    const timer = setTimeout(() => {
      setPreviousBalances(balances.reduce((acc, b) => ({ ...acc, [b.asset]: b.available }), {}));
    }, 1000);
    return () => clearTimeout(timer);
  }, [balances]);

  // Track new trades
  useEffect(() => {
    if (trades.length > 0) {
      const latestTrade = trades[0];
      setNewTradeIds(prev => new Set(prev).add(latestTrade.id));
      setHighlightedPrice(latestTrade.price);
      
      const timer = setTimeout(() => {
        setNewTradeIds(prev => {
          const next = new Set(prev);
          next.delete(latestTrade.id);
          return next;
        });
        setHighlightedPrice(null);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [trades]);

  // Track new positions
  useEffect(() => {
    positions.forEach(p => {
      if (!newPositionSymbols.has(p.symbol)) {
        setNewPositionSymbols(prev => new Set(prev).add(p.symbol));
        setTimeout(() => {
          setNewPositionSymbols(prev => {
            const next = new Set(prev);
            next.delete(p.symbol);
            return next;
          });
        }, 2000);
      }
    });
  }, [positions]);

  // Auto-scroll event log
  useEffect(() => {
    if (eventLogRef.current) {
      const scrollContainer = eventLogRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [events]);

  const getEventIcon = (type: SimulationEvent['type'], status?: string) => {
    switch (type) {
      case 'order_submitted':
        return <ShoppingCart className="w-3 h-3 text-primary" />;
      case 'order_filled':
        return <CheckCircle className="w-3 h-3 text-buy" />;
      case 'balance_updated':
        return <DollarSign className="w-3 h-3 text-yellow-500" />;
      case 'position_opened':
        return <ArrowUpRight className="w-3 h-3 text-buy" />;
      case 'position_closed':
        return <ArrowDownRight className="w-3 h-3 text-sell" />;
      case 'error':
        return <XCircle className="w-3 h-3 text-sell" />;
      case 'step_start':
        return <Loader2 className="w-3 h-3 text-primary animate-spin" />;
      case 'step_complete':
        return status === 'error' ? <XCircle className="w-3 h-3 text-sell" /> : <CheckCircle className="w-3 h-3 text-buy" />;
      case 'invariant_check':
        return <Zap className="w-3 h-3 text-yellow-500" />;
      default:
        return <Activity className="w-3 h-3 text-muted-foreground" />;
    }
  };

  return (
    <div className={cn(
      "panel border-2 transition-all duration-300 overflow-hidden",
      isRunning ? "border-primary/50 shadow-lg shadow-primary/20" : "border-border"
    )}>
      {/* Header */}
      <div className={cn(
        "panel-header transition-colors",
        isRunning && "bg-primary/10"
      )}>
        <div className="flex items-center gap-2">
          <Activity className={cn(
            "w-4 h-4",
            isRunning ? "text-primary animate-pulse" : "text-muted-foreground"
          )} />
          <h3 className="text-sm font-medium text-foreground">Visual Exchange Simulation</h3>
        </div>
        {isRunning && (
          <span className="flex items-center gap-2 text-xs text-primary animate-pulse px-2 py-0.5 bg-primary/20 rounded">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            LIVE
          </span>
        )}
      </div>

      {/* Current Step Banner */}
      {isRunning && currentStep && (
        <div className="relative overflow-hidden bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 border-b border-primary/20">
          <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,hsl(var(--primary)/0.2),transparent)] animate-[shimmer_2s_ease-in-out_infinite]" />
          <div className="relative flex items-center gap-3 px-4 py-2">
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-primary/70 uppercase tracking-wider">Executing</p>
              <p className="text-sm font-medium text-primary truncate">{currentStep}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 divide-x divide-border">
        {/* Left: Order Book & Price */}
        <div className="p-3 space-y-3">
          {/* Price Display */}
          <div className={cn(
            "p-3 rounded-lg border transition-all duration-300",
            priceUp ? "bg-buy/5 border-buy/20" : "bg-sell/5 border-sell/20"
          )}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">BTC/USD</span>
              <BarChart3 className="w-4 h-4 text-muted-foreground/50" />
            </div>
            <div className="flex items-center gap-2">
              <span className={cn(
                "text-2xl font-mono font-bold transition-all duration-300",
                priceUp ? "text-buy" : "text-sell",
                isRunning && "animate-pulse"
              )}>
                ${currentPrice.toLocaleString()}
              </span>
              <div className={cn(
                "flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded",
                priceUp ? "bg-buy/20 text-buy" : "bg-sell/20 text-sell"
              )}>
                {priceUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Order Book */}
          <div>
            <p className="text-xs text-muted-foreground mb-2">Order Book</p>
            
            {/* Asks (reversed) */}
            <div className="space-y-0.5 mb-2">
              {orderBook.asks.slice(0, 5).reverse().map((ask, i) => (
                <OrderBookRow 
                  key={`ask-${i}`}
                  price={ask.price}
                  size={ask.size}
                  depth={ask.depth}
                  side="ask"
                  isHighlighted={highlightedPrice !== null && Math.abs(ask.price - highlightedPrice) < 50}
                />
              ))}
            </div>

            {/* Spread */}
            <div className="flex items-center justify-center py-1 px-2 bg-secondary/50 rounded text-[10px] text-muted-foreground">
              Spread: ${orderBook.spread.toFixed(2)} ({orderBook.spreadPercent.toFixed(3)}%)
            </div>

            {/* Bids */}
            <div className="space-y-0.5 mt-2">
              {orderBook.bids.slice(0, 5).map((bid, i) => (
                <OrderBookRow 
                  key={`bid-${i}`}
                  price={bid.price}
                  size={bid.size}
                  depth={bid.depth}
                  side="bid"
                  isHighlighted={highlightedPrice !== null && Math.abs(bid.price - highlightedPrice) < 50}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Center: Trades & Positions */}
        <div className="p-3 space-y-3">
          {/* Balances */}
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Wallet className="w-3.5 h-3.5 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">Balances</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {balances.slice(0, 2).map((balance) => (
                <BalanceDisplay 
                  key={balance.asset}
                  balance={balance}
                  previousBalance={previousBalances[balance.asset]}
                />
              ))}
            </div>
          </div>

          {/* Positions */}
          <div>
            <p className="text-xs text-muted-foreground mb-2">Positions</p>
            {positions.length > 0 ? (
              <div className="space-y-2">
                {positions.slice(0, 2).map((position) => (
                  <PositionCard 
                    key={position.symbol}
                    position={position}
                    isNew={newPositionSymbols.has(position.symbol)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-4 bg-secondary/20 rounded-lg border border-dashed border-border">
                <p className="text-xs text-muted-foreground">No open positions</p>
              </div>
            )}
          </div>

          {/* Trade Executions */}
          <div>
            <p className="text-xs text-muted-foreground mb-2">Trade Executions</p>
            <div className="space-y-2 max-h-[200px] overflow-y-auto">
              {trades.length > 0 ? (
                trades.slice(0, 5).map((trade, idx) => (
                  <TradeExecution 
                    key={trade.id}
                    trade={trade}
                    isNew={idx === 0 && newTradeIds.has(trade.id)}
                  />
                ))
              ) : (
                <div className="text-center py-4 bg-secondary/20 rounded-lg border border-dashed border-border">
                  <ShoppingCart className="w-6 h-6 mx-auto mb-1 text-muted-foreground/30" />
                  <p className="text-xs text-muted-foreground">Waiting for trades...</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Event Log */}
        <div className="p-3 flex flex-col" ref={eventLogRef}>
          <p className="text-xs text-muted-foreground mb-2">Activity Log ({events.length})</p>
          
          <ScrollArea className="flex-1 h-[400px]">
            <div className="space-y-1 pr-2">
              {events.length > 0 ? (
                events.map((event, idx) => {
                  const isStepEvent = event.type === 'step_start' || event.type === 'step_complete';
                  
                  return (
                    <div 
                      key={event.id}
                      className={cn(
                        "flex items-start gap-2 p-1.5 rounded text-[10px] transition-all",
                        idx === events.length - 1 && "animate-in slide-in-from-right duration-300 bg-primary/5",
                        isStepEvent && event.type === 'step_start' && "bg-primary/10 border-l-2 border-primary",
                        isStepEvent && event.type === 'step_complete' && event.status === 'success' && "bg-buy/10 border-l-2 border-buy",
                        isStepEvent && event.type === 'step_complete' && event.status === 'error' && "bg-sell/10 border-l-2 border-sell",
                        event.type === 'order_filled' && "bg-buy/5",
                        event.type === 'error' && "bg-sell/5",
                      )}
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        {getEventIcon(event.type, event.status)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "leading-tight",
                          event.status === 'error' && "text-sell",
                          event.status === 'success' && event.type === 'step_complete' && "text-buy",
                          event.type === 'step_start' && "text-primary font-medium",
                        )}>
                          {event.message}
                        </p>
                        {event.details && Object.keys(event.details).length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {Object.entries(event.details).slice(0, 3).map(([key, value]) => (
                              <span key={key} className="px-1 py-0.5 bg-secondary/50 rounded text-muted-foreground">
                                {key}: {typeof value === 'number' ? value.toFixed(2) : String(value)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="text-muted-foreground/50 font-mono flex-shrink-0 text-[9px]">
                        {new Date(event.timestamp).toLocaleTimeString('en-US', { 
                          hour12: false,
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Activity className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-xs">Run tests to see activity</p>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
};
