import { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { 
  TestReport, 
  SuiteResult, 
  ScenarioResult,
  StepResult,
} from '@/types/testing';
import { testSuites, getSuiteById, getScenarioById } from '@/services/testSuites';
import { 
  executeApiScenario, 
  runApiPerformanceTests,
} from '@/services/apiScenarioRunner';
import { TestApiContext, testApiClient } from '@/services/testApiClient';
import { generateTestReport } from '@/services/scenarioRunner';

interface ApiTestRunnerState {
  isRunning: boolean;
  currentSuite: string | null;
  currentScenario: string | null;
  currentStep: string | null;
  progress: number;
  report: TestReport | null;
  // Proof artifacts
  currentTraceId: string | null;
  contexts: Map<string, TestApiContext>;
  snapshots: Map<string, { before?: unknown; after?: unknown }>;
  auditEvents: Map<string, unknown[]>;
}

export const useApiTestRunner = () => {
  const [state, setState] = useState<ApiTestRunnerState>({
    isRunning: false,
    currentSuite: null,
    currentScenario: null,
    currentStep: null,
    progress: 0,
    report: null,
    currentTraceId: null,
    contexts: new Map(),
    snapshots: new Map(),
    auditEvents: new Map(),
  });

  const [liveSteps, setLiveSteps] = useState<StepResult[]>([]);

  // Handle step completion
  const onStepComplete = useCallback((step: StepResult) => {
    setLiveSteps(prev => [...prev.slice(-9), step]);
    setState(prev => ({
      ...prev,
      currentStep: step.stepName,
    }));
  }, []);

  // Run a single scenario with real API
  const runScenario = useCallback(async (scenarioId: string): Promise<ScenarioResult | null> => {
    const scenario = getScenarioById(scenarioId);
    if (!scenario) return null;

    setLiveSteps([]);
    setState(prev => ({
      ...prev,
      isRunning: true,
      currentScenario: scenarioId,
      currentStep: null,
      progress: 0,
    }));

    const { result, ctx } = await executeApiScenario(scenario, onStepComplete);

    // Fetch proof artifacts
    const reportResult = await testApiClient.getReport(ctx);
    const reportData = reportResult.data as {
      snapshots?: Array<{ snapshot_type: string; balances: unknown; orders: unknown; positions: unknown }>;
      auditEvents?: unknown[];
    } | null;

    const snapshots = {
      before: reportData?.snapshots?.find((s) => s.snapshot_type === 'before'),
      after: reportData?.snapshots?.find((s) => s.snapshot_type === 'after'),
    };

    setState(prev => ({
      ...prev,
      isRunning: false,
      currentScenario: null,
      currentStep: null,
      progress: 100,
      currentTraceId: ctx.traceId,
      contexts: new Map(prev.contexts).set(scenarioId, ctx),
      snapshots: new Map(prev.snapshots).set(scenarioId, snapshots),
      auditEvents: new Map(prev.auditEvents).set(scenarioId, reportData?.auditEvents || []),
    }));

    return result;
  }, [onStepComplete]);

  // Run a single suite with real API
  const runSuite = useCallback(async (suiteId: string): Promise<SuiteResult | null> => {
    const suite = getSuiteById(suiteId);
    if (!suite) return null;

    setLiveSteps([]);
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
      
      setState(prev => ({
        ...prev,
        currentScenario: scenario.id,
        progress: (i / totalScenarios) * 100,
      }));

      const { result, ctx } = await executeApiScenario(scenario, onStepComplete);
      scenarioResults.push(result);

      // Store context for proof artifacts
      setState(prev => ({
        ...prev,
        contexts: new Map(prev.contexts).set(scenario.id, ctx),
      }));

      // Small delay for visual feedback
      await new Promise(resolve => setTimeout(resolve, 100));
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
  }, [onStepComplete]);

  // Run all suites with real API
  const runAllSuites = useCallback(async (): Promise<TestReport> => {
    setLiveSteps([]);
    setState(prev => ({
      ...prev,
      isRunning: true,
      progress: 0,
      contexts: new Map(),
      snapshots: new Map(),
      auditEvents: new Map(),
    }));

    const suiteResults: SuiteResult[] = [];
    const totalScenarios = testSuites.reduce((acc, s) => acc + s.scenarios.length, 0);
    let completedScenarios = 0;

    for (const suite of testSuites) {
      setState(prev => ({
        ...prev,
        currentSuite: suite.id,
        currentScenario: null,
      }));

      const scenarioResults: ScenarioResult[] = [];
      
      for (const scenario of suite.scenarios) {
        setState(prev => ({
          ...prev,
          currentScenario: scenario.id,
          progress: (completedScenarios / totalScenarios) * 90,
        }));

        const { result, ctx } = await executeApiScenario(scenario, onStepComplete);
        scenarioResults.push(result);
        completedScenarios++;

        // Store context
        setState(prev => ({
          ...prev,
          contexts: new Map(prev.contexts).set(scenario.id, ctx),
        }));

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
    }

    // Run performance tests
    setState(prev => ({
      ...prev,
      currentSuite: 'performance',
      currentScenario: 'API Performance Tests',
      progress: 92,
    }));
    
    const perfMetrics = await runApiPerformanceTests(3);

    const report = generateTestReport(suiteResults, perfMetrics);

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
  }, [onStepComplete]);

  // Get context for a scenario
  const getContext = useCallback((scenarioId: string): TestApiContext | undefined => {
    return state.contexts.get(scenarioId);
  }, [state.contexts]);

  // Get snapshots for a scenario
  const getSnapshots = useCallback((scenarioId: string) => {
    return state.snapshots.get(scenarioId);
  }, [state.snapshots]);

  // Get audit events for a scenario
  const getAuditEvents = useCallback((scenarioId: string) => {
    return state.auditEvents.get(scenarioId);
  }, [state.auditEvents]);

  return {
    state,
    liveSteps,
    testSuites,
    runScenario,
    runSuite,
    runAllSuites,
    getContext,
    getSnapshots,
    getAuditEvents,
  };
};
