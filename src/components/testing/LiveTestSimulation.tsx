import { useEffect, useRef, useState } from 'react';
import { Balance, Position, Trade, OrderBook as OrderBookType } from '@/types/exchange';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  CheckCircle,
  XCircle,
  ArrowRight,
  Zap,
  Clock,
  ShoppingCart,
  DollarSign,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export interface SimulationEvent {
  id: string;
  timestamp: number;
  type: 'order_submitted' | 'order_filled' | 'balance_updated' | 'position_opened' | 'position_closed' | 'error' | 'step_start' | 'step_complete' | 'assertion_pass' | 'assertion_fail' | 'invariant_check';
  message: string;
  details?: Record<string, unknown>;
  status?: 'success' | 'error' | 'pending';
}

interface LiveTestSimulationProps {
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

const EventIcon = ({ type, status }: { type: SimulationEvent['type']; status?: string }) => {
  switch (type) {
    case 'order_submitted':
      return <ShoppingCart className="w-3.5 h-3.5 text-primary" />;
    case 'order_filled':
      return <CheckCircle className="w-3.5 h-3.5 text-buy" />;
    case 'balance_updated':
      return <DollarSign className="w-3.5 h-3.5 text-yellow-500" />;
    case 'position_opened':
      return <ArrowUpRight className="w-3.5 h-3.5 text-buy" />;
    case 'position_closed':
      return <ArrowDownRight className="w-3.5 h-3.5 text-sell" />;
    case 'error':
      return <XCircle className="w-3.5 h-3.5 text-sell" />;
    case 'step_start':
      return <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />;
    case 'step_complete':
      return status === 'error' ? <XCircle className="w-3.5 h-3.5 text-sell" /> : <CheckCircle className="w-3.5 h-3.5 text-buy" />;
    case 'assertion_pass':
      return <CheckCircle className="w-3.5 h-3.5 text-buy" />;
    case 'assertion_fail':
      return <XCircle className="w-3.5 h-3.5 text-sell" />;
    case 'invariant_check':
      return <Zap className="w-3.5 h-3.5 text-yellow-500" />;
    default:
      return <Activity className="w-3.5 h-3.5 text-muted-foreground" />;
  }
};

export const LiveTestSimulation = ({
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
}: LiveTestSimulationProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const priceChange = currentPrice - previousPrice;
  const priceUp = priceChange >= 0;

  // Auto-scroll to bottom when new events arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  // Find the currently executing step from events
  const currentStepEvent = events.find(e => e.type === 'step_start' && !events.some(
    completed => completed.type === 'step_complete' && 
    completed.details?.stepName === e.details?.stepName &&
    completed.timestamp > e.timestamp
  ));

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
          <h3 className="text-sm font-medium text-foreground">Live Simulation</h3>
        </div>
        {isRunning && currentScenario && (
          <span className="text-xs text-primary animate-pulse px-2 py-0.5 bg-primary/20 rounded truncate max-w-[200px]">
            {currentScenario}
          </span>
        )}
      </div>

      {/* Current Step Banner - Prominent display of executing step */}
      {isRunning && currentStep && (
        <div className="relative overflow-hidden">
          {/* Animated background */}
          <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-primary/10 to-primary/20 animate-pulse" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(var(--primary-rgb),0.3),transparent)] animate-[slide-in-right_1.5s_ease-in-out_infinite]" />
          
          <div className="relative flex items-center gap-3 px-4 py-3 border-b border-primary/30">
            {/* Spinning indicator */}
            <div className="relative">
              <div className="absolute inset-0 bg-primary/30 rounded-full animate-ping" />
              <Loader2 className="w-5 h-5 text-primary animate-spin relative z-10" />
            </div>
            
            {/* Step info */}
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-primary/70 uppercase tracking-wider font-medium">Executing Step</p>
              <p className="text-sm font-semibold text-primary truncate">{currentStep}</p>
            </div>
            
            {/* Live indicator */}
            <div className="flex items-center gap-1.5 px-2 py-1 bg-primary/20 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              <span className="text-[10px] font-medium text-primary uppercase">Live</span>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 divide-x divide-border">
        {/* Left: State Display */}
        <div className="p-3 space-y-3">
          {/* Price Display */}
          <div className="flex items-center justify-between p-2 bg-secondary/50 rounded-lg">
            <div>
              <p className="text-[10px] text-muted-foreground">BTC/USD</p>
              <div className="flex items-center gap-1.5">
                <span className={cn(
                  "text-xl font-mono font-bold transition-all",
                  priceUp ? "text-buy" : "text-sell",
                  isRunning && "animate-pulse"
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

          {/* Balances */}
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <Wallet className="w-3 h-3 text-muted-foreground" />
              <p className="text-[10px] text-muted-foreground">Balances</p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {balances.slice(0, 2).map((balance, idx) => (
                <div 
                  key={balance.asset}
                  className={cn(
                    "p-2 bg-secondary/30 rounded text-center transition-all duration-300",
                    balance.available < 0 && "ring-1 ring-sell/30 bg-sell/10"
                  )}
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <p className="text-[10px] text-muted-foreground">{balance.asset}</p>
                  <p className={cn(
                    "text-sm font-mono font-medium truncate transition-all",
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
          <div>
            <p className="text-[10px] text-muted-foreground mb-1.5">Positions</p>
            {positions.length > 0 ? (
              <div className="space-y-1">
                {positions.slice(0, 3).map((position) => (
                  <div 
                    key={position.symbol}
                    className="flex items-center justify-between p-1.5 bg-secondary/30 rounded text-xs animate-in fade-in duration-200"
                  >
                    <span className="font-medium">{position.symbol}</span>
                    <span className="font-mono text-muted-foreground">{position.quantity.toFixed(6)}</span>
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
              <div className="text-[10px] text-muted-foreground text-center py-2 bg-secondary/20 rounded">
                No open positions
              </div>
            )}
          </div>

          {/* Recent Trades */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-1.5">Recent Trades</p>
            <div className="space-y-1 max-h-[100px] overflow-y-auto">
              {trades.length > 0 ? (
                trades.slice(0, 5).map((trade, idx) => (
                  <div 
                    key={trade.id}
                    className={cn(
                      "flex items-center justify-between p-1.5 rounded text-[10px] transition-all",
                      idx === 0 && "animate-in slide-in-from-top duration-300",
                      trade.side === 'buy' ? "bg-buy/10" : "bg-sell/10"
                    )}
                  >
                    <span className={cn(
                      "px-1.5 py-0.5 rounded font-medium uppercase",
                      trade.side === 'buy' ? "bg-buy/20 text-buy" : "bg-sell/20 text-sell"
                    )}>
                      {trade.side}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {trade.size.toFixed(4)} @ ${trade.price.toFixed(2)}
                    </span>
                    <span className={cn(
                      "font-mono",
                      trade.status === 'filled' ? "text-buy" : "text-muted-foreground"
                    )}>
                      {trade.status}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-[10px] text-muted-foreground text-center py-2 bg-secondary/20 rounded">
                  No trades yet
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Event Log */}
        <div className="p-3 flex flex-col h-[400px]">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-muted-foreground" />
              <p className="text-[10px] text-muted-foreground">Activity Log</p>
            </div>
            <span className="text-[10px] text-muted-foreground font-mono">
              {events.length} events
            </span>
          </div>
          
          <ScrollArea className="flex-1 -mx-1 px-1" ref={scrollRef}>
            <div className="space-y-1">
              {events.length > 0 ? (
                events.map((event, idx) => {
                  const isCurrentStep = event.type === 'step_start' && currentStepEvent?.id === event.id;
                  const isStepEvent = event.type === 'step_start' || event.type === 'step_complete';
                  
                  return (
                    <div 
                      key={event.id}
                      className={cn(
                        "flex items-start gap-2 p-1.5 rounded text-[10px] transition-all",
                        idx === events.length - 1 && "animate-in slide-in-from-bottom duration-200",
                        // Current executing step highlight
                        isCurrentStep && "bg-primary/20 ring-1 ring-primary/50 shadow-sm",
                        // Step events styling
                        isStepEvent && !isCurrentStep && event.type === 'step_complete' && event.status === 'success' && "bg-buy/10 border-l-2 border-buy",
                        isStepEvent && !isCurrentStep && event.type === 'step_complete' && event.status === 'error' && "bg-sell/10 border-l-2 border-sell",
                        // Other event styling
                        !isStepEvent && event.status === 'error' && "bg-sell/10",
                        !isStepEvent && event.status === 'success' && "bg-buy/5",
                      )}
                    >
                      <div className={cn(
                        "flex-shrink-0",
                        isCurrentStep && "animate-pulse"
                      )}>
                        <EventIcon type={event.type} status={event.status} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "truncate",
                          isCurrentStep && "text-primary font-medium",
                          event.status === 'error' && !isCurrentStep && "text-sell",
                          event.status === 'success' && !isCurrentStep && "text-foreground",
                        )}>
                          {event.message}
                        </p>
                        {event.details && Object.keys(event.details).length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {Object.entries(event.details).slice(0, 3).map(([key, value]) => (
                              <span key={key} className={cn(
                                "px-1 py-0.5 rounded text-muted-foreground",
                                isCurrentStep ? "bg-primary/20" : "bg-secondary/50"
                              )}>
                                {key}: {typeof value === 'number' ? value.toFixed(4) : String(value)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="text-muted-foreground/50 font-mono flex-shrink-0">
                        {new Date(event.timestamp).toLocaleTimeString('en-US', { 
                          hour12: false,
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}.{String(event.timestamp % 1000).padStart(3, '0')}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-muted-foreground text-xs">
                  <Activity className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p>Run tests to see activity</p>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
};
