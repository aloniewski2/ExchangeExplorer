import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-trace-id, x-test-mode",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const testMode = req.headers.get("x-test-mode");
    if (testMode !== "true") {
      return new Response(
        JSON.stringify({ error: "TEST_MODE_REQUIRED", message: "This endpoint is only available in test mode" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const traceId = req.headers.get("x-trace-id");
    const body = await req.json();
    const { email, balances } = body;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log(`[${traceId}] Seeding test user: ${email}`);

    // Create test user
    const { data: user, error: userError } = await supabase
      .from("test_users")
      .insert({ email })
      .select()
      .single();

    if (userError) {
      console.error(`[${traceId}] Error creating user:`, userError);
      throw userError;
    }

    console.log(`[${traceId}] Created user: ${user.id}`);

    // Create balances
    const balanceRecords = (balances || [
      { asset: "USD", available: 100000, locked: 0, total: 100000 },
      { asset: "BTC", available: 0, locked: 0, total: 0 },
      { asset: "ETH", available: 0, locked: 0, total: 0 },
    ]).map((b: any) => ({
      user_id: user.id,
      asset: b.asset,
      available: b.available,
      locked: b.locked || 0,
      total: b.total || b.available,
      trace_id: traceId,
    }));

    const { error: balanceError } = await supabase
      .from("balances")
      .insert(balanceRecords);

    if (balanceError) {
      console.error(`[${traceId}] Error creating balances:`, balanceError);
      throw balanceError;
    }

    // Log audit event
    await supabase.from("audit_events").insert({
      user_id: user.id,
      trace_id: traceId,
      event_type: "USER_SEEDED",
      entity_type: "test_user",
      entity_id: user.id,
      details: { email, balances: balanceRecords },
    });

    console.log(`[${traceId}] Seed complete for user: ${user.id}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        userId: user.id, 
        email,
        balances: balanceRecords,
        traceId 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const error = err as Error;
    console.error("Seed error:", error);
    return new Response(
      JSON.stringify({ error: "SEED_FAILED", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
