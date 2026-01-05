import { InvariantCheckResult } from '@/types/exchange';
import { Shield, CheckCircle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InvariantChecksPanelProps {
  results: InvariantCheckResult[];
  violationCount: number;
}

export const InvariantChecksPanel = ({ results, violationCount }: InvariantChecksPanelProps) => {
  const passedCount = results.filter(r => r.passed).length;
  const failedCount = results.filter(r => !r.passed).length;

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title flex items-center gap-2">
          <Shield className="w-4 h-4" />
          Invariant Checks
        </h2>
        <div className="flex items-center gap-2">
          {failedCount > 0 ? (
            <span className="text-xs text-sell bg-sell/10 px-2 py-1 rounded">
              {failedCount} failed
            </span>
          ) : (
            <span className="text-xs text-buy bg-buy/10 px-2 py-1 rounded">
              All passing
            </span>
          )}
        </div>
      </div>

      <div className="p-3 space-y-2">
        {results.map((result, i) => (
          <div
            key={i}
            className={cn(
              "flex items-start gap-2 p-2 rounded border transition-colors",
              result.passed 
                ? "bg-secondary/30 border-border" 
                : "bg-sell/5 border-sell/20"
            )}
          >
            {result.passed ? (
              <CheckCircle className="w-4 h-4 text-buy mt-0.5 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-sell mt-0.5 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-mono text-foreground">
                {result.name}
              </p>
              <p className={cn(
                "text-xs mt-0.5 truncate",
                result.passed ? "text-muted-foreground" : "text-sell"
              )}>
                {result.message}
              </p>
            </div>
          </div>
        ))}

        {violationCount > 0 && (
          <div className="pt-2 mt-2 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Total violations this session: 
              <span className="text-sell font-mono ml-1">{violationCount}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
