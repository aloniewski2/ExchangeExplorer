import { useState, useEffect, useCallback, useRef } from 'react';
import { OrderBook, OrderBookEntry, MarketData, Trade, Position, Balance, SystemHealth, OrderRequest } from '@/types/exchange';
import { v4 as uuidv4 } from 'uuid';

// Gemini v1 WebSocket - simpler, doesn't require subscription message
const GEMINI_WS_URL = 'wss://api.gemini.com/v1/marketdata/BTCUSD?top_of_book=false&offers=true&bids=true&trades=true';

interface GeminiV1Event {
  type: 'update' | 'heartbeat';
  eventId?: number;
  timestamp?: number;
  timestampms?: number;
  socket_sequence?: number;
  events?: GeminiV1Update[];
}

interface GeminiV1Update {
  type: 'change' | 'trade' | 'auction' | 'block_trade';
  side?: 'bid' | 'ask';
  price?: string;
  remaining?: string;
  delta?: string;
  reason?: string;
  // Trade fields
  tid?: number;
  amount?: string;
  makerSide?: string;
}

export const useGeminiWebSocket = () => {
  const [orderBook, setOrderBook] = useState<OrderBook>({
    bids: [],
    asks: [],
    spread: 0,
    spreadPercent: 0,
    lastUpdate: Date.now(),
  });
  
  const [currentPrice, setCurrentPrice] = useState(0);
  const [previousPrice, setPreviousPrice] = useState(0);
  const [marketData, setMarketData] = useState<MarketData>({
    symbol: 'BTC/USD',
    price: 0,
    change24h: 0,
    changePercent24h: 0,
    high24h: 0,
    low24h: Infinity,
    volume24h: 0,
    lastUpdate: Date.now(),
  });
  
  const [recentTrades, setRecentTrades] = useState<Trade[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [balances, setBalances] = useState<Balance[]>([
    { asset: 'USD', available: 100000, locked: 0, total: 100000 },
    { asset: 'BTC', available: 0, locked: 0, total: 0 },
    { asset: 'ETH', available: 0, locked: 0, total: 0 },
  ]);
  
  const [systemHealth, setSystemHealth] = useState<SystemHealth>({
    status: 'offline',
    latency: 0,
    latencyMetrics: { current: 0, p50: 0, p95: 0, p99: 0, samples: [], sampleCount: 0 },
    uptime: 99.99,
    errorRate: 0,
    throughput: 0,
    wsConnected: false,
    lastHeartbeat: Date.now(),
    totalRequests: 0,
    failedRequests: 0,
    invariantViolations: 0,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const orderBookRef = useRef<Map<string, { side: 'bid' | 'ask'; price: number; size: number }>>(new Map());
  const messageCountRef = useRef(0);
  const lastMessageTimeRef = useRef(Date.now());
  const connectionStartRef = useRef(Date.now());
  const orderIdSet = useRef(new Set<string>());
  const requestCount = useRef(0);
  const startTime = useRef(Date.now());
  const basePrice = useRef(0);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;
  const lastTradePrice = useRef(0);

  const processOrderBook = useCallback(() => {
    const bidsMap = new Map<number, number>();
    const asksMap = new Map<number, number>();

    orderBookRef.current.forEach((entry) => {
      if (entry.size > 0) {
        if (entry.side === 'bid') {
          bidsMap.set(entry.price, (bidsMap.get(entry.price) || 0) + entry.size);
        } else {
          asksMap.set(entry.price, (asksMap.get(entry.price) || 0) + entry.size);
        }
      }
    });

    // Sort and calculate totals
    const sortedBids = Array.from(bidsMap.entries())
      .sort((a, b) => b[0] - a[0])
      .slice(0, 15);
    
    const sortedAsks = Array.from(asksMap.entries())
      .sort((a, b) => a[0] - b[0])
      .slice(0, 15);

    let bidTotal = 0;
    let askTotal = 0;

    const bids: OrderBookEntry[] = sortedBids.map(([price, size]) => {
      bidTotal += size;
      return { price, size, total: bidTotal, depth: 0 };
    });

    const asks: OrderBookEntry[] = sortedAsks.map(([price, size]) => {
      askTotal += size;
      return { price, size, total: askTotal, depth: 0 };
    });

    const maxTotal = Math.max(bidTotal, askTotal) || 1;
    bids.forEach(b => b.depth = (b.total / maxTotal) * 100);
    asks.forEach(a => a.depth = (a.total / maxTotal) * 100);

    const bestBid = bids[0]?.price || 0;
    const bestAsk = asks[0]?.price || 0;
    const spread = bestBid > 0 && bestAsk > 0 ? bestAsk - bestBid : 0;
    const midPrice = bestBid > 0 && bestAsk > 0 ? (bestBid + bestAsk) / 2 : (lastTradePrice.current || 0);
    const spreadPercent = midPrice > 0 ? (spread / midPrice) * 100 : 0;

    setOrderBook({
      bids,
      asks,
      spread: Number(spread.toFixed(2)),
      spreadPercent: Number(spreadPercent.toFixed(4)),
      lastUpdate: Date.now(),
    });

    // Update current price based on mid price or last trade
    if (midPrice > 0) {
      setCurrentPrice(prev => {
        setPreviousPrice(prev);
        return midPrice;
      });

      // Set base price on first update
      if (basePrice.current === 0) {
        basePrice.current = midPrice;
      }

      setMarketData(prev => ({
        ...prev,
        price: midPrice,
        change24h: midPrice - basePrice.current,
        changePercent24h: basePrice.current > 0 ? ((midPrice - basePrice.current) / basePrice.current) * 100 : 0,
        high24h: Math.max(prev.high24h, midPrice),
        low24h: prev.low24h === Infinity ? midPrice : Math.min(prev.low24h, midPrice),
        lastUpdate: Date.now(),
      }));
    }
  }, []);

  const handleMessage = useCallback((event: MessageEvent) => {
    const now = Date.now();
    messageCountRef.current++;

    try {
      const data: GeminiV1Event = JSON.parse(event.data);
      
      // Calculate latency from message timestamp
      let latency = 0;
      if (data.timestampms) {
        latency = now - data.timestampms;
      }
      lastMessageTimeRef.current = now;

      if (data.type === 'heartbeat') {
        setSystemHealth(prev => ({
          ...prev,
          lastHeartbeat: now,
          wsConnected: true,
          status: 'online',
        }));
        return;
      }

      if (data.type === 'update' && data.events) {
        data.events.forEach((update) => {
          if (update.type === 'change' && update.side && update.price) {
            const price = parseFloat(update.price);
            const remaining = parseFloat(update.remaining || '0');
            const key = `${update.side}-${update.price}`;

            if (remaining === 0) {
              orderBookRef.current.delete(key);
            } else {
              orderBookRef.current.set(key, {
                side: update.side,
                price,
                size: remaining,
              });
            }
          } else if (update.type === 'trade' && update.price && update.amount) {
            const tradePrice = parseFloat(update.price);
            const tradeAmount = parseFloat(update.amount);
            lastTradePrice.current = tradePrice;

            const newTrade: Trade = {
              id: update.tid?.toString() || uuidv4(),
              symbol: 'BTC/USD',
              side: update.makerSide === 'bid' ? 'sell' : 'buy', // Taker is opposite of maker
              type: 'market',
              price: tradePrice,
              size: tradeAmount,
              filledSize: tradeAmount,
              status: 'filled',
              fee: 0,
              timestamp: data.timestampms || now,
            };
            
            setRecentTrades(prev => [newTrade, ...prev].slice(0, 30));

            // Update price immediately on trade
            setCurrentPrice(prev => {
              setPreviousPrice(prev);
              return tradePrice;
            });

            if (basePrice.current === 0) {
              basePrice.current = tradePrice;
            }

            setMarketData(prev => ({
              ...prev,
              price: tradePrice,
              change24h: tradePrice - basePrice.current,
              changePercent24h: basePrice.current > 0 ? ((tradePrice - basePrice.current) / basePrice.current) * 100 : 0,
              high24h: Math.max(prev.high24h, tradePrice),
              low24h: prev.low24h === Infinity ? tradePrice : Math.min(prev.low24h, tradePrice),
              volume24h: prev.volume24h + tradeAmount,
              lastUpdate: now,
            }));
          }
        });

        processOrderBook();
      }

      // Update system health
      const elapsed = (now - connectionStartRef.current) / 1000;
      const throughput = Math.round(messageCountRef.current / Math.max(elapsed, 1));

      setSystemHealth(prev => ({
        ...prev,
        status: 'online',
        latency: Math.max(0, Math.min(latency, 1000)),
        throughput,
        wsConnected: true,
        lastHeartbeat: now,
        errorRate: Math.max(0, prev.errorRate - 0.001),
      }));

    } catch (error) {
      console.error('Error parsing WebSocket message:', error);
      setSystemHealth(prev => ({
        ...prev,
        errorRate: Math.min(1, prev.errorRate + 0.01),
      }));
    }
  }, [processOrderBook]);

  const handleMessageRef = useRef(handleMessage);
  handleMessageRef.current = handleMessage;

  const connectRef = useRef<() => void>();

  useEffect(() => {
    const connect = () => {
      if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) {
        return;
      }

      console.log('Connecting to Gemini WebSocket...');
      connectionStartRef.current = Date.now();
      messageCountRef.current = 0;
      orderBookRef.current.clear();

      setSystemHealth(prev => ({
        ...prev,
        status: 'degraded',
        wsConnected: false,
      }));

      try {
        const ws = new WebSocket(GEMINI_WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('Connected to Gemini WebSocket');
          reconnectAttempts.current = 0;
          
          setSystemHealth(prev => ({
            ...prev,
            status: 'online',
            wsConnected: true,
            lastHeartbeat: Date.now(),
            errorRate: 0,
          }));
        };

        ws.onmessage = (event) => handleMessageRef.current(event);

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          setSystemHealth(prev => ({
            ...prev,
            status: 'degraded',
            errorRate: Math.min(1, prev.errorRate + 0.1),
          }));
        };

        ws.onclose = (event) => {
          console.log('WebSocket closed:', event.code, event.reason);
          wsRef.current = null;
          
          setSystemHealth(prev => ({
            ...prev,
            status: 'offline',
            wsConnected: false,
          }));

          // Attempt to reconnect with exponential backoff
          if (reconnectAttempts.current < maxReconnectAttempts) {
            reconnectAttempts.current++;
            const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
            console.log(`Reconnecting in ${delay}ms (attempt ${reconnectAttempts.current})`);
            setTimeout(connect, delay);
          }
        };
      } catch (error) {
        console.error('Failed to create WebSocket:', error);
        setSystemHealth(prev => ({
          ...prev,
          status: 'offline',
          wsConnected: false,
        }));
      }
    };

    connectRef.current = connect;
    connect();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  // Update positions when price changes
  useEffect(() => {
    if (currentPrice > 0) {
      setPositions(prev => prev.map(pos => ({
        ...pos,
        currentPrice,
        pnl: (currentPrice - pos.averagePrice) * pos.quantity,
        pnlPercent: pos.averagePrice > 0 ? ((currentPrice - pos.averagePrice) / pos.averagePrice) * 100 : 0,
        value: currentPrice * pos.quantity,
      })));
    }
  }, [currentPrice]);

  const submitOrder = useCallback((request: OrderRequest): Trade | { error: string } => {
    requestCount.current++;
    
    // Idempotency check
    if (orderIdSet.current.has(request.clientOrderId)) {
      return { error: 'DUPLICATE_ORDER: Order ID already exists' };
    }
    
    // Rate limiting
    const elapsed = (Date.now() - startTime.current) / 1000;
    const rate = requestCount.current / Math.max(elapsed, 1);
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

    if (currentPrice <= 0) {
      return { error: 'NO_MARKET_DATA: Waiting for market data' };
    }
    
    // Balance check
    const usdBalance = balances.find(b => b.asset === 'USD');
    const btcBalance = balances.find(b => b.asset === 'BTC');
    
    const orderPrice = request.type === 'market' ? currentPrice : request.price!;
    const orderValue = orderPrice * request.size;
    const fee = orderValue * 0.001;
    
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
      slippage = (Math.random() * 0.001) * (request.side === 'buy' ? 1 : -1);
      executionPrice = orderPrice * (1 + slippage);
    }
    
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

  const reconnect = useCallback(() => {
    connectRef.current?.();
  }, []);

  return {
    currentPrice,
    previousPrice,
    orderBook,
    marketData,
    trades,
    recentTrades,
    positions,
    balances,
    systemHealth,
    submitOrder,
    reconnect,
  };
};
