import { useState, useCallback, useRef } from 'react';
import { LatencyMetrics } from '@/types/exchange';

const MAX_SAMPLES = 1000;

export const useMetrics = () => {
  const samplesRef = useRef<number[]>([]);
  
  const [metrics, setMetrics] = useState<LatencyMetrics>({
    current: 0,
    p50: 0,
    p95: 0,
    p99: 0,
    samples: [],
    sampleCount: 0,
  });

  const calculatePercentile = useCallback((sortedArr: number[], percentile: number): number => {
    if (sortedArr.length === 0) return 0;
    const index = Math.ceil((percentile / 100) * sortedArr.length) - 1;
    return sortedArr[Math.max(0, index)];
  }, []);

  const recordLatency = useCallback((latency: number) => {
    const clampedLatency = Math.max(0, Math.min(latency, 5000));
    
    samplesRef.current.push(clampedLatency);
    
    // Keep only last MAX_SAMPLES
    if (samplesRef.current.length > MAX_SAMPLES) {
      samplesRef.current = samplesRef.current.slice(-MAX_SAMPLES);
    }

    // Calculate percentiles every 10 samples for performance
    if (samplesRef.current.length % 10 === 0 || samplesRef.current.length < 10) {
      const sorted = [...samplesRef.current].sort((a, b) => a - b);
      
      setMetrics({
        current: clampedLatency,
        p50: calculatePercentile(sorted, 50),
        p95: calculatePercentile(sorted, 95),
        p99: calculatePercentile(sorted, 99),
        samples: samplesRef.current.slice(-100), // Keep last 100 for display
        sampleCount: samplesRef.current.length,
      });
    } else {
      setMetrics(prev => ({
        ...prev,
        current: clampedLatency,
        sampleCount: samplesRef.current.length,
      }));
    }
  }, [calculatePercentile]);

  const reset = useCallback(() => {
    samplesRef.current = [];
    setMetrics({
      current: 0,
      p50: 0,
      p95: 0,
      p99: 0,
      samples: [],
      sampleCount: 0,
    });
  }, []);

  return { metrics, recordLatency, reset };
};
