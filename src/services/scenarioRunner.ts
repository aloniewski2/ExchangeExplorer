import { v4 as uuidv4 } from 'uuid';
import {
  TestScenario,
  TestStep,
  TestAssertion,
  StepResult,
  ScenarioResult,
  SuiteResult,
  TestReport,
  AssertionResult,
  DebugSnapshot,
  TestSuite,
  PerformanceMetrics,
  LatencyStats,
} from '@/types/testing';
import { Balance, Position, OrderBook, OrderRequest, Trade, AuditLogEntry } from '@/types/exchange';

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

// Context for running scenarios
export interface ScenarioContext {
  balances: Balance[];
  positions: Position[];
  orderBook: OrderBook;
  currentPrice: number;
  auditLog: AuditLogEntry[];
  trades: Trade[];
  orderIdSet: Set<string>;
  submitOrder: (request: OrderRequest) => Trade | { error: string };
  setPrice: (price: number) => void;
  advanceTicks: (count: number) => void;
  injectFailure: (type: string, enabled: boolean) => void;
  clearFailures: () => void;
  getDebugSnapshot: () => DebugSnapshot;
  runInvariantChecks: () => { passed: boolean; violations: string[] };
  // Visual simulation delay - adds pauses so users can watch changes
  visualDelayMs?: number;
  onStepStart?: (stepName: string) => void;
  onStepComplete?: (stepName: string, passed: boolean) => void;
}

