import { v4 as uuidv4 } from 'uuid';
import {
  TestScenario,
  TestStep,
  TestAssertion,
  StepResult,
  ScenarioResult,
  AssertionResult,
  PerformanceMetrics,
  LatencyStats,
} from '@/types/testing';
import { testApiClient, TestApiContext } from './testApiClient';

// Helper to extract value from object using dot notation path
const getValueByPath = (obj: unknown, path: string): unknown => {
  const parts = path.split('.');
  let current: unknown = obj;
  
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  
  return current;
};

// Evaluate a single assertion
const evaluateAssertion = (result: unknown, assertion: TestAssertion): AssertionResult => {
  const actual = getValueByPath(result, assertion.path);
  
  let passed = false;
  let error: string | undefined;

  try {
    switch (assertion.type) {
      case 'equals':
        passed = actual === assertion.expected;
        if (!passed) error = `Expected ${JSON.stringify(assertion.expected)}, got ${JSON.stringify(actual)}`;
        break;
      case 'notEquals':
        passed = actual !== assertion.expected;
        if (!passed) error = `Expected not ${JSON.stringify(assertion.expected)}`;
        break;
      case 'greaterThan':
        passed = typeof actual === 'number' && actual > (assertion.expected as number);
        if (!passed) error = `Expected > ${assertion.expected}, got ${actual}`;
        break;
      case 'lessThan':
        passed = typeof actual === 'number' && actual < (assertion.expected as number);
        if (!passed) error = `Expected < ${assertion.expected}, got ${actual}`;
        break;
      case 'contains':
        passed = typeof actual === 'string' && actual.includes(assertion.expected as string);
        if (!passed) error = `Expected to contain "${assertion.expected}"`;
        break;
      case 'exists':
        passed = actual !== undefined && actual !== null;
        if (!passed) error = `Expected value to exist at path "${assertion.path}"`;
        break;
      case 'notExists':
        passed = actual === undefined || actual === null;
        if (!passed) error = `Expected value to not exist at path "${assertion.path}"`;
        break;
      case 'truthy':
        passed = Boolean(actual);
        if (!passed) error = `Expected truthy value, got ${actual}`;
        break;
      case 'falsy':
        passed = !actual;
        if (!passed) error = `Expected falsy value, got ${actual}`;
        break;
    }
  } catch (e) {
    passed = false;
    error = `Assertion error: ${e}`;
  }

  return {
    assertion,
    passed,
    actual,
    error: passed ? undefined : (error || assertion.message),
  };
};

// Execute a single step using real API calls
export const executeApiStep = async (
  step: TestStep,
  ctx: TestApiContext
): Promise<StepResult> => {
  const startTime = Date.now();
  let result: unknown;
  let error: string | undefined;

  try {
    switch (step.action) {
      case 'submitOrder': {
        const orderResult = await testApiClient.submitOrder(ctx, step.name, {
          side: (step.input?.side as 'buy' | 'sell') || 'buy',
          type: (step.input?.type as 'market' | 'limit') || 'market',
          size: (step.input?.size as number) || 0.01,
          price: step.input?.price as number | undefined,
          clientOrderId: step.input?.clientOrderId as string | undefined,
          idempotencyKey: step.input?.idempotencyKey as string | undefined,
        });
        
        // If this step expects an error, the error response IS the successful result
        if (orderResult.error) {
          result = { error: orderResult.error, status: orderResult.status };
        } else {
          result = orderResult.data;
        }
        break;
      }
      
      case 'getBalances':
      case 'getPositions': {
        const posResult = await testApiClient.getPositions(ctx, step.name);
        result = posResult.data || { error: posResult.error };
        break;
      }

      case 'getOrders': {
        const ordersResult = await testApiClient.getOrders(ctx, step.name);
        result = ordersResult.data || { error: ordersResult.error };
        break;
      }
      
      case 'getOrderBook': {
        // For now, return mock orderbook - real orderbook comes from WebSocket
        result = { 
          orderBook: { 
            bids: [{ price: 100000, size: 1 }], 
            asks: [{ price: 100100, size: 1 }] 
          } 
        };
        break;
      }
      
      case 'wait':
        await new Promise(resolve => setTimeout(resolve, (step.input?.ms as number) || 100));
        result = { waited: step.input?.ms || 100 };
        break;
      
      case 'setPrice':
        // Price is controlled externally via WebSocket mock
        result = { price: step.input?.price };
        break;
      
      case 'injectFailure':
        // Failure injection is handled backend-side via test mode
        result = { injected: step.input?.type };
        break;
      
      case 'clearFailures':
        result = { cleared: true };
        break;
      
      case 'runInvariantChecks': {
        const positionsResult = await testApiClient.getPositions(ctx, 'Invariant Check');
        const balances = (positionsResult.data as { balances?: Array<{ asset: string; available: number; total: number }> })?.balances || [];
        
        const violations: string[] = [];
        for (const balance of balances) {
          if (balance.available < -0.00001 || balance.total < -0.00001) {
            violations.push(`Negative balance: ${balance.asset} = ${balance.available}`);
          }
        }
        
        result = { passed: violations.length === 0, violations };
        break;
      }
      
      case 'rapidRequests': {
        const count = (step.input?.count as number) || 20;
        const results: unknown[] = [];
        let rateLimited = 0;
        
        for (let i = 0; i < count; i++) {
          const orderResult = await testApiClient.submitOrder(ctx, `Rapid ${i + 1}`, {
            side: 'buy',
            type: 'market',
            size: 0.0001,
          });
          
          if (orderResult.error?.includes('RATE') || orderResult.status === 429) {
            rateLimited++;
          }
          results.push(orderResult.data || { error: orderResult.error });
        }
        
        result = { results, rateLimited };
        break;
      }
      
      default:
        error = `Unknown action: ${step.action}`;
    }
  } catch (e) {
    error = `Step execution error: ${e}`;
  }

  const duration = Date.now() - startTime;

  // Evaluate assertions
  const assertionResults = step.assertions.map(assertion => 
    evaluateAssertion(result, assertion)
  );

  // Run invariant checks unless skipped
  let invariantChecksPassed = true;
  let invariantViolations: string[] = [];
  
  if (!step.skipInvariantCheck && step.action !== 'runInvariantChecks') {
    const positionsResult = await testApiClient.getPositions(ctx, 'Auto Invariant Check');
    const balances = (positionsResult.data as { balances?: Array<{ available: number; total: number; asset: string }> })?.balances || [];
    
    for (const balance of balances) {
      if (balance.available < -0.00001) {
        invariantViolations.push(`Negative balance: ${balance.asset}`);
      }
    }
    invariantChecksPassed = invariantViolations.length === 0;
  }

  const allAssertionsPassed = assertionResults.every(r => r.passed);
  const passed = !error && allAssertionsPassed && invariantChecksPassed;

  return {
    stepId: step.id,
    stepName: step.name,
    passed,
    duration,
    result,
    error,
    assertionResults,
    invariantChecksPassed,
    invariantViolations,
  };
};

