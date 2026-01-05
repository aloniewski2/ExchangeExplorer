// Test Framework Types
export interface TestAssertion {
  type: 'equals' | 'notEquals' | 'greaterThan' | 'lessThan' | 'contains' | 'exists' | 'notExists' | 'truthy' | 'falsy';
  path: string; // JSONPath to value in result
  expected?: unknown;
  message?: string;
}

export interface TestStep {
  id: string;
  name: string;
  action: 'submitOrder' | 'getBalances' | 'getPositions' | 'getOrders' | 'getOrderBook' | 'wait' | 'setPrice' | 'injectFailure' | 'clearFailures' | 'runInvariantChecks' | 'rapidRequests';
  input?: Record<string, unknown>;
  assertions: TestAssertion[];
  retries?: number;
  timeoutMs?: number;
  skipInvariantCheck?: boolean;
  expectsError?: boolean; // When true, 4xx responses are expected and not treated as failures
}

export interface TestScenario {
  id: string;
  name: string;
  description: string;
  suite: TestSuiteType;
  steps: TestStep[];
  setup?: () => Promise<void>;
  teardown?: () => Promise<void>;
}

export type TestSuiteType = 'correctness' | 'idempotency' | 'rateLimiting' | 'performance' | 'failureInjection' | 'edgeCases' | 'stateRecovery';

export interface TestSuite {
  id: TestSuiteType;
  name: string;
  description: string;
  scenarios: TestScenario[];
}

export interface StepResult {
  stepId: string;
  stepName: string;
  passed: boolean;
  duration: number;
  result?: unknown;
  error?: string;
  assertionResults: AssertionResult[];
  invariantChecksPassed?: boolean;
  invariantViolations?: string[];
}

export interface AssertionResult {
  assertion: TestAssertion;
  passed: boolean;
  actual?: unknown;
  error?: string;
}

export interface ScenarioResult {
  scenarioId: string;
  scenarioName: string;
  suite: TestSuiteType;
  passed: boolean;
  duration: number;
  stepResults: StepResult[];
  debugSnapshot?: DebugSnapshot;
}

export interface SuiteResult {
  suiteId: TestSuiteType;
  suiteName: string;
  passed: boolean;
  duration: number;
  scenarioResults: ScenarioResult[];
  passedCount: number;
  failedCount: number;
}

export interface TestReport {
  id: string;
  timestamp: number;
  testMode: boolean;
  suiteResults: SuiteResult[];
  totalPassed: number;
  totalFailed: number;
  totalDuration: number;
  performanceMetrics?: PerformanceMetrics;
}

export interface PerformanceMetrics {
  orderbookReadLatency: LatencyStats;
  orderSubmitLatency: LatencyStats;
  throughput: {
    reads: number;
    writes: number;
  };
  errorRate: number;
}

export interface LatencyStats {
  p50: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  mean: number;
  samples: number;
}

export interface DebugSnapshot {
  timestamp: number;
  balances: unknown;
  positions: unknown;
  orderBook: unknown;
  recentAuditEvents: unknown[];
  currentPrice: number;
  systemHealth: unknown;
}

// Mock Market Data
export interface MockOrderBookSnapshot {
  timestamp: number;
  bids: Array<{ price: number; size: number }>;
  asks: Array<{ price: number; size: number }>;
  midPrice: number;
}

export interface MockMarketDataConfig {
  initialPrice: number;
  priceSequence: number[];
  orderBookSnapshots: MockOrderBookSnapshot[];
  tickIntervalMs: number;
}

// Test Mode Configuration
export interface TestModeConfig {
  enabled: boolean;
  useMockData: boolean;
  rateLimitMultiplier: number; // Lower = easier testing
  failureInjectionEnabled: boolean;
  mockConfig: MockMarketDataConfig;
}
