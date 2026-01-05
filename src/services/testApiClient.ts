import { supabase } from '@/integrations/supabase/client';
import { v4 as uuidv4 } from 'uuid';
import { Json } from '@/integrations/supabase/types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface RequestLogEntry {
  stepName: string;
  method: string;
  url: string;
  requestBody?: unknown;
  statusCode?: number;
  responseSnippet?: unknown;
  durationMs: number;
}

export interface TestApiContext {
  traceId: string;
  userId: string;
  requestLog: RequestLogEntry[];
}

// Helper to make logged API calls
const apiCall = async <T>(
  ctx: TestApiContext,
  stepName: string,
  method: string,
  path: string,
  body?: unknown,
  extraHeaders?: Record<string, string>
): Promise<{ data: T | null; error: string | null; status: number }> => {
  const url = `${SUPABASE_URL}/functions/v1/${path}`;
  const startTime = Date.now();
  
  try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Trace-Id': ctx.traceId,
        'X-Test-Mode': 'true',
        'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        ...(ctx.userId ? { 'X-User-Id': ctx.userId } : {}),
        ...(extraHeaders || {}),
      };

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const durationMs = Date.now() - startTime;
    const data = await response.json();
    
    const logEntry: RequestLogEntry = {
      stepName,
      method,
      url,
      requestBody: body,
      statusCode: response.status,
      responseSnippet: data,
      durationMs,
    };
    ctx.requestLog.push(logEntry);

    // Log to backend (don't await to avoid blocking)
    supabase.from('request_log').insert([{
      trace_id: ctx.traceId,
      step_name: stepName,
      method,
      url,
      request_body: (body || null) as Json,
      status_code: response.status,
      response_snippet: (data || null) as Json,
      duration_ms: durationMs,
    }]).then(() => {});

    if (!response.ok) {
      // Return error info without logging to console - expected errors shouldn't spam logs
      return { data: null, error: data.error || data.message || 'Request failed', status: response.status };
    }

    return { data, error: null, status: response.status };
  } catch (err) {
    const durationMs = Date.now() - startTime;
    const errorMsg = err instanceof Error ? err.message : 'Unknown error';
    
    ctx.requestLog.push({
      stepName,
      method,
      url,
      requestBody: body,
      statusCode: 0,
      responseSnippet: { error: errorMsg },
      durationMs,
    });

    return { data: null, error: errorMsg, status: 0 };
  }
};

export const testApiClient = {
  // Create a new test context with trace ID
  createContext: (): TestApiContext => ({
    traceId: uuidv4(),
    userId: '',
    requestLog: [],
  }),

  // Seed test data (creates user + balances)
  seed: async (ctx: TestApiContext, initialUSD = 100000) => {
    const email = `test-${ctx.traceId.substring(0, 8)}@test.local`;
    const result = await apiCall<{ userId: string; balances: unknown[] }>(
      ctx,
      'Seed Test Data',
      'POST',
      'test-seed',
      { 
        email,
        balances: [
          { asset: 'USD', available: initialUSD, locked: 0, total: initialUSD },
          { asset: 'BTC', available: 0, locked: 0, total: 0 },
          { asset: 'ETH', available: 0, locked: 0, total: 0 },
        ]
      }
    );
    
    if (result.data?.userId) {
      ctx.userId = result.data.userId;
    }
    
    return result;
  },

  // Reset test data
  reset: async (ctx: TestApiContext) => {
    return apiCall<{ success: boolean }>(
      ctx,
      'Reset Test Data',
      'POST',
      'test-reset',
      { traceId: ctx.traceId }
    );
  },

  // Submit an order
  submitOrder: async (
    ctx: TestApiContext,
    stepName: string,
    order: {
      side: 'buy' | 'sell';
      type: 'market' | 'limit';
      size: number;
      price?: number;
      clientOrderId?: string;
      idempotencyKey?: string;
    }
  ) => {
    const clientOrderId = order.clientOrderId || uuidv4();
    const idempotencyKey = order.idempotencyKey || uuidv4();

    return apiCall<{
      id: string;
      user_id: string;
      symbol: string;
      side: string;
      type: string;
      price: number | null;
      size: number;
      filled_size: number;
      status: string;
      fee: number;
      client_order_id: string;
      idempotency_key: string | null;
      trace_id: string | null;
      created_at: string;
      updated_at: string;
    }>(
      ctx,
      stepName,
      'POST',
      'orders',
      {
        symbol: 'BTC/USD',
        side: order.side,
        type: order.type,
        size: order.size,
        price: order.price,
        clientOrderId,
      },
      {
        'X-Idempotency-Key': idempotencyKey,
      }
    );
  },

  // Get orders
  getOrders: async (ctx: TestApiContext, stepName: string, orderId?: string) => {
    const path = orderId ? `orders/${orderId}` : 'orders';
    return apiCall<unknown>(ctx, stepName, 'GET', path);
  },

  // Get positions/balances
  getPositions: async (ctx: TestApiContext, stepName: string) => {
    return apiCall<{ balances: unknown[]; positions: unknown[] }>(
      ctx,
      stepName,
      'GET',
      'positions'
    );
  },

  // Get audit log
  getAuditLog: async (ctx: TestApiContext, stepName: string) => {
    return apiCall<{ events: unknown[] }>(
      ctx,
      stepName,
      'GET',
      `audit?traceId=${ctx.traceId}`
    );
  },

  // Take state snapshot
  takeSnapshot: async (
    ctx: TestApiContext,
    stepName: string,
    snapshotType: 'before' | 'after' | 'checkpoint'
  ) => {
    return apiCall<{ success: boolean; snapshot: unknown }>(
      ctx,
      `Snapshot: ${snapshotType}`,
      'POST',
      'test-snapshot',
      {
        stepName,
        snapshotType,
      }
    );
  },

  // Get full test report
  getReport: async (ctx: TestApiContext) => {
    return apiCall<{
      traceId: string;
      testRun: unknown;
      timeline: unknown[];
      snapshots: unknown[];
      auditEvents: unknown[];
    }>(ctx, 'Get Report', 'GET', `test-report/${ctx.traceId}`);
  },

  // Record test run start
  startTestRun: async (ctx: TestApiContext, suiteId: string, scenarioId: string) => {
    await supabase.from('test_runs').insert({
      trace_id: ctx.traceId,
      suite_id: suiteId,
      scenario_id: scenarioId,
      status: 'running',
    });
  },

  // Record test run completion
  completeTestRun: async (
    ctx: TestApiContext,
    passed: boolean,
    durationMs: number,
    report: unknown
  ) => {
    await supabase.from('test_runs').update({
      status: passed ? 'passed' : 'failed',
      completed_at: new Date().toISOString(),
      duration_ms: durationMs,
      report: (report || null) as Json,
    }).eq('trace_id', ctx.traceId);
  },
};
