import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useGeminiWebSocket } from '@/hooks/useGeminiWebSocket';
import { useMetrics } from '@/hooks/useMetrics';
import { useAuditLog } from '@/hooks/useAuditLog';
import { useHMACAuth } from '@/hooks/useHMACAuth';
import { useInvariantChecks } from '@/hooks/useInvariantChecks';
import { useFailureSimulation } from '@/hooks/useFailureSimulation';
import { MarketHeader } from './MarketHeader';
import { OrderBook } from './OrderBook';
import { TradeForm } from './TradeForm';
import { Positions } from './Positions';
import { TradeHistory } from './TradeHistory';
import { RecentTrades } from './RecentTrades';
import { SystemHealth } from './SystemHealth';
import { MetricsPanel } from './MetricsPanel';
import { AuditLogPanel } from './AuditLogPanel';
import { SecurityPanel } from './SecurityPanel';
import { InvariantChecksPanel } from './InvariantChecksPanel';
import { FailureSimulationPanel } from './FailureSimulationPanel';
import { RefreshCw, TrendingUp, Settings, Activity, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OrderRequest, Trade, InvariantCheckResult } from '@/types/exchange';
import { cn } from '@/lib/utils';

type ViewMode = 'trading' | 'engineering';

export const ExchangeDashboard = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('trading');
  const [invariantResults, setInvariantResults] = useState<InvariantCheckResult[]>([]);

  const {
    currentPrice,
    previousPrice,
    orderBook,
    marketData,
    trades,
    recentTrades,
    positions,
    balances,
    systemHealth,
    submitOrder: baseSubmitOrder,
    reconnect,
  } = useGeminiWebSocket();

  const { metrics, recordLatency } = useMetrics();
  const { logs, addEntry, verifyIntegrity, exportLogs } = useAuditLog();
  const { credentials, signRequest, verifyRequest, authStats, generateNonce } = useHMACAuth();
  const { runAllChecks } = useInvariantChecks();
  const { 
    scenarios, 
    failureLog, 
    toggleScenario, 
    updateProbability, 
    checkForFailure, 
    generatePostmortem 
  } = useFailureSimulation();

  // Record latency from system health
  useEffect(() => {
    if (systemHealth.latency > 0) {
      recordLatency(systemHealth.latency);
    }
  }, [systemHealth.latency, recordLatency]);

  // Run invariant checks periodically
  useEffect(() => {
    const bestBid = orderBook.bids[0]?.price || 0;
    const bestAsk = orderBook.asks[0]?.price || 0;
    const results = runAllChecks(balances, positions, bestBid, bestAsk);
    setInvariantResults(results);

    const violations = results.filter(r => !r.passed);
    violations.forEach(v => {
      addEntry('INVARIANT_VIOLATION', v.message, { check: v.name }, 'critical');
    });
  }, [balances, positions, orderBook, runAllChecks, addEntry]);

  // Log WebSocket connection changes
  useEffect(() => {
    if (systemHealth.wsConnected) {
      addEntry('WS_CONNECTED', 'WebSocket connected to Gemini', {}, 'info');
    } else if (systemHealth.status === 'offline') {
      addEntry('WS_DISCONNECTED', 'WebSocket disconnected', {}, 'warning');
    }
  }, [systemHealth.wsConnected, systemHealth.status, addEntry]);

  // Enhanced order submission with HMAC auth and failure simulation
  const submitOrder = (request: OrderRequest): Trade | { error: string } => {
    const startTime = Date.now();

    // Sign the request
    const signedRequest = signRequest({
      ...request,
      timestamp: Date.now(),
      nonce: generateNonce(),
    });

    // Verify the signature
    const authResult = verifyRequest(signedRequest);
    if (!authResult.valid) {
      addEntry('AUTH_FAILURE', authResult.error || 'Authentication failed', { request: signedRequest.clientOrderId }, 'error');
      return { error: authResult.error || 'AUTH_FAILURE' };
    }

    // Check for simulated failures
    const failure = checkForFailure();
    if (failure.triggered && failure.effect) {
      addEntry('FAILURE_SIMULATION', `Simulated failure: ${failure.scenario?.name}`, { effect: failure.effect }, 'warning');
      
      if (failure.effect.type === 'rejection') {
        addEntry('ORDER_REJECTED', 'Order rejected by simulated failure', { orderId: signedRequest.clientOrderId }, 'warning');
        return { error: 'SIMULATED_REJECTION: Exchange rejected the order' };
      }
    }

    // Submit the order
    addEntry('ORDER_SUBMITTED', `Order submitted: ${request.side} ${request.size} BTC`, { 
      orderId: request.clientOrderId,
      side: request.side,
      size: request.size,
      type: request.type,
    }, 'info');

    const result = baseSubmitOrder(signedRequest);

    const latency = Date.now() - startTime;
    recordLatency(latency);

    if ('error' in result) {
      addEntry('ORDER_REJECTED', result.error, { orderId: request.clientOrderId }, 'warning');
    } else {
      addEntry('ORDER_FILLED', `Order filled: ${result.side} ${result.filledSize} BTC @ $${result.price}`, {
        orderId: result.id,
        price: result.price,
        fee: result.fee,
      }, 'info');

      addEntry('BALANCE_UPDATED', 'Balances updated after trade', {
        trade: result.id,
      }, 'info');
    }

    return result;
  };

  const violationCount = invariantResults.filter(r => !r.passed).length;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded bg-primary/20 flex items-center justify-center">
                <span className="text-primary font-bold">◈</span>
              </div>
              <div>
                <h1 className="text-sm font-semibold text-foreground leading-tight">Exchange Simulator</h1>
                <p className="text-xs text-muted-foreground">Live Gemini Data</p>
              </div>
            </div>

            {/* View Toggle */}
            <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
              <TabsList className="h-8 bg-secondary">
                <TabsTrigger value="trading" className="h-6 text-xs gap-1.5 px-3">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Trading
                </TabsTrigger>
                <TabsTrigger value="engineering" className="h-6 text-xs gap-1.5 px-3">
                  <Settings className="w-3.5 h-3.5" />
                  Engineering
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="flex items-center gap-3">
            {/* Test Dashboard Link */}
            <Link to="/test">
              <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
                <FlaskConical className="w-3.5 h-3.5" />
                Tests
              </Button>
            </Link>
            
            {violationCount > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-sell/10 border border-sell/20 rounded text-xs text-sell">
                <Activity className="w-3.5 h-3.5" />
                {violationCount} Invariant Violation{violationCount > 1 ? 's' : ''}
              </div>
            )}
            {!systemHealth.wsConnected && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={reconnect}
                className="h-7 gap-1.5 text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reconnect
              </Button>
            )}
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-warning/10 border border-warning/20 rounded-full">
              <div className="w-1.5 h-1.5 rounded-full bg-warning animate-pulse" />
              <span className="text-xs font-medium text-warning">Sandbox</span>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-[1920px] mx-auto p-4 lg:p-6 space-y-4">
        {/* Market Header */}
        <MarketHeader data={marketData} previousPrice={previousPrice} />

        {/* System Health - Always Visible */}
        <SystemHealth health={{
          ...systemHealth,
          latencyMetrics: metrics,
          totalRequests: authStats.totalRequests,
          failedRequests: authStats.invalidSignatures + authStats.expiredRequests,
          invariantViolations: violationCount,
        }} />

        {/* Trading View */}
        {viewMode === 'trading' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-3 h-[600px]">
              <OrderBook orderBook={orderBook} />
            </div>
            <div className="lg:col-span-2 h-[600px]">
              <RecentTrades trades={recentTrades} />
            </div>
            <div className="lg:col-span-3 h-[600px]">
              <TradeForm 
                currentPrice={currentPrice} 
                balances={balances} 
                onSubmit={submitOrder}
              />
            </div>
            <div className="lg:col-span-2 h-[600px]">
              <TradeHistory trades={trades} />
            </div>
            <div className="lg:col-span-2 h-[600px]">
              <Positions positions={positions} balances={balances} />
            </div>
          </div>
        )}

        {/* Engineering View */}
        {viewMode === 'engineering' && (
          <div className="space-y-4">
            {/* Metrics Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <MetricsPanel 
                metrics={metrics} 
                throughput={systemHealth.throughput}
                totalRequests={authStats.totalRequests}
              />
              <SecurityPanel 
                credentials={credentials}
                authStats={authStats}
              />
            </div>

            {/* Main Engineering Panels */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="h-[400px]">
                <AuditLogPanel 
                  logs={logs}
                  onExport={exportLogs}
                  integrityValid={verifyIntegrity()}
                />
              </div>
              <div className="h-[400px]">
                <FailureSimulationPanel
                  scenarios={scenarios}
                  failureLog={failureLog}
                  onToggle={toggleScenario}
                  onProbabilityChange={updateProbability}
                  onGeneratePostmortem={generatePostmortem}
                />
              </div>
              <div className="h-[400px]">
                <InvariantChecksPanel 
                  results={invariantResults}
                  violationCount={violationCount}
                />
              </div>
            </div>

            {/* Trading Context (compact) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="h-[300px]">
                <OrderBook orderBook={orderBook} />
              </div>
              <div className="h-[300px]">
                <TradeHistory trades={trades} />
              </div>
              <div className="h-[300px]">
                <Positions positions={positions} balances={balances} />
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="text-center py-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            Real-time market data from Gemini Exchange. Trading is simulated — no real funds are used.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Built with React + TypeScript • P95 Latency: {metrics.p95.toFixed(0)}ms • {authStats.validSignatures} verified requests
          </p>
        </footer>
      </div>
    </div>
  );
};
