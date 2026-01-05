import { HMACCredentials } from '@/types/exchange';
import { Key, Shield, AlertTriangle, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SecurityPanelProps {
  credentials: HMACCredentials;
  authStats: {
    totalRequests: number;
    validSignatures: number;
    invalidSignatures: number;
    replayAttacksBlocked: number;
    expiredRequests: number;
  };
}

export const SecurityPanel = ({ credentials, authStats }: SecurityPanelProps) => {
  const successRate = authStats.totalRequests > 0 
    ? (authStats.validSignatures / authStats.totalRequests * 100).toFixed(1)
    : '100.0';

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title flex items-center gap-2">
          <Key className="w-4 h-4" />
          API Security
        </h2>
        <span className="text-xs text-muted-foreground">HMAC-SHA256</span>
      </div>

      <div className="p-4 space-y-4">
        {/* API Credentials (masked) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">API Key</span>
            <code className="text-xs font-mono text-foreground bg-secondary px-2 py-1 rounded">
              {credentials.apiKey.substring(0, 12)}...
            </code>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Secret</span>
            <code className="text-xs font-mono text-muted-foreground bg-secondary px-2 py-1 rounded">
              ••••••••••••
            </code>
          </div>
        </div>

        {/* Auth Stats */}
        <div className="pt-3 border-t border-border space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Success Rate</span>
            </div>
            <span className={cn(
              "text-sm font-mono font-medium",
              parseFloat(successRate) >= 99 ? "text-buy" : 
              parseFloat(successRate) >= 95 ? "text-warning" : "text-sell"
            )}>
              {successRate}%
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Replay Blocked</span>
            </div>
            <span className={cn(
              "text-sm font-mono",
              authStats.replayAttacksBlocked > 0 ? "text-warning" : "text-foreground"
            )}>
              {authStats.replayAttacksBlocked}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Expired</span>
            </div>
            <span className={cn(
              "text-sm font-mono",
              authStats.expiredRequests > 0 ? "text-warning" : "text-foreground"
            )}>
              {authStats.expiredRequests}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Invalid Signatures</span>
            <span className={cn(
              "text-sm font-mono",
              authStats.invalidSignatures > 0 ? "text-sell" : "text-foreground"
            )}>
              {authStats.invalidSignatures}
            </span>
          </div>
        </div>

        {/* Request Count */}
        <div className="pt-3 border-t border-border">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Total Verified</span>
            <span className="text-sm font-mono text-foreground">
              {authStats.validSignatures.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