// Execute a full scenario using real API
export const executeApiScenario = async (
  scenario: TestScenario,
  onStepComplete?: (step: StepResult) => void
): Promise<{ result: ScenarioResult; ctx: TestApiContext }> => {
  const ctx = testApiClient.createContext();
  const startTime = Date.now();
  const stepResults: StepResult[] = [];
  let failed = false;

  // Record test run start
  await testApiClient.startTestRun(ctx, scenario.suite, scenario.id);

  // Seed test data
  const seedResult = await testApiClient.seed(ctx);
  if (seedResult.error) {
    const failedResult: ScenarioResult = {
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      suite: scenario.suite,
      passed: false,
      duration: Date.now() - startTime,
      stepResults: [{
        stepId: 'seed',
        stepName: 'Seed Test Data',
        passed: false,
        duration: 0,
        error: `Seed failed: ${seedResult.error}`,
        assertionResults: [],
      }],
    };
    return { result: failedResult, ctx };
  }

  // Take before snapshot
  await testApiClient.takeSnapshot(ctx, 'Before Scenario', 'before');

  // Execute each step
  for (const step of scenario.steps) {
    if (failed) break;

    let stepResult: StepResult | undefined;
    const retries = step.retries || 0;

    for (let attempt = 0; attempt <= retries; attempt++) {
      stepResult = await executeApiStep(step, ctx);
      if (stepResult.passed) break;
      
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    if (stepResult) {
      stepResults.push(stepResult);
      onStepComplete?.(stepResult);
      
      if (!stepResult.passed) {
        failed = true;
      }
    }
  }

  // Take after snapshot
  await testApiClient.takeSnapshot(ctx, 'After Scenario', 'after');

  const duration = Date.now() - startTime;
  const passed = !failed;

  const result: ScenarioResult = {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    suite: scenario.suite,
    passed,
    duration,
    stepResults,
  };

  // Complete test run
  await testApiClient.completeTestRun(ctx, passed, duration, result);

  return { result, ctx };
};

// Calculate latency stats from samples
export const calculateLatencyStats = (samples: number[]): LatencyStats => {
  if (samples.length === 0) {
    return { p50: 0, p95: 0, p99: 0, min: 0, max: 0, mean: 0, samples: 0 };
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const p = (percentile: number) => sorted[Math.ceil((percentile / 100) * sorted.length) - 1] || 0;

  return {
    p50: p(50),
    p95: p(95),
    p99: p(99),
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean: samples.reduce((a, b) => a + b, 0) / samples.length,
    samples: samples.length,
  };
};

// Run API-based performance tests
export const runApiPerformanceTests = async (
  durationSeconds: number = 5
): Promise<PerformanceMetrics> => {
  const ctx = testApiClient.createContext();
  await testApiClient.seed(ctx);
  
  const readLatencies: number[] = [];
  const writeLatencies: number[] = [];
  let readErrors = 0;
  let writeErrors = 0;

  const endTime = Date.now() + durationSeconds * 1000;

  // Run concurrent reads and writes
  while (Date.now() < endTime) {
    // Read
    const readStart = Date.now();
    const readResult = await testApiClient.getPositions(ctx, 'Perf Read');
    if (readResult.error) {
      readErrors++;
    } else {
      readLatencies.push(Date.now() - readStart);
    }

    // Write
    const writeStart = Date.now();
    const writeResult = await testApiClient.submitOrder(ctx, 'Perf Write', {
      side: 'buy',
      type: 'market',
      size: 0.0001,
    });
    if (writeResult.error && !writeResult.error.includes('INSUFFICIENT')) {
      writeErrors++;
    } else {
      writeLatencies.push(Date.now() - writeStart);
    }

    await new Promise(r => setTimeout(r, 50));
  }

  return {
    orderbookReadLatency: calculateLatencyStats(readLatencies),
    orderSubmitLatency: calculateLatencyStats(writeLatencies),
    throughput: {
      reads: readLatencies.length / durationSeconds,
      writes: writeLatencies.length / durationSeconds,
    },
    errorRate: (readErrors + writeErrors) / Math.max(1, readLatencies.length + writeLatencies.length + readErrors + writeErrors),
  };
};
