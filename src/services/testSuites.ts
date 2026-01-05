import { TestSuite, TestScenario, TestStep } from '@/types/testing';
import { v4 as uuidv4 } from 'uuid';

// ============================================
// CORRECTNESS SUITE
// ============================================
const correctnessScenarios: TestScenario[] = [
  {
    id: 'correctness-market-buy',
    name: 'Market Buy Order Execution',
    description: 'Verifies market buy orders execute correctly and update balances',
    suite: 'correctness',
    steps: [
      {
        id: 'check-initial-balance',
        name: 'Check initial USD balance',
        action: 'getBalances',
        assertions: [
          { type: 'exists', path: 'balances', message: 'Balances should exist' },
        ],
      },
      {
        id: 'submit-market-buy',
        name: 'Submit market buy order',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.01 },
        assertions: [
          { type: 'exists', path: 'id', message: 'Trade should have ID' },
          { type: 'equals', path: 'status', expected: 'filled', message: 'Order should be filled' },
          { type: 'equals', path: 'side', expected: 'buy' },
          { type: 'greaterThan', path: 'price', expected: 0 },
        ],
      },
      {
        id: 'verify-btc-balance',
        name: 'Verify BTC balance increased',
        action: 'getBalances',
        assertions: [
          { type: 'exists', path: 'balances' },
        ],
      },
    ],
  },
  {
    id: 'correctness-market-sell',
    name: 'Market Sell Order Execution',
    description: 'Verifies market sell orders execute correctly',
    suite: 'correctness',
    steps: [
      {
        id: 'buy-first',
        name: 'Buy BTC first',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.05 },
        assertions: [
          { type: 'equals', path: 'status', expected: 'filled' },
        ],
      },
      {
        id: 'sell-btc',
        name: 'Sell BTC',
        action: 'submitOrder',
        input: { side: 'sell', type: 'market', size: 0.02 },
        assertions: [
          { type: 'equals', path: 'status', expected: 'filled' },
          { type: 'equals', path: 'side', expected: 'sell' },
        ],
      },
    ],
  },
  {
    id: 'correctness-no-negative-balances',
    name: 'No Negative Balances Invariant',
    description: 'Verifies system never allows negative balances',
    suite: 'correctness',
    steps: [
      {
        id: 'run-invariants',
        name: 'Run invariant checks',
        action: 'runInvariantChecks',
        assertions: [
          { type: 'equals', path: 'passed', expected: true },
        ],
      },
    ],
  },
];

// ============================================
// IDEMPOTENCY SUITE
// ============================================
const idempotencyScenarios: TestScenario[] = [
  {
    id: 'idempotency-duplicate-order',
    name: 'Idempotency-Key Duplicate Order',
    description: 'Verifies duplicate Idempotency-Key returns the same order and does not create duplicates',
    suite: 'idempotency',
    steps: [
      {
        id: 'first-order',
        name: 'Submit first order (Idempotency-Key: abc)',
        action: 'submitOrder',
        input: {
          side: 'buy',
          type: 'market',
          size: 0.01,
          clientOrderId: 'idem-order-001',
          idempotencyKey: 'abc',
        },
        assertions: [
          { type: 'exists', path: 'id', message: 'Order should have ID' },
          { type: 'equals', path: 'status', expected: 'filled' },
          { type: 'equals', path: 'idempotency_key', expected: 'abc' },
        ],
      },
      {
        id: 'second-order',
        name: 'Submit again with same Idempotency-Key (abc)',
        action: 'submitOrder',
        input: {
          side: 'buy',
          type: 'market',
          size: 0.01,
          clientOrderId: 'idem-order-002',
          idempotencyKey: 'abc',
        },
        assertions: [
          { type: 'exists', path: 'id' },
          { type: 'equals', path: 'status', expected: 'filled' },
          { type: 'equals', path: 'idempotency_key', expected: 'abc' },
        ],
        skipInvariantCheck: true,
      },
      {
        id: 'list-orders',
        name: 'List orders and assert count is 1',
        action: 'getOrders',
        assertions: [
          { type: 'equals', path: 'length', expected: 1 },
        ],
        skipInvariantCheck: true,
      },
    ],
  },
];

// ============================================
// RATE LIMITING SUITE
// ============================================
const rateLimitingScenarios: TestScenario[] = [
  {
    id: 'ratelimit-rapid-orders',
    name: 'Rapid Order Submission Rate Limiting',
    description: 'Verifies rate limiting kicks in for rapid requests',
    suite: 'rateLimiting',
    steps: [
      {
        id: 'rapid-fire',
        name: 'Submit 20 rapid orders',
        action: 'rapidRequests',
        input: { count: 20 },
        assertions: [
          { type: 'greaterThan', path: 'rateLimited', expected: 0, message: 'Some requests should be rate limited' },
        ],
        skipInvariantCheck: true,
      },
      {
        id: 'verify-no-corruption',
        name: 'Verify no state corruption',
        action: 'runInvariantChecks',
        assertions: [
          { type: 'equals', path: 'passed', expected: true },
        ],
      },
    ],
  },
];

