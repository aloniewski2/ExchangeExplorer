import { useState, useEffect, useCallback, useRef } from 'react';
import { OrderBook, OrderBookEntry, MarketData, Trade, Position, Balance, SystemHealth, OrderRequest } from '@/types/exchange';
import { v4 as uuidv4 } from 'uuid';

// Simulated starting price for BTC/USD
const BASE_PRICE = 43250.00;
const PRICE_VOLATILITY = 0.0005;
const UPDATE_INTERVAL = 100;

const generateOrderBookEntry = (
  basePrice: number,
  index: number,
  side: 'bid' | 'ask',
  previousTotal: number
): OrderBookEntry => {
  const priceOffset = (index + 1) * (Math.random() * 5 + 1);
  const price = side === 'bid' 
    ? basePrice - priceOffset 
    : basePrice + priceOffset;
  const size = Math.random() * 2 + 0.01;
  const total = previousTotal + size;
  
  return {
    price: Number(price.toFixed(2)),
    size: Number(size.toFixed(8)),
    total: Number(total.toFixed(8)),
    depth: 0,
  };
};

const generateOrderBook = (midPrice: number): OrderBook => {
  let bidTotal = 0;
  let askTotal = 0;
  
  const bids: OrderBookEntry[] = [];
  const asks: OrderBookEntry[] = [];
  
  for (let i = 0; i < 15; i++) {
    const bid = generateOrderBookEntry(midPrice, i, 'bid', bidTotal);
    bidTotal = bid.total;
    bids.push(bid);
    
    const ask = generateOrderBookEntry(midPrice, i, 'ask', askTotal);
    askTotal = ask.total;
    asks.push(ask);
  }
  
  const maxTotal = Math.max(bidTotal, askTotal);
  bids.forEach(b => b.depth = (b.total / maxTotal) * 100);
  asks.forEach(a => a.depth = (a.total / maxTotal) * 100);
  
  const spread = asks[0].price - bids[0].price;
  const spreadPercent = (spread / midPrice) * 100;
  
  return {
    bids,
    asks,
    spread: Number(spread.toFixed(2)),
    spreadPercent: Number(spreadPercent.toFixed(4)),
    lastUpdate: Date.now(),
  };
};

