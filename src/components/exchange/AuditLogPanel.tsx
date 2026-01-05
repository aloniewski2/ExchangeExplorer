import { AuditLogEntry } from '@/types/exchange';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FileText, Shield, AlertTriangle, AlertCircle, Info, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
  onExport: () => string;
  integrityValid: boolean;
}

export const AuditLogPanel = ({ logs, onExport, integrityValid }: AuditLogPanelProps) => {
  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return <AlertCircle className="w-3.5 h-3.5 text-sell" />;
      case 'error': return <AlertTriangle className="w-3.5 h-3.5 text-sell" />;
      case 'warning': return <AlertTriangle className="w-3.5 h-3.5 text-warning" />;
      default: return <Info className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  const handleExport = () => {
    const data = onExport();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="panel h-full flex flex-col">
      <div className="panel-header">
        <h2 className="panel-title flex items-center gap-2">
          <FileText className="w-4 h-4" />
          Audit Log
        </h2>
        <div className="flex items-center gap-2">
          <div className={cn(
            "flex items-center gap-1.5 px-2 py-1 rounded text-xs",
            integrityValid ? "bg-buy/10 text-buy" : "bg-sell/10 text-sell"
          )}>
            <Shield className="w-3 h-3" />
            {integrityValid ? 'Verified' : 'Corrupted'}
          </div>
          <Button variant="ghost" size="sm" onClick={handleExport} className="h-7 px-2">
            <Download className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">
              No audit entries yet
            </p>
          ) : (
            logs.slice(0, 50).map((entry) => (
              <div
                key={entry.id}
                className={cn(
                  "p-2 rounded border transition-colors",
                  entry.severity === 'critical' && "bg-sell/5 border-sell/20",
                  entry.severity === 'error' && "bg-sell/5 border-sell/20",
                  entry.severity === 'warning' && "bg-warning/5 border-warning/20",
                  entry.severity === 'info' && "bg-secondary/50 border-border"
                )}
              >
                <div className="flex items-start gap-2">
                  {getSeverityIcon(entry.severity)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                        {entry.eventType}
                      </span>
                      <span className="text-xs text-muted-foreground font-mono">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-xs text-foreground mt-1 truncate">
                      {entry.message}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono mt-1 truncate">
                      hash: {entry.hash.substring(0, 8)}...
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
};
