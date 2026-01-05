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
    const userId = req.headers.get("x-user-id");
    const traceId = req.headers.get("x-trace-id");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log(`[${traceId}] Fetching positions for user: ${userId}`);

    // Get balances
    const { data: balances, error: balanceError } = await supabase
      .from("balances")
      .select("*")
      .eq("user_id", userId);

    if (balanceError) throw balanceError;

    // Get filled orders to calculate positions
    const { data: fills } = await supabase
      .from("fills")
      .select("*, orders(*)")
      .eq("user_id", userId);

    // Calculate positions from fills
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
        // Note: for sells, we don't reduce totalCost in this simple implementation
      }
      
      positionMap.set(symbol, current);
    });

    const positions = Array.from(positionMap.entries())
      .filter(([_, pos]) => pos.quantity > 0.00000001)
      .map(([symbol, pos]) => ({
        symbol,
        quantity: pos.quantity,
        averagePrice: pos.totalCost / pos.quantity,
        currentPrice: 97500, // Mock price
        pnl: 0,
        pnlPercent: 0,
        value: pos.quantity * 97500,
      }));

    return new Response(
      JSON.stringify({ balances, positions }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const error = err as Error;
    console.error("Positions error:", error);
    return new Response(
      JSON.stringify({ error: "POSITIONS_FAILED", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
