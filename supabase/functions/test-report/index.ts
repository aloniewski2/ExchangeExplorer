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
    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    const traceId = pathParts[pathParts.length - 1] || url.searchParams.get("traceId");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log(`Fetching test report for trace: ${traceId}`);

    // Get test run
    const { data: testRun } = await supabase
      .from("test_runs")
      .select("*")
      .eq("trace_id", traceId)
      .single();

    // Get request log (timeline)
    const { data: requestLog } = await supabase
      .from("request_log")
      .select("*")
      .eq("trace_id", traceId)
      .order("created_at", { ascending: true });

    // Get state snapshots
    const { data: snapshots } = await supabase
      .from("state_snapshots")
      .select("*")
      .eq("trace_id", traceId)
      .order("created_at", { ascending: true });

    // Get audit events
    const { data: auditEvents } = await supabase
      .from("audit_events")
      .select("*")
      .eq("trace_id", traceId)
      .order("created_at", { ascending: true });

    const report = {
      traceId,
      testRun,
      timeline: requestLog || [],
      snapshots: snapshots || [],
      auditEvents: auditEvents || [],
    };

    return new Response(
      JSON.stringify(report),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const error = err as Error;
    console.error("Report error:", error);
    return new Response(
      JSON.stringify({ error: "REPORT_FAILED", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
