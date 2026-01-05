-- Test Users table (for test mode only)
CREATE TABLE public.test_users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Balances table
CREATE TABLE public.balances (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.test_users(id) ON DELETE CASCADE,
  asset TEXT NOT NULL,
  available DECIMAL(20, 8) NOT NULL DEFAULT 0,
  locked DECIMAL(20, 8) NOT NULL DEFAULT 0,
  total DECIMAL(20, 8) NOT NULL DEFAULT 0,
  trace_id UUID,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, asset)
);

-- Orders table
CREATE TABLE public.orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.test_users(id) ON DELETE CASCADE,
  client_order_id TEXT NOT NULL,
  idempotency_key TEXT,
  symbol TEXT NOT NULL DEFAULT 'BTC/USD',
  side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
  type TEXT NOT NULL CHECK (type IN ('market', 'limit')),
  price DECIMAL(20, 2),
  size DECIMAL(20, 8) NOT NULL,
  filled_size DECIMAL(20, 8) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'open', 'filled', 'cancelled', 'rejected')),
  fee DECIMAL(20, 8) NOT NULL DEFAULT 0,
  trace_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, idempotency_key)
);

-- Fills table
CREATE TABLE public.fills (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.test_users(id) ON DELETE CASCADE,
  price DECIMAL(20, 2) NOT NULL,
  size DECIMAL(20, 8) NOT NULL,
  fee DECIMAL(20, 8) NOT NULL DEFAULT 0,
  trace_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Audit Events table
CREATE TABLE public.audit_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.test_users(id) ON DELETE CASCADE,
  trace_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  details JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Test Runs table
CREATE TABLE public.test_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trace_id UUID NOT NULL UNIQUE,
  suite_id TEXT,
  scenario_id TEXT,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'passed', 'failed')),
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  duration_ms INTEGER,
  report JSONB
);

-- Request Log table (for timeline)
CREATE TABLE public.request_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trace_id UUID NOT NULL,
  step_name TEXT,
  method TEXT NOT NULL,
  url TEXT NOT NULL,
  status_code INTEGER,
  duration_ms INTEGER,
  request_body JSONB,
  response_snippet JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- State Snapshots table
CREATE TABLE public.state_snapshots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trace_id UUID NOT NULL,
  step_name TEXT,
  snapshot_type TEXT NOT NULL CHECK (snapshot_type IN ('before', 'after')),
  balances JSONB,
  orders JSONB,
  positions JSONB,
  orderbook JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.test_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.state_snapshots ENABLE ROW LEVEL SECURITY;

-- Allow public access in test mode (these are test tables)
CREATE POLICY "Allow public read for test_users" ON public.test_users FOR SELECT USING (true);
CREATE POLICY "Allow public insert for test_users" ON public.test_users FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete for test_users" ON public.test_users FOR DELETE USING (true);

CREATE POLICY "Allow public read for balances" ON public.balances FOR SELECT USING (true);
CREATE POLICY "Allow public insert for balances" ON public.balances FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update for balances" ON public.balances FOR UPDATE USING (true);
CREATE POLICY "Allow public delete for balances" ON public.balances FOR DELETE USING (true);

CREATE POLICY "Allow public read for orders" ON public.orders FOR SELECT USING (true);
CREATE POLICY "Allow public insert for orders" ON public.orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update for orders" ON public.orders FOR UPDATE USING (true);
CREATE POLICY "Allow public delete for orders" ON public.orders FOR DELETE USING (true);

CREATE POLICY "Allow public read for fills" ON public.fills FOR SELECT USING (true);
CREATE POLICY "Allow public insert for fills" ON public.fills FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete for fills" ON public.fills FOR DELETE USING (true);

CREATE POLICY "Allow public read for audit_events" ON public.audit_events FOR SELECT USING (true);
CREATE POLICY "Allow public insert for audit_events" ON public.audit_events FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete for audit_events" ON public.audit_events FOR DELETE USING (true);

CREATE POLICY "Allow public read for test_runs" ON public.test_runs FOR SELECT USING (true);
CREATE POLICY "Allow public insert for test_runs" ON public.test_runs FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update for test_runs" ON public.test_runs FOR UPDATE USING (true);
CREATE POLICY "Allow public delete for test_runs" ON public.test_runs FOR DELETE USING (true);

CREATE POLICY "Allow public read for request_log" ON public.request_log FOR SELECT USING (true);
CREATE POLICY "Allow public insert for request_log" ON public.request_log FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete for request_log" ON public.request_log FOR DELETE USING (true);

CREATE POLICY "Allow public read for state_snapshots" ON public.state_snapshots FOR SELECT USING (true);
CREATE POLICY "Allow public insert for state_snapshots" ON public.state_snapshots FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete for state_snapshots" ON public.state_snapshots FOR DELETE USING (true);

-- Indexes for performance
CREATE INDEX idx_audit_events_trace_id ON public.audit_events(trace_id);
CREATE INDEX idx_audit_events_created_at ON public.audit_events(created_at DESC);
CREATE INDEX idx_orders_trace_id ON public.orders(trace_id);
CREATE INDEX idx_orders_user_id ON public.orders(user_id);
CREATE INDEX idx_request_log_trace_id ON public.request_log(trace_id);
CREATE INDEX idx_state_snapshots_trace_id ON public.state_snapshots(trace_id);