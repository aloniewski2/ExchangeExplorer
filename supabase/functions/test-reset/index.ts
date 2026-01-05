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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log(`[${traceId}] Resetting test database...`);

    // Delete in order to respect foreign keys
    await supabase.from("state_snapshots").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("request_log").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("audit_events").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("fills").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("orders").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("balances").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("test_runs").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("test_users").delete().neq("id", "00000000-0000-0000-0000-000000000000");

    console.log(`[${traceId}] Reset complete`);

    return new Response(
      JSON.stringify({ success: true, traceId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const error = err as Error;
    console.error("Reset error:", error);
    return new Response(
      JSON.stringify({ error: "RESET_FAILED", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
