import { useState, useCallback, useMemo, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { 
  TestReport, 
  SuiteResult, 
  ScenarioResult,
  PerformanceMetrics,
  DebugSnapshot,
  TestSuite,
  TestScenario,
} from '@/types/testing';
import { Balance, Position, OrderBook, OrderRequest, Trade, AuditLogEntry } from '@/types/exchange';
import { 
  executeScenario, 
  executeSuite, 
  generateTestReport, 
  runPerformanceTests,
  ScenarioContext,
} from '@/services/scenarioRunner';
import { testSuites, getSuiteById, getScenarioById } from '@/services/testSuites';
import { useMockMarketData } from '@/hooks/useMockMarketData';
import { SimulationEvent } from '@/components/testing/LiveTestSimulation';

interface TestRunnerState {
  isRunning: boolean;
  currentSuite: string | null;
  currentScenario: string | null;
  currentStep: string | null;
  progress: number;
  report: TestReport | null;
}

export const useTestRunner = () => {
  const [state, setState] = useState<TestRunnerState>({
    isRunning: false,
    currentSuite: null,
    currentScenario: null,
    currentStep: null,
    progress: 0,
    report: null,
  });

  const mockData = useMockMarketData();

  // Test state - use refs alongside state for synchronous access during test execution
  const [testBalances, setTestBalances] = useState<Balance[]>([
    { asset: 'USD', available: 100000, locked: 0, total: 100000 },
    { asset: 'BTC', available: 0, locked: 0, total: 0 },
    { asset: 'ETH', available: 0, locked: 0, total: 0 },
  ]);
  const [testPositions, setTestPositions] = useState<Position[]>([]);
  const [testTrades, setTestTrades] = useState<Trade[]>([]);
  const [testAuditLog, setTestAuditLog] = useState<AuditLogEntry[]>([]);
  const [orderIdSet] = useState(() => new Set<string>());
  const [usedNonces] = useState(() => new Set<string>());
  const [activeFailures, setActiveFailures] = useState<Set<string>>(new Set());
  
  // Refs for synchronous access during test execution
  const balancesRef = useRef<Balance[]>(testBalances);
  const positionsRef = useRef<Position[]>(testPositions);
  const tradesRef = useRef<Trade[]>(testTrades);
  const activeFailuresRef = useRef<Set<string>>(activeFailures);
  
  // Simulation events for live display
  const [simulationEvents, setSimulationEvents] = useState<SimulationEvent[]>([]);

  // Add simulation event
  const addEvent = useCallback((event: Omit<SimulationEvent, 'id' | 'timestamp'>) => {
    const newEvent: SimulationEvent = {
      ...event,
      id: uuidv4(),
      timestamp: Date.now(),
    };
    setSimulationEvents(prev => [...prev, newEvent].slice(-100)); // Keep last 100 events
  }, []);

  // Reset test state
  const resetTestState = useCallback(() => {
    const initialBalances: Balance[] = [
      { asset: 'USD', available: 100000, locked: 0, total: 100000 },
      { asset: 'BTC', available: 0, locked: 0, total: 0 },
      { asset: 'ETH', available: 0, locked: 0, total: 0 },
    ];
    setTestBalances(initialBalances);
    balancesRef.current = initialBalances;
    setTestPositions([]);
    positionsRef.current = [];
    setTestTrades([]);
    tradesRef.current = [];
    setTestAuditLog([]);
    setSimulationEvents([]);
    orderIdSet.clear();
    usedNonces.clear();
    setActiveFailures(new Set());
    activeFailuresRef.current = new Set();
    mockData.reset();
    setState(prev => ({ ...prev, report: null, currentStep: null }));
  }, [mockData, orderIdSet, usedNonces]);

  // Submit order (test version) - uses refs for synchronous state access
  const submitOrder = useCallback((request: OrderRequest): Trade | { error: string } => {
    addEvent({
      type: 'order_submitted',
      message: `Submitting ${request.side.toUpperCase()} ${request.size} ${request.symbol}`,
      details: { side: request.side, size: request.size, type: request.type },
      status: 'pending',
    });

    // Check for duplicate order ID
    if (orderIdSet.has(request.clientOrderId)) {
      addEvent({ type: 'error', message: 'Duplicate order ID rejected', status: 'error' });
      return { error: 'DUPLICATE_ORDER: Order ID already exists' };
    }

    // Check for replay (reused nonce)
    if (usedNonces.has(request.nonce)) {
      addEvent({ type: 'error', message: 'Replay attack detected - nonce reused', status: 'error' });
      return { error: 'REPLAY_ATTACK: Nonce already used' };
    }

    // Check for simulated failures (use ref for synchronous access)
    if (activeFailuresRef.current.has('order_rejection') && Math.random() < 0.5) {
      addEvent({ type: 'error', message: 'Simulated order rejection (failure injection)', status: 'error' });
      return { error: 'SIMULATED_REJECTION: Order rejected by failure injection' };
    }

    // Rate limiting simulation (use ref for synchronous access)
    if (tradesRef.current.length > 100) {
      const recentTrades = tradesRef.current.filter(t => Date.now() - t.timestamp < 1000);
      if (recentTrades.length > 10) {
        addEvent({ type: 'error', message: 'Rate limit exceeded', status: 'error' });
        return { error: 'RATE_LIMITED: Too many requests' };
      }
    }

    // Validate order
    if (request.size <= 0) {
      addEvent({ type: 'error', message: 'Invalid order size', status: 'error' });
      return { error: 'INVALID_SIZE: Order size must be positive' };
    }

    const currentPrice = mockData.currentPrice;
    if (currentPrice <= 0) {
      addEvent({ type: 'error', message: 'No market data available', status: 'error' });
      return { error: 'NO_MARKET_DATA: Waiting for market data' };
    }

    // Balance check - use refs for synchronous access
    const currentBalances = balancesRef.current;
    const usdBalance = currentBalances.find(b => b.asset === 'USD');
    const btcBalance = currentBalances.find(b => b.asset === 'BTC');
    
    const orderPrice = request.type === 'market' ? currentPrice : request.price!;
    const orderValue = orderPrice * request.size;
    const fee = orderValue * 0.001;
    
    if (request.side === 'buy') {
      if (!usdBalance || usdBalance.available < orderValue + fee) {
        addEvent({ type: 'error', message: `Insufficient USD balance (need $${(orderValue + fee).toFixed(2)})`, status: 'error' });
        return { error: 'INSUFFICIENT_BALANCE: Not enough USD' };
      }
    } else {
      if (!btcBalance || btcBalance.available < request.size) {
        addEvent({ type: 'error', message: `Insufficient BTC balance (need ${request.size}, have ${btcBalance?.available || 0})`, status: 'error' });
        return { error: 'INSUFFICIENT_BALANCE: Not enough BTC' };
      }
    }

    // Price gap simulation
    let executionPrice = orderPrice;
    if (activeFailuresRef.current.has('price_gap')) {
      executionPrice = orderPrice * (1 + (Math.random() - 0.5) * 0.05);
      addEvent({ type: 'error', message: `Price gap: executed at $${executionPrice.toFixed(2)} vs $${orderPrice.toFixed(2)}`, status: 'pending' });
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
      clientOrderId: request.clientOrderId,
    };

    // Mark order and nonce as used
    orderIdSet.add(request.clientOrderId);
    usedNonces.add(request.nonce);

    addEvent({
      type: 'order_filled',
      message: `Order filled: ${request.side.toUpperCase()} ${request.size} @ $${executionPrice.toFixed(2)}`,
      details: { price: executionPrice, size: request.size, fee },
      status: 'success',
    });

    // Update balances - both ref (synchronous) and state (for UI)
    const prevUsdBalance = usdBalance?.available || 0;
    const prevBtcBalance = btcBalance?.available || 0;

    const newBalances = currentBalances.map(b => {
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
    });
    
    // Update ref immediately for next synchronous access
    balancesRef.current = newBalances;
    // Update state for UI
    setTestBalances(newBalances);

    if (request.side === 'buy') {
      addEvent({
        type: 'balance_updated',
        message: `USD: $${prevUsdBalance.toFixed(2)} → $${(prevUsdBalance - orderValue - fee).toFixed(2)}`,
        details: { asset: 'USD', change: -(orderValue + fee) },
        status: 'success',
      });
      addEvent({
        type: 'balance_updated',
        message: `BTC: ${prevBtcBalance.toFixed(6)} → ${(prevBtcBalance + request.size).toFixed(6)}`,
        details: { asset: 'BTC', change: request.size },
        status: 'success',
      });
    } else {
      addEvent({
        type: 'balance_updated',
        message: `BTC: ${prevBtcBalance.toFixed(6)} → ${(prevBtcBalance - request.size).toFixed(6)}`,
        details: { asset: 'BTC', change: -request.size },
        status: 'success',
      });
      addEvent({
        type: 'balance_updated',
        message: `USD: $${prevUsdBalance.toFixed(2)} → $${(prevUsdBalance + orderValue - fee).toFixed(2)}`,
        details: { asset: 'USD', change: orderValue - fee },
        status: 'success',
      });
    }

    // Update positions - both ref and state
    const currentPositions = positionsRef.current;
    let newPositions: Position[];
    
    const existing = currentPositions.find(p => p.symbol === 'BTC');
    if (request.side === 'buy') {
      if (existing) {
        const newQty = existing.quantity + request.size;
        const newAvgPrice = ((existing.averagePrice * existing.quantity) + (executionPrice * request.size)) / newQty;
        addEvent({
          type: 'position_opened',
          message: `Position increased: BTC ${existing.quantity.toFixed(6)} → ${newQty.toFixed(6)}`,
          details: { symbol: 'BTC', quantity: newQty, avgPrice: newAvgPrice },
          status: 'success',
        });
        newPositions = currentPositions.map(p => p.symbol === 'BTC' ? {
          ...p,
          quantity: newQty,
          averagePrice: newAvgPrice,
          currentPrice,
          pnl: (currentPrice - newAvgPrice) * newQty,
          pnlPercent: ((currentPrice - newAvgPrice) / newAvgPrice) * 100,
          value: currentPrice * newQty,
        } : p);
      } else {
        addEvent({
          type: 'position_opened',
          message: `New position: BTC ${request.size.toFixed(6)} @ $${executionPrice.toFixed(2)}`,
          details: { symbol: 'BTC', quantity: request.size, avgPrice: executionPrice },
          status: 'success',
        });
        newPositions = [...currentPositions, {
          symbol: 'BTC',
          quantity: request.size,
          averagePrice: executionPrice,
          currentPrice,
          pnl: 0,
          pnlPercent: 0,
          value: currentPrice * request.size,
        }];
      }
    } else {
      if (existing) {
        const newQty = existing.quantity - request.size;
        if (newQty <= 0) {
          addEvent({
            type: 'position_closed',
            message: `Position closed: BTC ${existing.quantity.toFixed(6)} → 0`,
            details: { symbol: 'BTC', closed: true },
            status: 'success',
          });
          newPositions = currentPositions.filter(p => p.symbol !== 'BTC');
        } else {
          addEvent({
            type: 'position_closed',
            message: `Position reduced: BTC ${existing.quantity.toFixed(6)} → ${newQty.toFixed(6)}`,
            details: { symbol: 'BTC', quantity: newQty },
            status: 'success',
          });
          newPositions = currentPositions.map(p => p.symbol === 'BTC' ? {
            ...p,
            quantity: newQty,
            value: currentPrice * newQty,
            pnl: (currentPrice - p.averagePrice) * newQty,
          } : p);
        }
      } else {
        newPositions = currentPositions;
      }
    }
    
    // Update ref and state
    positionsRef.current = newPositions;
    setTestPositions(newPositions);

    // Update trades - both ref and state
    const newTrades = [trade, ...tradesRef.current].slice(0, 100);
    tradesRef.current = newTrades;
    setTestTrades(newTrades);

    return trade;
  }, [mockData.currentPrice, orderIdSet, usedNonces, addEvent]);

  // Run invariant checks - use refs for synchronous access
  const runInvariantChecks = useCallback((): { passed: boolean; violations: string[] } => {
    addEvent({
      type: 'invariant_check',
      message: 'Running invariant checks...',
      status: 'pending',
    });

    const violations: string[] = [];

    // Check non-negative balances (use refs)
    for (const balance of balancesRef.current) {
      if (balance.available < -0.00001 || balance.total < -0.00001) {
        violations.push(`Negative balance: ${balance.asset} = ${balance.available}`);
      }
      if (Math.abs(balance.available + balance.locked - balance.total) > 0.00001) {
        violations.push(`Balance inconsistency: ${balance.asset}`);
      }
    }

    // Check position quantities (use refs)
    for (const position of positionsRef.current) {
      if (position.quantity <= 0) {
        violations.push(`Invalid position quantity: ${position.symbol} = ${position.quantity}`);
      }
    }

    if (violations.length === 0) {
      addEvent({
        type: 'invariant_check',
        message: 'All invariant checks passed ✓',
        status: 'success',
      });
    } else {
      addEvent({
        type: 'invariant_check',
        message: `Invariant violations: ${violations.join(', ')}`,
        status: 'error',
      });
    }

    return { passed: violations.length === 0, violations };
  }, [addEvent]);

  // Get debug snapshot - use refs for current state
  const getDebugSnapshot = useCallback((): DebugSnapshot => ({
    timestamp: Date.now(),
    balances: balancesRef.current,
    positions: positionsRef.current,
    orderBook: mockData.orderBook,
    recentAuditEvents: testAuditLog.slice(0, 50),
    currentPrice: mockData.currentPrice,
    systemHealth: { status: 'online' },
  }), [mockData.orderBook, mockData.currentPrice, testAuditLog]);

  // Create context for scenario execution
  const createContext = useCallback((): ScenarioContext => ({
    balances: balancesRef.current,
    positions: positionsRef.current,
    orderBook: mockData.orderBook,
    currentPrice: mockData.currentPrice,
    auditLog: testAuditLog,
    trades: tradesRef.current,
    orderIdSet,
    submitOrder,
    setPrice: mockData.setPrice,
    advanceTicks: mockData.advanceTicks,
    injectFailure: (type: string, enabled: boolean) => {
      addEvent({
        type: 'error',
        message: `Failure injection ${enabled ? 'enabled' : 'disabled'}: ${type}`,
        status: enabled ? 'error' : 'success',
      });
      const next = new Set(activeFailuresRef.current);
      if (enabled) next.add(type);
      else next.delete(type);
      activeFailuresRef.current = next;
      setActiveFailures(next);
    },
    clearFailures: () => {
      addEvent({
        type: 'step_complete',
        message: 'All failure injections cleared',
        status: 'success',
      });
      activeFailuresRef.current = new Set();
      setActiveFailures(new Set());
    },
    getDebugSnapshot,
    runInvariantChecks,
    // Add visual delay for watching state changes (1500ms between steps for slower observation)
    visualDelayMs: 1500,
    onStepStart: (stepName: string) => {
      addEvent({
        type: 'step_start',
        message: `Executing: ${stepName}`,
        status: 'pending',
      });
      setState(prev => ({ ...prev, currentStep: stepName }));
    },
    onStepComplete: (stepName: string, passed: boolean) => {
      addEvent({
        type: 'step_complete',
        message: `${passed ? '✓' : '✗'} ${stepName}`,
        status: passed ? 'success' : 'error',
      });
    },
  }), [mockData, testAuditLog, orderIdSet, submitOrder, getDebugSnapshot, runInvariantChecks, addEvent]);

  // Run a single scenario
  const runScenario = useCallback(async (scenarioId: string): Promise<ScenarioResult | null> => {
    const scenario = getScenarioById(scenarioId);
    if (!scenario) return null;

    resetTestState();
    addEvent({
      type: 'step_start',
      message: `Starting scenario: ${scenario.name}`,
      status: 'pending',
    });
    
    setState(prev => ({
      ...prev,
      isRunning: true,
      currentScenario: scenarioId,
      progress: 0,
    }));

    const context = createContext();
    const result = await executeScenario(scenario, context);

    addEvent({
      type: 'step_complete',
      message: `Scenario ${result.passed ? 'passed' : 'failed'}: ${scenario.name}`,
      status: result.passed ? 'success' : 'error',
    });

    setState(prev => ({
      ...prev,
      isRunning: false,
      currentScenario: null,
      progress: 100,
    }));

    return result;
  }, [resetTestState, createContext, addEvent]);

  // Run a single suite
  const runSuite = useCallback(async (suiteId: string): Promise<SuiteResult | null> => {
    const suite = getSuiteById(suiteId);
    if (!suite) return null;

    resetTestState();
    addEvent({
      type: 'step_start',
      message: `Starting suite: ${suite.name}`,
      status: 'pending',
    });

    setState(prev => ({
      ...prev,
      isRunning: true,
      currentSuite: suiteId,
      currentScenario: null,
      currentStep: null,
      progress: 0,
      report: null,
    }));

    const totalScenarios = suite.scenarios.length;
    const scenarioResults: ScenarioResult[] = [];

    for (let i = 0; i < suite.scenarios.length; i++) {
      const scenario = suite.scenarios[i];
      
      addEvent({
        type: 'step_start',
        message: `Running: ${scenario.name}`,
        status: 'pending',
      });

      setState(prev => ({
        ...prev,
        currentScenario: scenario.id,
        currentStep: scenario.name,
        progress: (i / totalScenarios) * 100,
      }));

      const context = createContext();
      const result = await executeScenario(scenario, context);
      scenarioResults.push(result);

      addEvent({
        type: 'step_complete',
        message: `${result.passed ? '✓' : '✗'} ${scenario.name}`,
        status: result.passed ? 'success' : 'error',
        details: { duration: result.duration },
      });

      // Delay between scenarios for visual feedback
      await new Promise(resolve => setTimeout(resolve, 800));
    }

    const suitePassed = scenarioResults.every(r => r.passed);
    const suiteDuration = scenarioResults.reduce((acc, r) => acc + r.duration, 0);

    const suiteResult: SuiteResult = {
      suiteId: suite.id,
      suiteName: suite.name,
      passed: suitePassed,
      duration: suiteDuration,
      scenarioResults,
      passedCount: scenarioResults.filter(r => r.passed).length,
      failedCount: scenarioResults.filter(r => !r.passed).length,
    };

    addEvent({
      type: 'step_complete',
      message: `Suite ${suitePassed ? 'passed' : 'failed'}: ${suite.name} (${suiteResult.passedCount}/${totalScenarios})`,
      status: suitePassed ? 'success' : 'error',
    });

    // Create a partial report for this suite
    const report = generateTestReport([suiteResult], undefined);

    setState(prev => ({
      ...prev,
      isRunning: false,
      currentSuite: null,
      currentScenario: null,
      currentStep: null,
      progress: 100,
      report,
    }));

    return suiteResult;
  }, [resetTestState, createContext, addEvent]);

  // Run all suites
  const runAllSuites = useCallback(async (): Promise<TestReport> => {
    setSimulationEvents([]); // Clear events at start
    
    addEvent({
      type: 'step_start',
      message: 'Starting full test run...',
      status: 'pending',
    });

    setState(prev => ({
      ...prev,
      isRunning: true,
      progress: 0,
      currentStep: 'Initializing...',
    }));

    const suiteResults: SuiteResult[] = [];
    const totalSuites = testSuites.length;
    const totalScenarios = testSuites.reduce((acc, s) => acc + s.scenarios.length, 0);
    let completedScenarios = 0;

    for (let i = 0; i < testSuites.length; i++) {
      const suite = testSuites[i];
      resetTestState();
      
      addEvent({
        type: 'step_start',
        message: `Suite ${i + 1}/${totalSuites}: ${suite.name}`,
        status: 'pending',
      });

      setState(prev => ({
        ...prev,
        currentSuite: suite.id,
        currentScenario: null,
        currentStep: suite.name,
      }));

      // Execute each scenario individually for better progress tracking
      const scenarioResults: ScenarioResult[] = [];
      for (const scenario of suite.scenarios) {
        addEvent({
          type: 'step_start',
          message: `→ ${scenario.name}`,
          status: 'pending',
        });

        setState(prev => ({
          ...prev,
          currentScenario: scenario.id,
          currentStep: scenario.name,
          progress: (completedScenarios / totalScenarios) * 90, // Reserve 10% for performance tests
        }));

        const context = createContext();
        const result = await executeScenario(scenario, context);
        scenarioResults.push(result);
        completedScenarios++;

        addEvent({
          type: result.passed ? 'assertion_pass' : 'assertion_fail',
          message: `${result.passed ? '✓' : '✗'} ${scenario.name}`,
          status: result.passed ? 'success' : 'error',
          details: { duration: result.duration },
        });

        // Small delay for visual feedback
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      const suitePassed = scenarioResults.every(r => r.passed);
      const suiteDuration = scenarioResults.reduce((acc, r) => acc + r.duration, 0);
      
      suiteResults.push({
        suiteId: suite.id,
        suiteName: suite.name,
        passed: suitePassed,
        duration: suiteDuration,
        scenarioResults,
        passedCount: scenarioResults.filter(r => r.passed).length,
        failedCount: scenarioResults.filter(r => !r.passed).length,
      });

      addEvent({
        type: 'step_complete',
        message: `Suite complete: ${suite.name} (${scenarioResults.filter(r => r.passed).length}/${scenarioResults.length})`,
        status: suitePassed ? 'success' : 'error',
      });
    }

    // Run performance tests
    addEvent({
      type: 'step_start',
      message: 'Running performance tests...',
      status: 'pending',
    });

    setState(prev => ({
      ...prev,
      currentSuite: 'performance',
      currentScenario: 'Performance Tests',
      currentStep: 'Performance Tests',
      progress: 92,
    }));
    
    resetTestState();
    const perfMetrics = await runPerformanceTests(createContext(), 3);

    addEvent({
      type: 'step_complete',
      message: `Performance: P95 read=${perfMetrics.orderbookReadLatency.p95}ms, write=${perfMetrics.orderSubmitLatency.p95}ms`,
      status: 'success',
    });

    const report = generateTestReport(suiteResults, perfMetrics);

    addEvent({
      type: 'step_complete',
      message: `Test run complete: ${report.totalPassed} passed, ${report.totalFailed} failed`,
      status: report.totalFailed === 0 ? 'success' : 'error',
    });

    setState(prev => ({
      ...prev,
      isRunning: false,
      currentSuite: null,
      currentScenario: null,
      currentStep: null,
      progress: 100,
      report,
    }));

    return report;
  }, [resetTestState, createContext, addEvent]);

  return {
    state,
    testSuites,
    runScenario,
    runSuite,
    runAllSuites,
    resetTestState,
    // Expose live state for mini exchange
    liveState: {
      balances: testBalances,
      positions: testPositions,
      trades: testTrades,
      orderBook: mockData.orderBook,
      currentPrice: mockData.currentPrice,
      previousPrice: mockData.previousPrice,
    },
    // Expose simulation events
    simulationEvents,
  };
};
