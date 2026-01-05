import { FailureScenario } from '@/types/exchange';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Zap, FileWarning, Download } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FailureSimulationPanelProps {
  scenarios: FailureScenario[];
  failureLog: Array<{ timestamp: number; scenario: string; effect: string }>;
  onToggle: (id: string) => void;
  onProbabilityChange: (id: string, probability: number) => void;
  onGeneratePostmortem: () => string;
}

export const FailureSimulationPanel = ({
  scenarios,
  failureLog,
  onToggle,
  onProbabilityChange,
  onGeneratePostmortem,
}: FailureSimulationPanelProps) => {
  
  const handleDownloadPostmortem = () => {
    const postmortem = onGeneratePostmortem();
    const blob = new Blob([postmortem], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `postmortem-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeCount = scenarios.filter(s => s.active).length;

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-header">
        <h2 className="panel-title flex items-center gap-2">
          <Zap className="w-4 h-4" />
          Failure Simulation
        </h2>
        <div className="flex items-center gap-2">
          {activeCount > 0 && (
            <span className="text-xs text-warning bg-warning/10 px-2 py-1 rounded">
              {activeCount} active
            </span>
          )}
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={handleDownloadPostmortem}
            className="h-7 px-2 gap-1"
          >
            <FileWarning className="w-3.5 h-3.5" />
            <span className="text-xs">Postmortem</span>
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-3">
          {/* Scenarios */}
          {scenarios.map((scenario) => (
            <div
              key={scenario.id}
              className={cn(
                "p-3 rounded border transition-all",
                scenario.active 
                  ? "bg-warning/5 border-warning/30" 
                  : "bg-secondary/30 border-border"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {scenario.name}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {scenario.description}
                  </p>
                </div>
                <Switch
                  checked={scenario.active}
                  onCheckedChange={() => onToggle(scenario.id)}
                />
              </div>
              
              {scenario.active && (
                <div className="mt-3 pt-3 border-t border-border/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted-foreground">Probability</span>
                    <span className="text-xs font-mono text-foreground">
                      {(scenario.probability * 100).toFixed(0)}%
                    </span>
                  </div>
                  <Slider
                    value={[scenario.probability * 100]}
                    onValueChange={([value]) => onProbabilityChange(scenario.id, value / 100)}
                    max={100}
                    step={5}
                    className="w-full"
                  />
                </div>
              )}
            </div>
          ))}

          {/* Recent Failures */}
          {failureLog.length > 0 && (
            <div className="pt-3 border-t border-border">
              <p className="text-xs text-muted-foreground mb-2">Recent Failures</p>
              <div className="space-y-1">
                {failureLog.slice(0, 5).map((log, i) => (
                  <div 
                    key={i} 
                    className="text-xs p-2 bg-sell/5 border border-sell/20 rounded"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sell font-medium">{log.scenario}</span>
                      <span className="text-muted-foreground font-mono">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};
