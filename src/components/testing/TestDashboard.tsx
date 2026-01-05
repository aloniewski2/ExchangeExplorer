import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTestRunner } from '@/hooks/useTestRunner';
import { useApiTestRunner } from '@/hooks/useApiTestRunner';
import { useTestMode } from '@/hooks/useTestMode';
import { useGeminiWebSocket } from '@/hooks/useGeminiWebSocket';
import { TestReport, SuiteResult, ScenarioResult, TestSuite, StepResult } from '@/types/testing';
import { exportReportAsMarkdown } from '@/services/scenarioRunner';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { LiveTestSimulation } from './LiveTestSimulation';
import { VisualExchangeSimulation } from './VisualExchangeSimulation';
import { ProofArtifacts } from './ProofArtifacts';
import { 
  Play, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Download, 
  Settings,
  FlaskConical,
  BarChart3,
  Shield,
  Zap,
  AlertTriangle,
  FileText,
  RefreshCw,
  ArrowLeft,
  Loader2,
  Circle,
  Monitor,
  Radio,
  Wifi,
  WifiOff,
  Layers,
  Triangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const SuiteIcon = ({ id }: { id: string }) => {
  switch (id) {
    case 'correctness': return <CheckCircle className="w-4 h-4" />;
    case 'idempotency': return <Shield className="w-4 h-4" />;
    case 'rateLimiting': return <Zap className="w-4 h-4" />;
    case 'performance': return <BarChart3 className="w-4 h-4" />;
    case 'failureInjection': return <AlertTriangle className="w-4 h-4" />;
    case 'edgeCases': return <Triangle className="w-4 h-4" />;
    case 'stateRecovery': return <Layers className="w-4 h-4" />;
    default: return <FlaskConical className="w-4 h-4" />;
  }
};

// Live test execution indicator
const TestStatusIndicator = ({ 
  status, 
  isRunning 
}: { 
  status: 'pending' | 'running' | 'passed' | 'failed';
  isRunning?: boolean;
}) => {
  if (status === 'running' || isRunning) {
    return (
      <div className="relative">
        <Loader2 className="w-4 h-4 text-primary animate-spin" />
        <div className="absolute inset-0 animate-ping">
          <Circle className="w-4 h-4 text-primary/30" />
        </div>
      </div>
    );
  }
  
  if (status === 'passed') {
    return (
      <div className="relative animate-in zoom-in-50 duration-300">
        <CheckCircle className="w-4 h-4 text-buy" />
        <div className="absolute inset-0 animate-ping opacity-75">
          <CheckCircle className="w-4 h-4 text-buy/30" />
        </div>
      </div>
    );
  }
  
  if (status === 'failed') {
    return (
      <div className="relative animate-in zoom-in-50 duration-300">
        <XCircle className="w-4 h-4 text-sell" />
        <div className="absolute inset-0 animate-ping opacity-75">
          <XCircle className="w-4 h-4 text-sell/30" />
        </div>
      </div>
    );
  }
  
  return <Circle className="w-4 h-4 text-muted-foreground/50" />;
};

// Live running step display
const LiveStepDisplay = ({ 
  stepName, 
  status,
  duration 
}: { 
  stepName: string;
  status: 'running' | 'passed' | 'failed';
  duration?: number;
}) => {
  return (
    <div className={cn(
      "flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-300",
      status === 'running' && "bg-primary/10 border border-primary/30",
      status === 'passed' && "bg-buy/10 border border-buy/30",
      status === 'failed' && "bg-sell/10 border border-sell/30",
    )}>
      <TestStatusIndicator status={status} />
      <span className={cn(
        "text-sm font-medium flex-1",
        status === 'running' && "text-primary",
        status === 'passed' && "text-buy",
        status === 'failed' && "text-sell",
      )}>
        {stepName}
      </span>
      {duration !== undefined && (
        <span className="text-xs font-mono text-muted-foreground">
          {duration}ms
        </span>
      )}
    </div>
  );
};

export const TestDashboard = () => {
  const mockRunner = useTestRunner();
  const apiRunner = useApiTestRunner();
  const { config, setEnabled, setUseMockData } = useTestMode();
  const geminiData = useGeminiWebSocket();
  const [selectedSuite, setSelectedSuite] = useState<string | null>(null);
  const [expandedScenarios, setExpandedScenarios] = useState<Set<string>>(new Set());
  const [liveSteps, setLiveSteps] = useState<Array<{ name: string; status: 'running' | 'passed' | 'failed'; duration?: number }>>([]);
  const [useLiveData, setUseLiveData] = useState(false);
  const [useApiMode, setUseApiMode] = useState(false); // Use mock mode for visual simulation by default
  const simulationPanelRef = useRef<HTMLDivElement>(null);

  // Select runner based on mode
  const runner = useApiMode ? apiRunner : mockRunner;
  const state = runner.state;
  const testSuites = runner.testSuites;
  const runAllSuites = runner.runAllSuites;
  const runSuite = runner.runSuite;
  const resetTestState = mockRunner.resetTestState;
  
  // Always use mockRunner for visual simulation data (it has proper live state updates)
  const simulationEvents = mockRunner.simulationEvents;
  const liveState = mockRunner.liveState;
  
  // When in mock mode or running, use the live simulated state
  // When using live data toggle, switch to gemini websocket data
  const displayData = useLiveData ? {
    balances: geminiData.balances,
    positions: geminiData.positions,
    trades: geminiData.recentTrades.map(t => ({ ...t, clientOrderId: t.id })),
    orderBook: geminiData.orderBook,
    currentPrice: geminiData.currentPrice,
    previousPrice: geminiData.previousPrice,
  } : {
    balances: liveState.balances,
    positions: liveState.positions,
    trades: liveState.trades,
    orderBook: liveState.orderBook,
    currentPrice: liveState.currentPrice,
    previousPrice: liveState.previousPrice,
  };

  // Update live steps when test results change
  useEffect(() => {
    if (state.report?.suiteResults) {
      const allSteps: Array<{ name: string; status: 'running' | 'passed' | 'failed'; duration?: number }> = [];
      state.report.suiteResults.forEach(suite => {
        suite.scenarioResults.forEach(scenario => {
          scenario.stepResults.forEach(step => {
            allSteps.push({
              name: step.stepName,
              status: step.passed ? 'passed' : 'failed',
              duration: step.duration,
            });
          });
        });
      });
      setLiveSteps(allSteps.slice(-5)); // Keep last 5 steps
    }
  }, [state.report]);

  // Scroll to simulation panel when tests start running
  useEffect(() => {
    if (state.isRunning && simulationPanelRef.current) {
      simulationPanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [state.isRunning]);

  const toggleScenario = (id: string) => {
    setExpandedScenarios(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDownloadJSON = () => {
    if (!state.report) return;
    const blob = new Blob([JSON.stringify(state.report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `test-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMarkdown = () => {
    if (!state.report) return;
    const md = exportReportAsMarkdown(state.report);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `test-report-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getSuiteResult = (suiteId: string): SuiteResult | undefined => {
    return state.report?.suiteResults.find(r => r.suiteId === suiteId);
  };

  const getSuiteStatus = (suiteId: string): 'pending' | 'running' | 'passed' | 'failed' => {
    if (state.currentSuite === suiteId) return 'running';
    const result = getSuiteResult(suiteId);
    if (!result) return 'pending';
    return result.passed ? 'passed' : 'failed';
  };

  const getScenarioStatus = (scenarioId: string, suiteResult?: SuiteResult): 'pending' | 'running' | 'passed' | 'failed' => {
    if (state.currentScenario === scenarioId) return 'running';
    const result = suiteResult?.scenarioResults.find(r => r.scenarioId === scenarioId);
    if (!result) return 'pending';
    return result.passed ? 'passed' : 'failed';
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/">
              <Button variant="ghost" size="sm" className="gap-1.5">
                <ArrowLeft className="w-4 h-4" />
                Back to Exchange
              </Button>
            </Link>
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-lg flex items-center justify-center transition-all duration-300",
                state.isRunning ? "bg-primary/30 animate-pulse" : "bg-primary/20"
              )}>
                <FlaskConical className={cn(
                  "w-5 h-5 text-primary transition-transform",
                  state.isRunning && "animate-bounce"
                )} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">Test Dashboard</h1>
                <p className="text-xs text-muted-foreground">
                  {state.isRunning ? (
                    <span className="text-primary animate-pulse">Running tests...</span>
                  ) : (
                    'Automated End-to-End Testing'
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Live Data Toggle */}
            <div className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg transition-all",
              useLiveData ? "bg-buy/20 ring-1 ring-buy/30" : "bg-secondary"
            )}>
              {useLiveData ? (
                <Wifi className="w-4 h-4 text-buy animate-pulse" />
              ) : (
                <WifiOff className="w-4 h-4 text-muted-foreground" />
              )}
              <span className={cn(
                "text-sm",
                useLiveData ? "text-buy" : "text-foreground"
              )}>
                {useLiveData ? 'Live API' : 'Mock Data'}
              </span>
              <Switch 
                checked={useLiveData} 
                onCheckedChange={(checked) => {
                  setUseLiveData(checked);
                  setUseMockData(!checked);
                }}
              />
            </div>

            {/* Test Mode Toggle */}
            <div className="flex items-center gap-2 px-3 py-2 bg-secondary rounded-lg">
              <Settings className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-foreground">Test Mode</span>
              <Switch 
                checked={config.enabled} 
                onCheckedChange={setEnabled}
              />
            </div>

            {/* Actions */}
            <Button 
              variant="outline" 
              size="sm" 
              onClick={resetTestState}
              disabled={state.isRunning}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Reset
            </Button>
            <Button 
              onClick={runAllSuites}
              disabled={state.isRunning}
              className={cn(
                "gap-2 transition-all",
                state.isRunning && "opacity-75"
              )}
            >
              {state.isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Run All Tests
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Live Test Execution Panel */}
        {state.isRunning && (
          <div className="panel p-4 border-primary/30 bg-primary/5 animate-in slide-in-from-top duration-300">
            <div className="flex items-center gap-3 mb-4">
              <div className="relative">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-foreground">
                    {state.currentSuite && (
                      <>Running Suite: <span className="text-primary">{state.currentSuite}</span></>
                    )}
                    {state.currentScenario && !state.currentSuite && (
                      <>Running: <span className="text-primary">{state.currentScenario}</span></>
                    )}
                    {!state.currentSuite && !state.currentScenario && (
                      <span className="text-primary">Initializing tests...</span>
                    )}
                  </span>
                  <span className="text-sm text-muted-foreground font-mono">
                    {state.progress.toFixed(0)}%
                  </span>
                </div>
                <div className="relative">
                  <Progress value={state.progress} className="h-2" />
                  <div 
                    className="absolute top-0 h-2 bg-primary/30 animate-pulse rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(state.progress + 10, 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Live step indicators */}
            {liveSteps.length > 0 && (
              <div className="space-y-2 mt-4">
                <p className="text-xs text-muted-foreground mb-2">Recent Steps:</p>
                <div className="space-y-1.5">
                  {liveSteps.map((step, idx) => (
                    <LiveStepDisplay 
                      key={idx}
                      stepName={step.name}
                      status={step.status}
                      duration={step.duration}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Report Summary */}
        {state.report && !state.isRunning && (
          <div className={cn(
            "panel p-4 animate-in slide-in-from-top duration-500",
            state.report.totalFailed === 0 ? "border-buy/30 bg-buy/5" : "border-sell/30 bg-sell/5"
          )}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left duration-300">
                  <div className="relative">
                    <CheckCircle className="w-6 h-6 text-buy" />
                    {state.report.totalPassed > 0 && (
                      <div className="absolute -inset-1 bg-buy/20 rounded-full animate-ping" />
                    )}
                  </div>
                  <span className="text-3xl font-mono font-bold text-buy">
                    {state.report.totalPassed}
                  </span>
                  <span className="text-sm text-muted-foreground">passed</span>
                </div>
                <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left duration-500">
                  <div className="relative">
                    <XCircle className="w-6 h-6 text-sell" />
                    {state.report.totalFailed > 0 && (
                      <div className="absolute -inset-1 bg-sell/20 rounded-full animate-ping" />
                    )}
                  </div>
                  <span className="text-3xl font-mono font-bold text-sell">
                    {state.report.totalFailed}
                  </span>
                  <span className="text-sm text-muted-foreground">failed</span>
                </div>
                <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left duration-700">
                  <Clock className="w-5 h-5 text-muted-foreground" />
                  <span className="text-lg font-mono text-foreground">
                    {state.report.totalDuration}ms
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleDownloadJSON}>
                  <Download className="w-4 h-4 mr-2" />
                  JSON
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownloadMarkdown}>
                  <FileText className="w-4 h-4 mr-2" />
                  Markdown
                </Button>
              </div>
            </div>

            {/* Performance Metrics */}
            {state.report.performanceMetrics && (
              <div className="mt-4 pt-4 border-t border-border grid grid-cols-4 gap-4">
                <div className="animate-in fade-in slide-in-from-bottom duration-300" style={{ animationDelay: '100ms' }}>
                  <p className="text-xs text-muted-foreground">Read P95</p>
                  <p className="font-mono text-lg text-foreground">
                    {state.report.performanceMetrics.orderbookReadLatency.p95}ms
                  </p>
                </div>
                <div className="animate-in fade-in slide-in-from-bottom duration-300" style={{ animationDelay: '200ms' }}>
                  <p className="text-xs text-muted-foreground">Write P95</p>
                  <p className="font-mono text-lg text-foreground">
                    {state.report.performanceMetrics.orderSubmitLatency.p95}ms
                  </p>
                </div>
                <div className="animate-in fade-in slide-in-from-bottom duration-300" style={{ animationDelay: '300ms' }}>
                  <p className="text-xs text-muted-foreground">Throughput (R/W)</p>
                  <p className="font-mono text-lg text-foreground">
                    {state.report.performanceMetrics.throughput.reads.toFixed(0)}/{state.report.performanceMetrics.throughput.writes.toFixed(0)} /s
                  </p>
                </div>
                <div className="animate-in fade-in slide-in-from-bottom duration-300" style={{ animationDelay: '400ms' }}>
                  <p className="text-xs text-muted-foreground">Error Rate</p>
                  <p className={cn(
                    "font-mono text-lg",
                    state.report.performanceMetrics.errorRate < 0.01 ? "text-buy" : "text-sell"
                  )}>
                    {(state.report.performanceMetrics.errorRate * 100).toFixed(2)}%
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Full-width Visual Simulation Panel - Always visible when running */}
        {state.isRunning && (
          <div ref={simulationPanelRef}>
            <VisualExchangeSimulation
              isRunning={state.isRunning}
              currentStep={state.currentStep || undefined}
              currentScenario={state.currentScenario || undefined}
              events={simulationEvents}
              balances={displayData.balances}
              positions={displayData.positions}
              trades={displayData.trades}
              orderBook={displayData.orderBook}
              currentPrice={displayData.currentPrice}
              previousPrice={displayData.previousPrice}
            />
          </div>
        )}

        {/* Main Content */}
        <div className="grid gap-4 grid-cols-1">
          {/* Test Suites */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {testSuites.map((suite, suiteIdx) => {
            const result = getSuiteResult(suite.id);
            const suiteStatus = getSuiteStatus(suite.id);
            const isCurrentSuite = state.currentSuite === suite.id;
            
            return (
              <div 
                key={suite.id} 
                className={cn(
                  "panel transition-all duration-300",
                  isCurrentSuite && "ring-2 ring-primary/50 bg-primary/5",
                  result?.passed === true && "ring-1 ring-buy/30",
                  result?.passed === false && "ring-1 ring-sell/30",
                )}
                style={{ animationDelay: `${suiteIdx * 100}ms` }}
              >
                <div className={cn(
                  "panel-header transition-colors",
                  isCurrentSuite && "bg-primary/10"
                )}>
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "transition-transform",
                      isCurrentSuite && "animate-pulse"
                    )}>
                      <SuiteIcon id={suite.id} />
                    </div>
                    <h3 className="text-sm font-medium text-foreground">{suite.name}</h3>
                    <TestStatusIndicator status={suiteStatus} />
                    {result && (
                      <span className={cn(
                        "text-xs font-mono px-1.5 py-0.5 rounded",
                        result.passed ? "bg-buy/20 text-buy" : "bg-sell/20 text-sell"
                      )}>
                        {result.passedCount}/{result.passedCount + result.failedCount}
                      </span>
                    )}
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => runSuite(suite.id)}
                    disabled={state.isRunning}
                  >
                    {isCurrentSuite ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </Button>
                </div>

                <div className="p-3">
                  <p className="text-xs text-muted-foreground mb-3">{suite.description}</p>
                  
                  <div className="space-y-2">
                    {suite.scenarios.map((scenario, scenarioIdx) => {
                      const scenarioResult = result?.scenarioResults.find(r => r.scenarioId === scenario.id);
                      const scenarioStatus = getScenarioStatus(scenario.id, result);
                      const isExpanded = expandedScenarios.has(scenario.id);
                      const isCurrentScenario = state.currentScenario === scenario.id;
                      
                      return (
                        <div 
                          key={scenario.id} 
                          className={cn(
                            "border rounded transition-all duration-300",
                            isCurrentScenario && "border-primary bg-primary/5",
                            scenarioResult?.passed === true && !isCurrentScenario && "border-buy/30",
                            scenarioResult?.passed === false && !isCurrentScenario && "border-sell/30",
                            !scenarioResult && !isCurrentScenario && "border-border",
                          )}
                        >
                          <button
                            className={cn(
                              "w-full flex items-center justify-between p-2 hover:bg-secondary/50 transition-colors rounded-t",
                              isCurrentScenario && "bg-primary/10"
                            )}
                            onClick={() => toggleScenario(scenario.id)}
                          >
                            <div className="flex items-center gap-2">
                              <TestStatusIndicator status={scenarioStatus} isRunning={isCurrentScenario} />
                              <span className={cn(
                                "text-xs transition-colors",
                                isCurrentScenario && "text-primary font-medium",
                                scenarioResult?.passed && "text-foreground",
                                scenarioResult?.passed === false && "text-sell",
                                !scenarioResult && !isCurrentScenario && "text-foreground",
                              )}>
                                {scenario.name}
                              </span>
                            </div>
                            {scenarioResult && (
                              <span className="text-xs text-muted-foreground font-mono">
                                {scenarioResult.duration}ms
                              </span>
                            )}
                            {isCurrentScenario && (
                              <span className="text-xs text-primary animate-pulse">
                                running...
                              </span>
                            )}
                          </button>

                          {isExpanded && scenarioResult && (
                            <div className="p-2 pt-0 space-y-1 animate-in slide-in-from-top duration-200">
                              {scenarioResult.stepResults.map((step, stepIdx) => (
                                <div 
                                  key={step.stepId}
                                  className={cn(
                                    "text-xs p-2 rounded transition-all animate-in fade-in",
                                    step.passed ? "bg-buy/10" : "bg-sell/10"
                                  )}
                                  style={{ animationDelay: `${stepIdx * 50}ms` }}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className={cn(
                                      "flex items-center gap-1.5",
                                      step.passed ? "text-buy" : "text-sell"
                                    )}>
                                      {step.passed ? (
                                        <CheckCircle className="w-3 h-3" />
                                      ) : (
                                        <XCircle className="w-3 h-3" />
                                      )}
                                      {step.stepName}
                                    </span>
                                    <span className="text-muted-foreground font-mono">{step.duration}ms</span>
                                  </div>
                                  {step.error && (
                                    <p className="text-sell mt-1 pl-4">{step.error}</p>
                                  )}
                                  {step.invariantViolations && step.invariantViolations.length > 0 && (
                                    <p className="text-sell mt-1 pl-4">
                                      Invariant violations: {step.invariantViolations.join(', ')}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
          </div>

        </div>
      </div>
    </div>
  );
};
