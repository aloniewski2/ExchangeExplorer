import { LatencyMetrics } from '@/types/exchange';
import { Activity, TrendingUp, BarChart3 } from 'lucide-react';

interface MetricsPanelProps {
  metrics: LatencyMetrics;
  throughput: number;
  totalRequests: number;
}

export const MetricsPanel = ({ metrics, throughput, totalRequests }: MetricsPanelProps) => {
  const getLatencyColor = (value: number) => {
    if (value < 20) return 'text-buy';
    if (value < 50) return 'text-warning';
    return 'text-sell';
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title flex items-center gap-2">
          <BarChart3 className="w-4 h-4" />
          Performance Metrics
        </h2>
        <span className="text-xs text-muted-foreground font-mono">
          {metrics.sampleCount} samples
        </span>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Current Latency */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground uppercase tracking-wide">Current</span>
            </div>
            <p className={`font-mono text-xl font-semibold ${getLatencyColor(metrics.current)}`}>
              {metrics.current.toFixed(0)}
              <span className="text-xs text-muted-foreground ml-1">ms</span>
            </p>
          </div>

          {/* P50 */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">P50</span>
            </div>
            <p className={`font-mono text-xl font-semibold ${getLatencyColor(metrics.p50)}`}>
              {metrics.p50.toFixed(0)}
              <span className="text-xs text-muted-foreground ml-1">ms</span>
            </p>
          </div>

          {/* P95 */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">P95</span>
            </div>
            <p className={`font-mono text-xl font-semibold ${getLatencyColor(metrics.p95)}`}>
              {metrics.p95.toFixed(0)}
              <span className="text-xs text-muted-foreground ml-1">ms</span>
            </p>
          </div>

          {/* P99 */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">P99</span>
            </div>
            <p className={`font-mono text-xl font-semibold ${getLatencyColor(metrics.p99)}`}>
              {metrics.p99.toFixed(0)}
              <span className="text-xs text-muted-foreground ml-1">ms</span>
            </p>
          </div>
        </div>

        {/* Additional Stats */}
        <div className="mt-4 pt-4 border-t border-border grid grid-cols-2 gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Throughput</span>
            <span className="font-mono text-sm text-foreground">{throughput}/s</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Total Requests</span>
            <span className="font-mono text-sm text-foreground">{totalRequests.toLocaleString()}</span>
          </div>
        </div>

        {/* Simple latency bar visualization */}
        {metrics.samples.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-xs text-muted-foreground mb-2">Recent Latency (last 50)</p>
            <div className="flex items-end gap-px h-8">
              {metrics.samples.slice(-50).map((sample, i) => {
                const height = Math.min((sample / 100) * 100, 100);
                return (
                  <div
                    key={i}
                    className={`flex-1 rounded-t transition-all ${
                      sample < 20 ? 'bg-buy/60' : sample < 50 ? 'bg-warning/60' : 'bg-sell/60'
                    }`}
                    style={{ height: `${Math.max(height, 4)}%` }}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