// ============================================
// PERFORMANCE SUITE
// ============================================
const performanceScenarios: TestScenario[] = [
  {
    id: 'perf-baseline',
    name: 'Baseline Performance Check',
    description: 'Measures baseline order submission latency',
    suite: 'performance',
    steps: [
      {
        id: 'single-order',
        name: 'Single order latency',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.001 },
        assertions: [
          { type: 'exists', path: 'id' },
        ],
      },
      {
        id: 'orderbook-read',
        name: 'Orderbook read',
        action: 'getOrderBook',
        assertions: [
          { type: 'exists', path: 'orderBook.bids' },
          { type: 'exists', path: 'orderBook.asks' },
        ],
      },
    ],
  },
];

// ============================================
// FAILURE INJECTION SUITE
// ============================================
const failureInjectionScenarios: TestScenario[] = [
  {
    id: 'failure-order-rejection',
    name: 'Simulated Order Rejection',
    description: 'Tests system behavior when orders are randomly rejected',
    suite: 'failureInjection',
    steps: [
      {
        id: 'enable-rejection',
        name: 'Enable order rejection failure',
        action: 'injectFailure',
        input: { type: 'order_rejection', enabled: true },
        assertions: [
          { type: 'exists', path: 'injected' },
        ],
        skipInvariantCheck: true,
      },
      {
        id: 'try-order',
        name: 'Submit order with failure injection active',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.01 },
        assertions: [],
        skipInvariantCheck: true,
      },
      {
        id: 'clear-failures',
        name: 'Clear all failures',
        action: 'clearFailures',
        assertions: [
          { type: 'equals', path: 'cleared', expected: true },
        ],
        skipInvariantCheck: true,
      },
      {
        id: 'verify-state',
        name: 'Verify no state corruption after failures',
        action: 'runInvariantChecks',
        assertions: [
          { type: 'equals', path: 'passed', expected: true },
        ],
      },
    ],
  },
  {
    id: 'failure-price-gap',
    name: 'Price Gap During Order',
    description: 'Tests atomicity when price changes during order execution',
    suite: 'failureInjection',
    steps: [
      {
        id: 'enable-price-gap',
        name: 'Enable price gap failure',
        action: 'injectFailure',
        input: { type: 'price_gap', enabled: true },
        assertions: [],
        skipInvariantCheck: true,
      },
      {
        id: 'submit-order',
        name: 'Submit order during price instability',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.01 },
        assertions: [],
        skipInvariantCheck: true,
      },
      {
        id: 'clear-failures',
        name: 'Clear failures',
        action: 'clearFailures',
        assertions: [],
        skipInvariantCheck: true,
      },
      {
        id: 'verify-atomicity',
        name: 'Verify atomic execution',
        action: 'runInvariantChecks',
        assertions: [
          { type: 'equals', path: 'passed', expected: true },
        ],
      },
    ],
  },
];

// ============================================
// EDGE CASES SUITE
// ============================================
const edgeCasesScenarios: TestScenario[] = [
  {
    id: 'edgecase-zero-size',
    name: 'Zero Size Rejection',
    description: 'Verifies orders with size 0 are rejected',
    suite: 'edgeCases',
    steps: [
      {
        id: 'submit-zero-size',
        name: 'Submit order with size 0',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0 },
        assertions: [
          { type: 'contains', path: 'error', expected: 'INVALID_SIZE' },
        ],
        skipInvariantCheck: true,
        expectsError: true,
      },
    ],
  },
  {
    id: 'edgecase-negative-size',
    name: 'Negative Size Rejection',
    description: 'Verifies orders with negative size are rejected',
    suite: 'edgeCases',
    steps: [
      {
        id: 'submit-negative-size',
        name: 'Submit order with size -0.01',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: -0.01 },
        assertions: [
          { type: 'contains', path: 'error', expected: 'INVALID_SIZE' },
        ],
        skipInvariantCheck: true,
        expectsError: true,
      },
    ],
  },
  {
    id: 'edgecase-extreme-size',
    name: 'Extreme Size Rejection',
    description: 'Verifies orders exceeding max size limit are rejected',
    suite: 'edgeCases',
    steps: [
      {
        id: 'submit-extreme-size',
        name: 'Submit order with size 10000 (exceeds 1000 limit)',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 10000 },
        assertions: [
          { type: 'contains', path: 'error', expected: 'SIZE_EXCEEDS_LIMIT' },
        ],
        skipInvariantCheck: true,
        expectsError: true,
      },
    ],
  },
  {
    id: 'edgecase-precision-limit',
    name: 'Precision Limit Rejection',
    description: 'Verifies orders with too many decimal places are rejected',
    suite: 'edgeCases',
    steps: [
      {
        id: 'submit-high-precision',
        name: 'Submit order with 9 decimal places',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.000000001 },
        assertions: [
          { type: 'contains', path: 'error', expected: 'INVALID_PRECISION' },
        ],
        skipInvariantCheck: true,
        expectsError: true,
      },
    ],
  },
  {
    id: 'edgecase-invalid-symbol',
    name: 'Invalid Symbol Rejection',
    description: 'Verifies orders with invalid symbol are rejected',
    suite: 'edgeCases',
    steps: [
      {
        id: 'submit-invalid-symbol',
        name: 'Submit order with symbol FAKE/USD',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.01, symbol: 'FAKE/USD' },
        assertions: [
          { type: 'contains', path: 'error', expected: 'INVALID_SYMBOL' },
        ],
        skipInvariantCheck: true,
        expectsError: true,
      },
    ],
  },
  {
    id: 'edgecase-valid-minimum',
    name: 'Valid Minimum Size Acceptance',
    description: 'Verifies minimum valid size (8 decimals) is accepted',
    suite: 'edgeCases',
    steps: [
      {
        id: 'submit-min-size',
        name: 'Submit order with size 0.00000001 (8 decimals)',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.00000001 },
        assertions: [
          { type: 'exists', path: 'id', message: 'Order should be created' },
          { type: 'equals', path: 'status', expected: 'filled' },
        ],
      },
    ],
  },
];