// Execute a single step
export const executeStep = async (
  step: TestStep,
  context: ScenarioContext
): Promise<StepResult> => {
  const startTime = Date.now();
  let result: unknown;
  let error: string | undefined;

  try {
    switch (step.action) {
      case 'submitOrder': {
        const orderRequest: OrderRequest = {
          symbol: (step.input?.symbol as string) || 'BTC/USD',
          side: (step.input?.side as 'buy' | 'sell') || 'buy',
          type: (step.input?.type as 'market' | 'limit') || 'market',
          size: (step.input?.size as number) || 0.01,
          price: step.input?.price as number | undefined,
          clientOrderId: (step.input?.clientOrderId as string) || uuidv4(),
          timestamp: Date.now(),
          nonce: (step.input?.nonce as string) || `${Date.now()}-${Math.random().toString(36).substring(7)}`,
        };
        result = context.submitOrder(orderRequest);
        break;
      }
      case 'getBalances':
        result = { balances: context.balances };
        break;
      case 'getPositions':
        result = { positions: context.positions };
        break;
      case 'getOrderBook':
        result = { orderBook: context.orderBook };
        break;
      case 'wait':
        await new Promise(resolve => setTimeout(resolve, (step.input?.ms as number) || 100));
        result = { waited: step.input?.ms || 100 };
        break;
      case 'setPrice':
        context.setPrice(step.input?.price as number);
        result = { price: step.input?.price };
        break;
      case 'injectFailure':
        context.injectFailure(step.input?.type as string, step.input?.enabled as boolean);
        result = { injected: step.input?.type };
        break;
      case 'clearFailures':
        context.clearFailures();
        result = { cleared: true };
        break;
      case 'runInvariantChecks':
        result = context.runInvariantChecks();
        break;
      case 'rapidRequests': {
        const count = (step.input?.count as number) || 20;
        const results: unknown[] = [];
        for (let i = 0; i < count; i++) {
          const orderRequest: OrderRequest = {
            symbol: 'BTC/USD',
            side: 'buy',
            type: 'market',
            size: 0.0001,
            clientOrderId: uuidv4(),
            timestamp: Date.now(),
            nonce: `${Date.now()}-${Math.random().toString(36).substring(7)}`,
          };
          results.push(context.submitOrder(orderRequest));
        }
        result = { 
          results, 
          rateLimited: results.filter(r => r && typeof r === 'object' && 'error' in r && (r as { error: string }).error.includes('RATE')).length 
        };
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
  
  if (!step.skipInvariantCheck) {
    const invariantResult = context.runInvariantChecks();
    invariantChecksPassed = invariantResult.passed;
    invariantViolations = invariantResult.violations;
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

// Execute a full scenario
export const executeScenario = async (
  scenario: TestScenario,
  context: ScenarioContext
): Promise<ScenarioResult> => {
  const startTime = Date.now();
  const stepResults: StepResult[] = [];
  let failed = false;

  // Run setup if provided
  if (scenario.setup) {
    try {
      await scenario.setup();
    } catch (e) {
      return {
        scenarioId: scenario.id,
        scenarioName: scenario.name,
        suite: scenario.suite,
        passed: false,
        duration: Date.now() - startTime,
        stepResults: [{
          stepId: 'setup',
          stepName: 'Setup',
          passed: false,
          duration: 0,
          error: `Setup failed: ${e}`,
          assertionResults: [],
        }],
        debugSnapshot: context.getDebugSnapshot(),
      };
    }
  }

  // Execute each step
  for (const step of scenario.steps) {
    if (failed) break;

    // Notify step start for visual simulation
    if (context.onStepStart) {
      context.onStepStart(step.name);
    }

    let stepResult: StepResult | undefined;
    const retries = step.retries || 0;

    for (let attempt = 0; attempt <= retries; attempt++) {
      stepResult = await executeStep(step, context);
      if (stepResult.passed) break;
      
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    if (stepResult) {
      stepResults.push(stepResult);
      
      // Notify step complete for visual simulation
      if (context.onStepComplete) {
        context.onStepComplete(step.name, stepResult.passed);
      }
      
      // Add visual delay so users can see the changes
      if (context.visualDelayMs && context.visualDelayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, context.visualDelayMs));
      }
      
      if (!stepResult.passed) {
        failed = true;
      }
    }
  }

  // Run teardown if provided
  if (scenario.teardown) {
    try {
      await scenario.teardown();
    } catch (e) {
      console.error('Teardown failed:', e);
    }
  }

  const duration = Date.now() - startTime;
  const passed = !failed;

  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    suite: scenario.suite,
    passed,
    duration,
    stepResults,
    debugSnapshot: passed ? undefined : context.getDebugSnapshot(),
  };
};

// Execute a full test suite
export const executeSuite = async (
  suite: TestSuite,
  context: ScenarioContext
): Promise<SuiteResult> => {
  const startTime = Date.now();
  const scenarioResults: ScenarioResult[] = [];

  for (const scenario of suite.scenarios) {
    const result = await executeScenario(scenario, context);
    scenarioResults.push(result);
  }

  const duration = Date.now() - startTime;
  const passedCount = scenarioResults.filter(r => r.passed).length;
  const failedCount = scenarioResults.filter(r => !r.passed).length;

  return {
    suiteId: suite.id,
    suiteName: suite.name,
    passed: failedCount === 0,
    duration,
    scenarioResults,
    passedCount,
    failedCount,
  };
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

// Run performance tests
export const runPerformanceTests = async (
  context: ScenarioContext,
  durationSeconds: number = 5
): Promise<PerformanceMetrics> => {
  const readLatencies: number[] = [];
  const writeLatencies: number[] = [];
  let readErrors = 0;
  let writeErrors = 0;

  const endTime = Date.now() + durationSeconds * 1000;

  // Concurrent reads
  const readPromises: Promise<void>[] = [];
  for (let i = 0; i < 10; i++) {
    readPromises.push((async () => {
      while (Date.now() < endTime) {
        const start = Date.now();
        try {
          const _ = context.orderBook;
          readLatencies.push(Date.now() - start);
        } catch {
          readErrors++;
        }
        await new Promise(r => setTimeout(r, 10));
      }
    })());
  }

  // Concurrent writes
  const writePromises: Promise<void>[] = [];
  for (let i = 0; i < 3; i++) {
    writePromises.push((async () => {
      while (Date.now() < endTime) {
        const start = Date.now();
        try {
          context.submitOrder({
            symbol: 'BTC/USD',
            side: 'buy',
            type: 'market',
            size: 0.0001,
            clientOrderId: uuidv4(),
            timestamp: Date.now(),
            nonce: `${Date.now()}-${Math.random().toString(36).substring(7)}`,
          });
          writeLatencies.push(Date.now() - start);
        } catch {
          writeErrors++;
        }
        await new Promise(r => setTimeout(r, 50));
      }
    })());
  }

  await Promise.all([...readPromises, ...writePromises]);

  return {
    orderbookReadLatency: calculateLatencyStats(readLatencies),
    orderSubmitLatency: calculateLatencyStats(writeLatencies),
    throughput: {
      reads: readLatencies.length / durationSeconds,
      writes: writeLatencies.length / durationSeconds,
    },
    errorRate: (readErrors + writeErrors) / (readLatencies.length + writeLatencies.length + readErrors + writeErrors),
  };
};

// Generate full test report
export const generateTestReport = (
  suiteResults: SuiteResult[],
  performanceMetrics?: PerformanceMetrics
): TestReport => {
  const totalPassed = suiteResults.reduce((acc, s) => acc + s.passedCount, 0);
  const totalFailed = suiteResults.reduce((acc, s) => acc + s.failedCount, 0);
  const totalDuration = suiteResults.reduce((acc, s) => acc + s.duration, 0);

  return {
    id: uuidv4(),
    timestamp: Date.now(),
    testMode: true,
    suiteResults,
    totalPassed,
    totalFailed,
    totalDuration,
    performanceMetrics,
  };
};

// Export report as markdown
export const exportReportAsMarkdown = (report: TestReport): string => {
  const lines: string[] = [
    '# Test Report',
    `Generated: ${new Date(report.timestamp).toISOString()}`,
    '',
    '## Summary',
    `- **Total Passed**: ${report.totalPassed}`,
    `- **Total Failed**: ${report.totalFailed}`,
    `- **Duration**: ${report.totalDuration}ms`,
    '',
  ];

  for (const suite of report.suiteResults) {
    lines.push(`## ${suite.suiteName}`);
    lines.push(`Status: ${suite.passed ? '✅ PASSED' : '❌ FAILED'}`);
    lines.push(`Duration: ${suite.duration}ms`);
    lines.push('');

    for (const scenario of suite.scenarioResults) {
      lines.push(`### ${scenario.scenarioName}`);
      lines.push(`Status: ${scenario.passed ? '✅' : '❌'} | Duration: ${scenario.duration}ms`);
      lines.push('');

      if (!scenario.passed && scenario.debugSnapshot) {
        lines.push('#### Debug Snapshot');
        lines.push('```json');
        lines.push(JSON.stringify(scenario.debugSnapshot, null, 2).slice(0, 1000) + '...');
        lines.push('```');
      }

      for (const step of scenario.stepResults) {
        const icon = step.passed ? '✅' : '❌';
        lines.push(`- ${icon} ${step.stepName} (${step.duration}ms)`);
        if (!step.passed && step.error) {
          lines.push(`  - Error: ${step.error}`);
        }
      }
      lines.push('');
    }
  }

  if (report.performanceMetrics) {
    lines.push('## Performance Metrics');
    lines.push('');
    lines.push('| Metric | P50 | P95 | P99 | Mean |');
    lines.push('|--------|-----|-----|-----|------|');
    lines.push(`| Read Latency | ${report.performanceMetrics.orderbookReadLatency.p50}ms | ${report.performanceMetrics.orderbookReadLatency.p95}ms | ${report.performanceMetrics.orderbookReadLatency.p99}ms | ${report.performanceMetrics.orderbookReadLatency.mean.toFixed(1)}ms |`);
    lines.push(`| Write Latency | ${report.performanceMetrics.orderSubmitLatency.p50}ms | ${report.performanceMetrics.orderSubmitLatency.p95}ms | ${report.performanceMetrics.orderSubmitLatency.p99}ms | ${report.performanceMetrics.orderSubmitLatency.mean.toFixed(1)}ms |`);
    lines.push('');
    lines.push(`- Read Throughput: ${report.performanceMetrics.throughput.reads.toFixed(1)} req/s`);
    lines.push(`- Write Throughput: ${report.performanceMetrics.throughput.writes.toFixed(1)} req/s`);
    lines.push(`- Error Rate: ${(report.performanceMetrics.errorRate * 100).toFixed(2)}%`);
  }

  return lines.join('\n');
};