export const useMarketSimulator = () => {
  const [currentPrice, setCurrentPrice] = useState(BASE_PRICE);
  const [previousPrice, setPreviousPrice] = useState(BASE_PRICE);
  const [orderBook, setOrderBook] = useState<OrderBook>(() => generateOrderBook(BASE_PRICE));
  const [marketData, setMarketData] = useState<MarketData>({
    symbol: 'BTC/USD',
    price: BASE_PRICE,
    change24h: 0,
    changePercent24h: 0,
    high24h: BASE_PRICE * 1.02,
    low24h: BASE_PRICE * 0.98,
    volume24h: 12543.78,
    lastUpdate: Date.now(),
  });
  
  const [trades, setTrades] = useState<Trade[]>([]);
  const [positions, setPositions] = useState<Position[]>([
    {
      symbol: 'BTC',
      quantity: 1.5,
      averagePrice: 42800,
      currentPrice: BASE_PRICE,
      pnl: (BASE_PRICE - 42800) * 1.5,
      pnlPercent: ((BASE_PRICE - 42800) / 42800) * 100,
      value: BASE_PRICE * 1.5,
    },
  ]);
  
  const [balances, setBalances] = useState<Balance[]>([
    { asset: 'USD', available: 50000, locked: 0, total: 50000 },
    { asset: 'BTC', available: 1.5, locked: 0, total: 1.5 },
    { asset: 'ETH', available: 10, locked: 0, total: 10 },
  ]);
  
  const [systemHealth, setSystemHealth] = useState<SystemHealth>({
    status: 'online',
    latency: 12,
    latencyMetrics: { current: 12, p50: 10, p95: 25, p99: 45, samples: [], sampleCount: 0 },
    uptime: 99.98,
    errorRate: 0.01,
    throughput: 1250,
    wsConnected: true,
    lastHeartbeat: Date.now(),
    totalRequests: 0,
    failedRequests: 0,
    invariantViolations: 0,
  });
  
  const orderIdSet = useRef(new Set<string>());
  const requestCount = useRef(0);
  const startTime = useRef(Date.now());

  // Price simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentPrice(prev => {
        setPreviousPrice(prev);
        const change = prev * PRICE_VOLATILITY * (Math.random() - 0.5);
        return Number((prev + change).toFixed(2));
      });
    }, UPDATE_INTERVAL);
    
    return () => clearInterval(interval);
  }, []);

  // Update order book when price changes
  useEffect(() => {
    setOrderBook(generateOrderBook(currentPrice));
    
    setMarketData(prev => ({
      ...prev,
      price: currentPrice,
      change24h: currentPrice - BASE_PRICE,
      changePercent24h: ((currentPrice - BASE_PRICE) / BASE_PRICE) * 100,
      high24h: Math.max(prev.high24h, currentPrice),
      low24h: Math.min(prev.low24h, currentPrice),
      lastUpdate: Date.now(),
    }));
    
    setPositions(prev => prev.map(pos => ({
      ...pos,
      currentPrice,
      pnl: (currentPrice - pos.averagePrice) * pos.quantity,
      pnlPercent: ((currentPrice - pos.averagePrice) / pos.averagePrice) * 100,
      value: currentPrice * pos.quantity,
    })));
  }, [currentPrice]);

  // System health simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setSystemHealth(prev => ({
        ...prev,
        latency: Math.floor(8 + Math.random() * 15),
        throughput: Math.floor(1000 + Math.random() * 500),
        lastHeartbeat: Date.now(),
      }));
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  const submitOrder = useCallback((request: OrderRequest): Trade | { error: string } => {
    requestCount.current++;
    
    // Idempotency check
    if (orderIdSet.current.has(request.clientOrderId)) {
      return { error: 'DUPLICATE_ORDER: Order ID already exists' };
    }
    
    // Rate limiting (simple simulation)
    const elapsed = (Date.now() - startTime.current) / 1000;
    const rate = requestCount.current / elapsed;
    if (rate > 10) {
      return { error: 'RATE_LIMITED: Too many requests' };
    }
    
    // Input validation
    if (request.size <= 0) {
      return { error: 'INVALID_SIZE: Order size must be positive' };
    }
    
    if (request.type === 'limit' && (!request.price || request.price <= 0)) {
      return { error: 'INVALID_PRICE: Limit orders require valid price' };
    }
    
    // Balance check
    const usdBalance = balances.find(b => b.asset === 'USD');
    const btcBalance = balances.find(b => b.asset === 'BTC');
    
    const orderPrice = request.type === 'market' ? currentPrice : request.price!;
    const orderValue = orderPrice * request.size;
    const fee = orderValue * 0.001; // 0.1% fee
    
    if (request.side === 'buy') {
      if (!usdBalance || usdBalance.available < orderValue + fee) {
        return { error: 'INSUFFICIENT_BALANCE: Not enough USD' };
      }
    } else {
      if (!btcBalance || btcBalance.available < request.size) {
        return { error: 'INSUFFICIENT_BALANCE: Not enough BTC' };
      }
    }
    
    // Simulate slippage for market orders
    let executionPrice = orderPrice;
    let slippage = 0;
    if (request.type === 'market') {
      slippage = (Math.random() * 0.002) * (request.side === 'buy' ? 1 : -1);
      executionPrice = orderPrice * (1 + slippage);
    }
    
    // Create trade
    const trade: Trade = {
      id: uuidv4(),
      symbol: request.symbol,
      side: request.side,
      type: request.type,
      price: Number(executionPrice.toFixed(2)),
      size: request.size,
      filledSize: request.size,
      status: 'filled',
      fee: Number(fee.toFixed(2)),
      timestamp: Date.now(),
      slippage: slippage * 100,
    };
    
    orderIdSet.current.add(request.clientOrderId);
    
    // Update balances atomically
    setBalances(prev => prev.map(b => {
      if (request.side === 'buy') {
        if (b.asset === 'USD') {
          return { ...b, available: b.available - orderValue - fee, total: b.total - orderValue - fee };
        }
        if (b.asset === 'BTC') {
          return { ...b, available: b.available + request.size, total: b.total + request.size };
        }
      } else {
        if (b.asset === 'BTC') {
          return { ...b, available: b.available - request.size, total: b.total - request.size };
        }
        if (b.asset === 'USD') {
          return { ...b, available: b.available + orderValue - fee, total: b.total + orderValue - fee };
        }
      }
      return b;
    }));
    
    // Update positions
    setPositions(prev => {
      const existing = prev.find(p => p.symbol === 'BTC');
      if (request.side === 'buy') {
        if (existing) {
          const newQty = existing.quantity + request.size;
          const newAvgPrice = ((existing.averagePrice * existing.quantity) + (executionPrice * request.size)) / newQty;
          return prev.map(p => p.symbol === 'BTC' ? {
            ...p,
            quantity: newQty,
            averagePrice: newAvgPrice,
            pnl: (currentPrice - newAvgPrice) * newQty,
            pnlPercent: ((currentPrice - newAvgPrice) / newAvgPrice) * 100,
            value: currentPrice * newQty,
          } : p);
        }
        return [...prev, {
          symbol: 'BTC',
          quantity: request.size,
          averagePrice: executionPrice,
          currentPrice,
          pnl: 0,
          pnlPercent: 0,
          value: currentPrice * request.size,
        }];
      } else {
        if (existing) {
          const newQty = existing.quantity - request.size;
          if (newQty <= 0) {
            return prev.filter(p => p.symbol !== 'BTC');
          }
          return prev.map(p => p.symbol === 'BTC' ? {
            ...p,
            quantity: newQty,
            value: currentPrice * newQty,
            pnl: (currentPrice - p.averagePrice) * newQty,
          } : p);
        }
        return prev;
      }
    });
    
    setTrades(prev => [trade, ...prev].slice(0, 50));
    
    return trade;
  }, [currentPrice, balances]);

  return {
    currentPrice,
    previousPrice,
    orderBook,
    marketData,
    trades,
    positions,
    balances,
    systemHealth,
    submitOrder,
  };
};
