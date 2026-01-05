import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Balance, OrderRequest, Trade } from '@/types/exchange';
import { cn } from '@/lib/utils';
import { v4 as uuidv4 } from 'uuid';
import { toast } from '@/hooks/use-toast';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

interface TradeFormProps {
  currentPrice: number;
  balances: Balance[];
  onSubmit: (request: OrderRequest) => Trade | { error: string };
}

export const TradeForm = ({ currentPrice, balances, onSubmit }: TradeFormProps) => {
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [orderType, setOrderType] = useState<'market' | 'limit'>('limit');
  const [size, setSize] = useState('');
  const [price, setPrice] = useState(currentPrice.toString());
  const [isSubmitting, setIsSubmitting] = useState(false);

  const usdBalance = balances.find(b => b.asset === 'USD')?.available || 0;
  const btcBalance = balances.find(b => b.asset === 'BTC')?.available || 0;

  const orderValue = (parseFloat(size) || 0) * (orderType === 'market' ? currentPrice : parseFloat(price) || 0);
  const fee = orderValue * 0.001;
  const total = orderValue + (side === 'buy' ? fee : -fee);

  const handleSubmit = async () => {
    if (!size || parseFloat(size) <= 0) {
      toast({
        title: "Invalid Order",
        description: "Please enter a valid size",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    // Simulate network latency
    await new Promise(resolve => setTimeout(resolve, 150 + Math.random() * 200));

    const request: OrderRequest = {
      symbol: 'BTC/USD',
      side,
      type: orderType,
      size: parseFloat(size),
      price: orderType === 'limit' ? parseFloat(price) : undefined,
      clientOrderId: uuidv4(),
      timestamp: Date.now(),
      nonce: `${Date.now()}-${Math.random().toString(36).substring(7)}`,
    };

    const result = onSubmit(request);

    if ('error' in result) {
      toast({
        title: "Order Rejected",
        description: result.error,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Order Executed",
        description: `${side.toUpperCase()} ${result.filledSize} BTC @ $${result.price.toFixed(2)}`,
      });
      setSize('');
    }

    setIsSubmitting(false);
  };

  const handlePercentage = (percent: number) => {
    if (side === 'buy') {
      const orderPrice = orderType === 'market' ? currentPrice : parseFloat(price) || currentPrice;
      const maxBtc = (usdBalance * percent) / orderPrice / (1 + 0.001);
      setSize(maxBtc.toFixed(6));
    } else {
      setSize((btcBalance * percent).toFixed(6));
    }
  };

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-header">
        <h2 className="panel-title">Place Order</h2>
      </div>

      <div className="panel-content flex-1 flex flex-col gap-4">
        {/* Buy/Sell Tabs */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setSide('buy')}
            className={cn(
              "py-2.5 rounded-md font-medium text-sm transition-all",
              side === 'buy'
                ? "bg-buy text-success-foreground shadow-glow-success"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            )}
          >
            Buy
          </button>
          <button
            onClick={() => setSide('sell')}
            className={cn(
              "py-2.5 rounded-md font-medium text-sm transition-all",
              side === 'sell'
                ? "bg-sell text-destructive-foreground shadow-glow-destructive"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            )}
          >
            Sell
          </button>
        </div>

        {/* Order Type */}
        <Tabs value={orderType} onValueChange={(v) => setOrderType(v as 'market' | 'limit')}>
          <TabsList className="w-full bg-secondary">
            <TabsTrigger value="limit" className="flex-1">Limit</TabsTrigger>
            <TabsTrigger value="market" className="flex-1">Market</TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Price Input (Limit only) */}
        {orderType === 'limit' && (
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Price (USD)</Label>
            <Input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="font-mono bg-input border-border"
              placeholder="0.00"
            />
          </div>
        )}

        {/* Size Input */}
        <div className="space-y-2">
          <div className="flex justify-between">
            <Label className="text-xs text-muted-foreground">Size (BTC)</Label>
            <span className="text-xs text-muted-foreground font-mono">
              Avail: {side === 'buy' ? `$${usdBalance.toFixed(2)}` : `${btcBalance.toFixed(6)} BTC`}
            </span>
          </div>
          <Input
            type="number"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="font-mono bg-input border-border"
            placeholder="0.000000"
          />
          <div className="flex gap-2">
            {[0.25, 0.5, 0.75, 1].map(p => (
              <button
                key={p}
                onClick={() => handlePercentage(p)}
                className="flex-1 py-1 text-xs bg-secondary text-muted-foreground hover:text-foreground rounded transition-colors"
              >
                {p * 100}%
              </button>
            ))}
          </div>
        </div>

        {/* Order Summary */}
        <div className="space-y-2 py-3 border-t border-b border-border">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Order Value</span>
            <span className="font-mono">${orderValue.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Fee (0.1%)</span>
            <span className="font-mono">${fee.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm font-medium">
            <span className="text-muted-foreground">Total</span>
            <span className="font-mono">${total.toFixed(2)}</span>
          </div>
        </div>

        {/* Submit Button */}
        <Button
          onClick={handleSubmit}
          disabled={isSubmitting || !size || parseFloat(size) <= 0}
          className={cn(
            "w-full py-6 font-semibold text-base transition-all",
            side === 'buy'
              ? "bg-buy hover:bg-buy/90 text-success-foreground"
              : "bg-sell hover:bg-sell/90 text-destructive-foreground"
          )}
        >
          {isSubmitting ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            `${side === 'buy' ? 'Buy' : 'Sell'} BTC`
          )}
        </Button>

        {orderType === 'market' && (
          <p className="text-xs text-muted-foreground text-center">
            Market orders may experience slippage
          </p>
        )}
      </div>
    </div>
  );
};
