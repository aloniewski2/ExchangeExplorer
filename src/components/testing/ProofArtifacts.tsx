import { useState } from 'react';
import { TestApiContext } from '@/services/testApiClient';
import { ScenarioResult, StepResult } from '@/types/testing';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { 
  Clock, 
  FileText, 
  Database, 
  Activity,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProofArtifactsProps {
  scenarioResult: ScenarioResult;
  ctx?: TestApiContext;
  snapshots?: {
    before?: unknown;
    after?: unknown;
  };
  auditEvents?: Array<{
    id: string;
    event_type: string;
    entity_type?: string;
    entity_id?: string;
    details?: unknown;
    created_at: string;
  }>;
}

export const ProofArtifacts = ({ 
  scenarioResult, 
  ctx,
  snapshots,
  auditEvents = [],
}: ProofArtifactsProps) => {
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set());

  const toggleStep = (stepId: string) => {
    setExpandedSteps(prev => {
      const next = new Set(prev);
      if (next.has(stepId)) next.delete(stepId);
      else next.add(stepId);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="timeline" className="w-full">
        <TabsList className="grid w-full grid-cols-4 bg-secondary/50">
          <TabsTrigger value="timeline" className="gap-1.5 text-xs">
            <Clock className="w-3.5 h-3.5" />
            Timeline
          </TabsTrigger>
          <TabsTrigger value="requests" className="gap-1.5 text-xs">
            <Activity className="w-3.5 h-3.5" />
            Requests
          </TabsTrigger>
          <TabsTrigger value="snapshots" className="gap-1.5 text-xs">
            <Database className="w-3.5 h-3.5" />
            Snapshots
          </TabsTrigger>
          <TabsTrigger value="audit" className="gap-1.5 text-xs">
            <FileText className="w-3.5 h-3.5" />
            Audit Log
          </TabsTrigger>
        </TabsList>

        {/* Timeline Tab */}
        <TabsContent value="timeline" className="mt-4">
          <ScrollArea className="h-[300px]">
            <div className="space-y-2">
              {scenarioResult.stepResults.map((step, idx) => (
                <div 
                  key={step.stepId}
                  className={cn(
                    "p-3 rounded-lg border transition-all cursor-pointer",
                    step.passed 
                      ? "bg-buy/5 border-buy/20 hover:border-buy/40" 
                      : "bg-sell/5 border-sell/20 hover:border-sell/40"
                  )}
                  onClick={() => toggleStep(step.stepId)}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 flex-1">
                      {expandedSteps.has(step.stepId) ? (
                        <ChevronDown className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      )}
                      <span className="text-xs font-mono text-muted-foreground">
                        {idx + 1}
                      </span>
                      {step.passed ? (
                        <CheckCircle className="w-4 h-4 text-buy" />
                      ) : (
                        <XCircle className="w-4 h-4 text-sell" />
                      )}
                      <span className="text-sm font-medium">{step.stepName}</span>
                    </div>
                    <span className="text-xs font-mono text-muted-foreground">
                      {step.duration}ms
                    </span>
                  </div>

                  {expandedSteps.has(step.stepId) && (
                    <div className="mt-3 pt-3 border-t border-border/50 space-y-2">
                      {step.assertionResults.map((ar, arIdx) => (
                        <div key={arIdx} className="flex items-center gap-2 text-xs">
                          {ar.passed ? (
                            <CheckCircle className="w-3 h-3 text-buy" />
                          ) : (
                            <XCircle className="w-3 h-3 text-sell" />
                          )}
                          <span className="text-muted-foreground">
                            {ar.assertion.type}: {ar.assertion.path}
                          </span>
                          {!ar.passed && ar.error && (
                            <span className="text-sell">{ar.error}</span>
                          )}
                        </div>
                      ))}
                      
                      {step.result && (
                        <div className="mt-2 p-2 bg-background/50 rounded text-xs font-mono overflow-x-auto">
                          <pre>{JSON.stringify(step.result, null, 2)}</pre>
                        </div>
                      )}
                      
                      {step.error && (
                        <div className="text-xs text-sell">{step.error}</div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Requests Tab */}
        <TabsContent value="requests" className="mt-4">
          <ScrollArea className="h-[300px]">
            {ctx?.requestLog && ctx.requestLog.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-2 font-medium text-muted-foreground">Step</th>
                      <th className="text-left p-2 font-medium text-muted-foreground">Method</th>
                      <th className="text-left p-2 font-medium text-muted-foreground">Endpoint</th>
                      <th className="text-right p-2 font-medium text-muted-foreground">Status</th>
                      <th className="text-right p-2 font-medium text-muted-foreground">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ctx.requestLog.map((req, idx) => {
                      // Expected 4xx errors should be shown differently
                      const isExpectedError = req.statusCode && req.statusCode >= 400 && req.statusCode < 500 
                        && req.stepName?.toLowerCase().includes('insufficient');
                      
                      return (
                        <tr key={idx} className="border-b border-border/50 hover:bg-secondary/30">
                          <td className="p-2">{req.stepName}</td>
                          <td className="p-2">
                            <span className={cn(
                              "px-1.5 py-0.5 rounded text-xs font-mono",
                              req.method === 'GET' && "bg-blue-500/20 text-blue-400",
                              req.method === 'POST' && "bg-green-500/20 text-green-400",
                              req.method === 'PUT' && "bg-yellow-500/20 text-yellow-400",
                              req.method === 'DELETE' && "bg-red-500/20 text-red-400",
                            )}>
                              {req.method}
                            </span>
                          </td>
                          <td className="p-2 font-mono text-muted-foreground truncate max-w-[200px]">
                            {req.url.split('/functions/v1/')[1] || req.url}
                          </td>
                          <td className="p-2 text-right">
                            <span className={cn(
                              "font-mono",
                              req.statusCode && req.statusCode < 400 && "text-buy",
                              req.statusCode && req.statusCode >= 400 && !isExpectedError && "text-sell",
                              isExpectedError && "text-yellow-400", // Expected errors shown in yellow
                            )}>
                              {req.statusCode || 'ERR'}
                              {isExpectedError && ' ✓'}
                            </span>
                          </td>
                          <td className="p-2 text-right font-mono text-muted-foreground">
                            {req.durationMs}ms
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-8">
                No request data available
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        {/* Snapshots Tab */}
        <TabsContent value="snapshots" className="mt-4">
          <ScrollArea className="h-[300px]">
            {snapshots ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Layers className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Before</span>
                  </div>
                  <div className="p-3 bg-secondary/30 rounded-lg text-xs font-mono overflow-x-auto">
                    <pre>{JSON.stringify(snapshots.before, null, 2)}</pre>
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Layers className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">After</span>
                  </div>
                  <div className="p-3 bg-secondary/30 rounded-lg text-xs font-mono overflow-x-auto">
                    <pre>{JSON.stringify(snapshots.after, null, 2)}</pre>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-8">
                <Database className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>Run tests with API mode to see state snapshots</p>
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        {/* Audit Log Tab */}
        <TabsContent value="audit" className="mt-4">
          <ScrollArea className="h-[300px]">
            {auditEvents.length > 0 ? (
              <div className="space-y-2">
                {auditEvents.map((event, idx) => (
                  <div 
                    key={event.id || idx}
                    className="flex items-start gap-3 p-2 hover:bg-secondary/30 rounded"
                  >
                    <div className="flex flex-col items-center">
                      <div className="w-2 h-2 rounded-full bg-primary" />
                      {idx < auditEvents.length - 1 && (
                        <div className="w-px h-full bg-border flex-1 my-1" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "text-xs font-mono px-1.5 py-0.5 rounded",
                          event.event_type.includes('CREATED') && "bg-buy/20 text-buy",
                          event.event_type.includes('UPDATED') && "bg-blue-500/20 text-blue-400",
                          event.event_type.includes('FILLED') && "bg-primary/20 text-primary",
                          event.event_type.includes('REJECTED') && "bg-sell/20 text-sell",
                        )}>
                          {event.event_type}
                        </span>
                        {event.entity_type && (
                          <span className="text-xs text-muted-foreground">
                            {event.entity_type}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1 truncate">
                        {event.entity_id}
                      </div>
                      {event.details && (
                        <div className="text-xs font-mono text-muted-foreground/70 mt-1 truncate">
                          {JSON.stringify(event.details)}
                        </div>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(event.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-8">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No audit events recorded</p>
              </div>
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>

      {/* Trace ID */}
      {ctx?.traceId && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground border-t border-border pt-3">
          <span>Trace ID:</span>
          <code className="px-2 py-0.5 bg-secondary rounded font-mono">{ctx.traceId}</code>
        </div>
      )}
    </div>
  );
};
