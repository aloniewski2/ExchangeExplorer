export interface OrderBookEntry {
  price: number;
  size: number;
  total: number;
  depth: number;
}

export interface OrderBook {
  bids: OrderBookEntry[];
  asks: OrderBookEntry[];
  spread: number;
  spreadPercent: number;
  lastUpdate: number;
}

export interface Trade {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  price: number;
  size: number;
  filledSize: number;
  status: 'pending' | 'filled' | 'partial' | 'cancelled' | 'rejected';
  fee: number;
  timestamp: number;
  slippage?: number;
  clientOrderId?: string;
  hmacSignature?: string;
}

export interface Position {
  symbol: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercent: number;
  value: number;
}

export interface Balance {
  asset: string;
  available: number;
  locked: number;
  total: number;
}

export interface MarketData {
  symbol: string;
  price: number;
  change24h: number;
  changePercent24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  lastUpdate: number;
}

// Extended metrics with percentiles
export interface LatencyMetrics {
  current: number;
  p50: number;
  p95: number;
  p99: number;
  samples: number[];
  sampleCount: number;
}

export interface SystemHealth {
  status: 'online' | 'degraded' | 'offline';
  latency: number;
  latencyMetrics: LatencyMetrics;
  uptime: number;
  errorRate: number;
  throughput: number;
  wsConnected: boolean;
  lastHeartbeat: number;
  totalRequests: number;
  failedRequests: number;
  invariantViolations: number;
}

export interface OrderRequest {
  symbol: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  size: number;
  price?: number;
  clientOrderId: string;
  timestamp: number;
  nonce: string;
  hmacSignature?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: number;
  requestId: string;
}

// Audit log types
export type AuditEventType = 
  | 'ORDER_SUBMITTED'
  | 'ORDER_FILLED'
  | 'ORDER_REJECTED'
  | 'BALANCE_UPDATED'
  | 'POSITION_OPENED'
  | 'POSITION_CLOSED'
  | 'WS_CONNECTED'
  | 'WS_DISCONNECTED'
  | 'INVARIANT_VIOLATION'
  | 'RATE_LIMIT_HIT'
  | 'REPLAY_ATTACK_BLOCKED'
  | 'AUTH_FAILURE'
  | 'FAILURE_SIMULATION';

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  eventType: AuditEventType;
  severity: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  metadata: Record<string, unknown>;
  hash: string; // For immutability verification
  previousHash: string;
}

// HMAC Authentication
export interface HMACCredentials {
  apiKey: string;
  secretKey: string;
}

// Failure simulation
export interface FailureScenario {
  id: string;
  name: string;
  description: string;
  active: boolean;
  probability: number;
}

// Invariant check results
export interface InvariantCheckResult {
  name: string;
  passed: boolean;
  message: string;
  timestamp: number;
}
