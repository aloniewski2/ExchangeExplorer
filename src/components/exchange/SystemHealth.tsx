import { SystemHealth as SystemHealthType } from '@/types/exchange';
import { cn } from '@/lib/utils';
import { Activity, Zap, Shield, Server, Wifi, Clock } from 'lucide-react';

interface SystemHealthProps {
  health: SystemHealthType;
}

export const SystemHealth = ({ health }: SystemHealthProps) => {
  const getLatencyColor = (latency: number) => {
    if (latency < 20) return 'text-buy';
    if (latency < 50) return 'text-warning';
    return 'text-sell';
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title flex items-center gap-2">
          <Server className="w-4 h-4" />
          System Status
        </h2>
        <div className="flex items-center gap-2">
          <div className={cn(
            "status-indicator",
            health.status === 'online' && "status-online",
            health.status === 'degraded' && "status-warning",
            health.status === 'offline' && "status-offline"
          )} />
          <span className={cn(
            "text-xs font-medium capitalize",
            health.status === 'online' && "text-buy",
            health.status === 'degraded' && "text-warning",
            health.status === 'offline' && "text-sell"
          )}>
            {health.status}
          </span>
        </div>
      </div>

      <div className="p-3">
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Latency</p>
            <p className={cn("font-mono text-lg font-semibold", getLatencyColor(health.latency))}>
              {health.latency}ms
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">P95</p>
            <p className={cn("font-mono text-lg font-semibold", getLatencyColor(health.latencyMetrics.p95))}>
              {health.latencyMetrics.p95.toFixed(0)}ms
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Uptime</p>
            <p className="font-mono text-lg font-semibold text-buy">{health.uptime.toFixed(2)}%</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Throughput</p>
            <p className="font-mono text-lg font-semibold text-foreground">{health.throughput}/s</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Error Rate</p>
            <p className={cn(
              "font-mono text-lg font-semibold",
              health.errorRate < 0.1 ? "text-buy" : "text-warning"
            )}>{health.errorRate.toFixed(2)}%</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">WebSocket</p>
            <p className={cn(
              "text-sm font-medium",
              health.wsConnected ? "text-buy" : "text-sell"
            )}>
              {health.wsConnected ? 'Connected' : 'Disconnected'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
