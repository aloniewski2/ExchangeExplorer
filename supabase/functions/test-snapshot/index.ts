import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-trace-id, x-test-mode, x-user-id",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const traceId = req.headers.get("x-trace-id");
    const userId = req.headers.get("x-user-id");
    const body = await req.json();
    const { stepName, snapshotType, orderbook } = body;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log(`[${traceId}] Creating ${snapshotType} snapshot for step: ${stepName}`);

    // Get current balances
    const { data: balances } = await supabase
      .from("balances")
      .select("*")
      .eq("user_id", userId);

    // Get current orders
    const { data: orders } = await supabase
      .from("orders")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10);

    // Get fills for positions
    const { data: fills } = await supabase
      .from("fills")
      .select("*, orders(*)")
      .eq("user_id", userId);

    // Calculate positions
    const positionMap = new Map<string, { quantity: number; totalCost: number }>();
    fills?.forEach(fill => {
      const symbol = fill.orders?.symbol || "BTC/USD";
      const side = fill.orders?.side;
      const current = positionMap.get(symbol) || { quantity: 0, totalCost: 0 };
      
      if (side === "buy") {
        current.quantity += Number(fill.size);
        current.totalCost += Number(fill.price) * Number(fill.size);
      } else {
        current.quantity -= Number(fill.size);
      }
      
      positionMap.set(symbol, current);
    });

    const positions = Array.from(positionMap.entries())
      .filter(([_, pos]) => pos.quantity > 0.00000001)
      .map(([symbol, pos]) => ({
        symbol,
        quantity: pos.quantity,
        averagePrice: pos.totalCost / pos.quantity,
      }));

    // Save snapshot
    const { data: snapshot, error } = await supabase
      .from("state_snapshots")
      .insert({
        trace_id: traceId,
        step_name: stepName,
        snapshot_type: snapshotType,
        balances,
        orders,
        positions,
        orderbook,
      })
      .select()
      .single();

    if (error) throw error;

    return new Response(
      JSON.stringify({ success: true, snapshot }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const error = err as Error;
    console.error("Snapshot error:", error);
    return new Response(
      JSON.stringify({ error: "SNAPSHOT_FAILED", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
