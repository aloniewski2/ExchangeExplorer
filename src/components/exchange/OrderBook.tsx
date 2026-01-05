import { OrderBook as OrderBookType } from '@/types/exchange';
import { cn } from '@/lib/utils';

interface OrderBookProps {
  orderBook: OrderBookType;
}

export const OrderBook = ({ orderBook }: OrderBookProps) => {
  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-header">
        <h2 className="panel-title">Order Book</h2>
        <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
          <span>Spread: ${orderBook.spread}</span>
          <span className="text-muted-foreground/50">|</span>
          <span>{orderBook.spreadPercent.toFixed(4)}%</span>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="grid grid-cols-3 gap-2 px-4 py-2 text-xs font-medium text-muted-foreground border-b border-border">
          <span>Price (USD)</span>
          <span className="text-right">Size (BTC)</span>
          <span className="text-right">Total</span>
        </div>

        {/* Asks (reversed to show highest at bottom) */}
        <div className="flex-1 overflow-y-auto">
          <div className="flex flex-col-reverse">
            {orderBook.asks.slice().reverse().map((ask, i) => (
              <div 
                key={`ask-${i}`}
                className="order-book-row relative grid grid-cols-3 gap-2 px-4 py-1"
              >
                <div 
                  className="absolute inset-0 bg-sell-muted origin-right"
                  style={{ width: `${ask.depth}%` }}
                />
                <span className="relative data-cell text-sell">{ask.price.toFixed(2)}</span>
                <span className="relative data-cell text-right text-foreground">{ask.size.toFixed(6)}</span>
                <span className="relative data-cell text-right text-muted-foreground">{ask.total.toFixed(4)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Spread indicator */}
        <div className="px-4 py-2 bg-secondary/50 border-y border-border">
          <div className="flex items-center justify-between">
            <span className="text-sm font-mono font-semibold text-foreground">
              ${orderBook.asks[0]?.price.toFixed(2) || '—'}
            </span>
            <span className="text-xs text-muted-foreground">
              Spread: {orderBook.spreadPercent.toFixed(4)}%
            </span>
          </div>
        </div>

        {/* Bids */}
        <div className="flex-1 overflow-y-auto">
          {orderBook.bids.map((bid, i) => (
            <div 
              key={`bid-${i}`}
              className="order-book-row relative grid grid-cols-3 gap-2 px-4 py-1"
            >
              <div 
                className="absolute inset-0 bg-buy-muted origin-right"
                style={{ width: `${bid.depth}%` }}
              />
              <span className="relative data-cell text-buy">{bid.price.toFixed(2)}</span>
              <span className="relative data-cell text-right text-foreground">{bid.size.toFixed(6)}</span>
              <span className="relative data-cell text-right text-muted-foreground">{bid.total.toFixed(4)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
