import { useState, useCallback, useRef } from 'react';
import { AuditLogEntry, AuditEventType } from '@/types/exchange';
import { v4 as uuidv4 } from 'uuid';

const MAX_LOG_ENTRIES = 500;

// Simple hash function for immutability chain
const simpleHash = (str: string): string => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
};

export const useAuditLog = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const lastHashRef = useRef<string>('genesis');

  const addEntry = useCallback((
    eventType: AuditEventType,
    message: string,
    metadata: Record<string, unknown> = {},
    severity: 'info' | 'warning' | 'error' | 'critical' = 'info'
  ) => {
    const entry: AuditLogEntry = {
      id: uuidv4(),
      timestamp: Date.now(),
      eventType,
      severity,
      message,
      metadata,
      previousHash: lastHashRef.current,
      hash: '', // Will be calculated
    };

    // Calculate hash including previous hash for chain integrity
    const hashInput = JSON.stringify({
      id: entry.id,
      timestamp: entry.timestamp,
      eventType: entry.eventType,
      message: entry.message,
      previousHash: entry.previousHash,
    });
    entry.hash = simpleHash(hashInput);
    lastHashRef.current = entry.hash;

    setLogs(prev => {
      const newLogs = [entry, ...prev];
      return newLogs.slice(0, MAX_LOG_ENTRIES);
    });

    return entry;
  }, []);

  const verifyIntegrity = useCallback((): boolean => {
    if (logs.length === 0) return true;

    const reversedLogs = [...logs].reverse();
    let expectedPrevHash = 'genesis';

    for (const entry of reversedLogs) {
      if (entry.previousHash !== expectedPrevHash) {
        console.error('Audit log integrity violation at:', entry.id);
        return false;
      }
      expectedPrevHash = entry.hash;
    }

    return true;
  }, [logs]);

  const getLogsByType = useCallback((type: AuditEventType): AuditLogEntry[] => {
    return logs.filter(log => log.eventType === type);
  }, [logs]);

  const getLogsBySeverity = useCallback((severity: 'info' | 'warning' | 'error' | 'critical'): AuditLogEntry[] => {
    return logs.filter(log => log.severity === severity);
  }, [logs]);

  const exportLogs = useCallback((): string => {
    return JSON.stringify(logs, null, 2);
  }, [logs]);

  return {
    logs,
    addEntry,
    verifyIntegrity,
    getLogsByType,
    getLogsBySeverity,
    exportLogs,
  };
};