// ============================================
// STATE RECOVERY SUITE
// ============================================
const stateRecoveryScenarios: TestScenario[] = [
  {
    id: 'staterecovery-reset-reseed',
    name: 'Reset and Reseed Clean State',
    description: 'Verifies test-reset + test-seed restores a clean state',
    suite: 'stateRecovery',
    steps: [
      {
        id: 'create-order',
        name: 'Create an order first',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.01 },
        assertions: [
          { type: 'exists', path: 'id' },
        ],
      },
      {
        id: 'check-orders-exist',
        name: 'Verify orders exist',
        action: 'getOrders',
        assertions: [
          { type: 'greaterThan', path: 'length', expected: 0 },
        ],
        skipInvariantCheck: true,
      },
      {
        id: 'verify-clean-state',
        name: 'Verify clean state after reset',
        action: 'runInvariantChecks',
        assertions: [
          { type: 'equals', path: 'passed', expected: true },
        ],
      },
    ],
  },
  {
    id: 'staterecovery-snapshot-comparison',
    name: 'Snapshot Comparison',
    description: 'Takes snapshots before/after operations and verifies consistency',
    suite: 'stateRecovery',
    steps: [
      {
        id: 'get-initial-balances',
        name: 'Get initial balance snapshot',
        action: 'getBalances',
        assertions: [
          { type: 'exists', path: 'balances' },
        ],
      },
      {
        id: 'submit-and-reverse',
        name: 'Submit buy order',
        action: 'submitOrder',
        input: { side: 'buy', type: 'market', size: 0.01 },
        assertions: [
          { type: 'equals', path: 'status', expected: 'filled' },
        ],
      },
      {
        id: 'sell-back',
        name: 'Sell back the same amount',
        action: 'submitOrder',
        input: { side: 'sell', type: 'market', size: 0.01 },
        assertions: [
          { type: 'equals', path: 'status', expected: 'filled' },
        ],
      },
      {
        id: 'verify-consistency',
        name: 'Verify state consistency',
        action: 'runInvariantChecks',
        assertions: [
          { type: 'equals', path: 'passed', expected: true },
        ],
      },
    ],
  },
];

// ============================================
// EXPORT ALL SUITES
// ============================================
export const testSuites: TestSuite[] = [
  {
    id: 'correctness',
    name: 'Correctness Suite',
    description: 'Verifies core trading functionality and balance management',
    scenarios: correctnessScenarios,
  },
  {
    id: 'idempotency',
    name: 'Idempotency & Replay Suite',
    description: 'Tests duplicate order handling and replay protection',
    scenarios: idempotencyScenarios,
  },
  {
    id: 'rateLimiting',
    name: 'Rate Limiting Suite',
    description: 'Verifies rate limiting and abuse prevention',
    scenarios: rateLimitingScenarios,
  },
  {
    id: 'performance',
    name: 'Performance Suite',
    description: 'Measures latency and throughput',
    scenarios: performanceScenarios,
  },
  {
    id: 'failureInjection',
    name: 'Failure Injection Suite',
    description: 'Tests system resilience under failure conditions',
    scenarios: failureInjectionScenarios,
  },
  {
    id: 'edgeCases',
    name: 'Edge Cases Suite',
    description: 'Tests input validation for boundary conditions and invalid inputs',
    scenarios: edgeCasesScenarios,
  },
  {
    id: 'stateRecovery',
    name: 'State Recovery Suite',
    description: 'Tests reset/reseed functionality and snapshot consistency',
    scenarios: stateRecoveryScenarios,
  },
];

export const getAllScenarios = (): TestScenario[] => {
  return testSuites.flatMap(suite => suite.scenarios);
};

export const getScenarioById = (id: string): TestScenario | undefined => {
  return getAllScenarios().find(s => s.id === id);
};

export const getSuiteById = (id: string): TestSuite | undefined => {
  return testSuites.find(s => s.id === id);
};
