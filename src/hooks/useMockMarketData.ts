import { useState, useCallback, useRef } from 'react';
import { MockMarketDataConfig, MockOrderBookSnapshot } from '@/types/testing';
import { OrderBook, OrderBookEntry, MarketData, Trade } from '@/types/exchange';

// Deterministic mock data for reproducible tests
const MOCK_PRICE_SEQUENCE = [
  97500, 97520, 97480, 97550, 97600, 97580, 97620, 97700, 97650, 97600,
  97550, 97500, 97450, 97400, 97450, 97500, 97550, 97600, 97650, 97700,
];

const generateMockOrderBook = (midPrice: number): MockOrderBookSnapshot => {
  const bids: Array<{ price: number; size: number }> = [];
  const asks: Array<{ price: number; size: number }> = [];

  for (let i = 0; i < 15; i++) {
    bids.push({
      price: midPrice - (i + 1) * 5,
      size: Math.round((Math.random() * 2 + 0.5) * 100000) / 100000,
    });
    asks.push({
      price: midPrice + (i + 1) * 5,
      size: Math.round((Math.random() * 2 + 0.5) * 100000) / 100000,
    });
  }

  return { timestamp: Date.now(), bids, asks, midPrice };
};

const DEFAULT_CONFIG: MockMarketDataConfig = {
  initialPrice: 97500,
  priceSequence: MOCK_PRICE_SEQUENCE,
  orderBookSnapshots: MOCK_PRICE_SEQUENCE.map(p => generateMockOrderBook(p)),
  tickIntervalMs: 100,
};

export const useMockMarketData = (config: MockMarketDataConfig = DEFAULT_CONFIG) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentPrice, setCurrentPrice] = useState(config.initialPrice);
  const [previousPrice, setPreviousPrice] = useState(config.initialPrice);
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const getCurrentOrderBook = useCallback((): OrderBook => {
    const snapshot = config.orderBookSnapshots[currentIndex % config.orderBookSnapshots.length];
    
    let bidTotal = 0;
    let askTotal = 0;

    const bids: OrderBookEntry[] = snapshot.bids.map(b => {
      bidTotal += b.size;
      return { price: b.price, size: b.size, total: bidTotal, depth: 0 };
    });

    const asks: OrderBookEntry[] = snapshot.asks.map(a => {
      askTotal += a.size;
      return { price: a.price, size: a.size, total: askTotal, depth: 0 };
    });

    const maxTotal = Math.max(bidTotal, askTotal) || 1;
    bids.forEach(b => b.depth = (b.total / maxTotal) * 100);
    asks.forEach(a => a.depth = (a.total / maxTotal) * 100);

    const spread = asks[0].price - bids[0].price;

    return {
      bids,
      asks,
      spread,
      spreadPercent: (spread / snapshot.midPrice) * 100,
      lastUpdate: Date.now(),
    };
  }, [config.orderBookSnapshots, currentIndex]);

  const getMarketData = useCallback((): MarketData => {
    const basePrice = config.initialPrice;
    return {
      symbol: 'BTC/USD',
      price: currentPrice,
      change24h: currentPrice - basePrice,
      changePercent24h: ((currentPrice - basePrice) / basePrice) * 100,
      high24h: Math.max(...config.priceSequence),
      low24h: Math.min(...config.priceSequence),
      volume24h: 1250.5,
      lastUpdate: Date.now(),
    };
  }, [currentPrice, config]);

  const tick = useCallback(() => {
    setCurrentIndex(prev => {
      const next = (prev + 1) % config.priceSequence.length;
      setPreviousPrice(currentPrice);
      setCurrentPrice(config.priceSequence[next]);
      return next;
    });
  }, [config.priceSequence, currentPrice]);

  const start = useCallback(() => {
    if (intervalRef.current) return;
    setIsRunning(true);
    intervalRef.current = setInterval(tick, config.tickIntervalMs);
  }, [tick, config.tickIntervalMs]);

  const stop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsRunning(false);
  }, []);

  const reset = useCallback(() => {
    stop();
    setCurrentIndex(0);
    setCurrentPrice(config.initialPrice);
    setPreviousPrice(config.initialPrice);
  }, [stop, config.initialPrice]);

  const setPrice = useCallback((price: number) => {
    setPreviousPrice(currentPrice);
    setCurrentPrice(price);
  }, [currentPrice]);

  const advanceTicks = useCallback((count: number) => {
    for (let i = 0; i < count; i++) {
      tick();
    }
  }, [tick]);

  return {
    currentPrice,
    previousPrice,
    currentIndex,
    isRunning,
    orderBook: getCurrentOrderBook(),
    marketData: getMarketData(),
    start,
    stop,
    reset,
    tick,
    setPrice,
    advanceTicks,
  };
};
