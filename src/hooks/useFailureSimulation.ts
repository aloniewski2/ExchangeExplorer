import { useState, useCallback } from 'react';
import { FailureScenario } from '@/types/exchange';

const DEFAULT_SCENARIOS: FailureScenario[] = [
  {
    id: 'network_latency',
    name: 'High Network Latency',
    description: 'Simulates 500-2000ms network delays',
    active: false,
    probability: 0.3,
  },
  {
    id: 'order_rejection',
    name: 'Random Order Rejection',
    description: 'Exchange randomly rejects valid orders',
    active: false,
    probability: 0.2,
  },
  {
    id: 'partial_fill',
    name: 'Partial Fills',
    description: 'Orders are only partially filled',
    active: false,
    probability: 0.4,
  },
  {
    id: 'price_gap',
    name: 'Price Gap',
    description: 'Large price movements between order and execution',
    active: false,
    probability: 0.1,
  },
  {
    id: 'ws_disconnect',
    name: 'WebSocket Disconnect',
    description: 'Random WebSocket disconnections',
    active: false,
    probability: 0.05,
  },
];

export interface FailureResult {
  triggered: boolean;
  scenario?: FailureScenario;
  effect?: {
    type: 'latency' | 'rejection' | 'partial_fill' | 'price_gap' | 'disconnect';
    value: number | string;
  };
}

export const useFailureSimulation = () => {
  const [scenarios, setScenarios] = useState<FailureScenario[]>(DEFAULT_SCENARIOS);
  const [failureLog, setFailureLog] = useState<Array<{ timestamp: number; scenario: string; effect: string }>>([]);

  const toggleScenario = useCallback((id: string) => {
    setScenarios(prev => prev.map(s => 
      s.id === id ? { ...s, active: !s.active } : s
    ));
  }, []);

  const updateProbability = useCallback((id: string, probability: number) => {
    setScenarios(prev => prev.map(s => 
      s.id === id ? { ...s, probability: Math.max(0, Math.min(1, probability)) } : s
    ));
  }, []);

  const checkForFailure = useCallback((): FailureResult => {
    const activeScenarios = scenarios.filter(s => s.active);
    
    for (const scenario of activeScenarios) {
      if (Math.random() < scenario.probability) {
        let effect: FailureResult['effect'];
        
        switch (scenario.id) {
          case 'network_latency':
            effect = { type: 'latency', value: 500 + Math.random() * 1500 };
            break;
          case 'order_rejection':
            effect = { type: 'rejection', value: 'SIMULATED_REJECTION' };
            break;
          case 'partial_fill':
            effect = { type: 'partial_fill', value: 0.3 + Math.random() * 0.5 };
            break;
          case 'price_gap':
            effect = { type: 'price_gap', value: (Math.random() - 0.5) * 0.02 };
            break;
          case 'ws_disconnect':
            effect = { type: 'disconnect', value: 'FORCED_DISCONNECT' };
            break;
          default:
            effect = { type: 'rejection', value: 'UNKNOWN' };
        }

        setFailureLog(prev => [
          { 
            timestamp: Date.now(), 
            scenario: scenario.name, 
            effect: JSON.stringify(effect) 
          },
          ...prev.slice(0, 99),
        ]);

        return { triggered: true, scenario, effect };
      }
    }

    return { triggered: false };
  }, [scenarios]);

  const generatePostmortem = useCallback((): string => {
    const recentFailures = failureLog.slice(0, 20);
    const failureCounts = recentFailures.reduce((acc, f) => {
      acc[f.scenario] = (acc[f.scenario] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const postmortem = `
# Failure Simulation Postmortem
Generated: ${new Date().toISOString()}

## Summary
Total failures in log: ${failureLog.length}
Active scenarios: ${scenarios.filter(s => s.active).map(s => s.name).join(', ') || 'None'}

## Failure Distribution
${Object.entries(failureCounts).map(([name, count]) => `- ${name}: ${count} occurrences`).join('\n')}

## Recent Failures (Last 20)
${recentFailures.map(f => `- [${new Date(f.timestamp).toISOString()}] ${f.scenario}: ${f.effect}`).join('\n')}

## Recommendations
${Object.keys(failureCounts).length > 0 ? `
1. Implement retry logic with exponential backoff
2. Add circuit breakers for repeated failures
3. Improve error handling for ${Object.keys(failureCounts)[0]}
4. Consider implementing fallback mechanisms
5. Add monitoring and alerting for these failure modes
` : 'No failures recorded. Enable scenarios to test system resilience.'}

## Trade-offs Considered
- **Latency vs Reliability**: Higher retry counts improve reliability but increase latency
- **Throughput vs Safety**: Rate limiting reduces risk but caps throughput  
- **Simplicity vs Resilience**: Complex fallback logic adds maintenance burden
`;

    return postmortem.trim();
  }, [failureLog, scenarios]);

  return {
    scenarios,
    failureLog,
    toggleScenario,
    updateProbability,
    checkForFailure,
    generatePostmortem,
  };
};
