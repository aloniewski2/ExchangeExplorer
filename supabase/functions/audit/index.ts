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
    const url = new URL(req.url);
    const traceId = url.searchParams.get("traceId") || req.headers.get("x-trace-id");
    const userId = url.searchParams.get("userId") || req.headers.get("x-user-id");
    const limit = parseInt(url.searchParams.get("limit") || "50");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log(`Fetching audit events for trace: ${traceId}, user: ${userId}`);

    let query = supabase
      .from("audit_events")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(limit);

    if (traceId) {
      query = query.eq("trace_id", traceId);
    }

    if (userId) {
      query = query.eq("user_id", userId);
    }

    const { data: events, error } = await query;

    if (error) throw error;

    return new Response(
      JSON.stringify({ events, count: events?.length || 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const error = err as Error;
    console.error("Audit error:", error);
    return new Response(
      JSON.stringify({ error: "AUDIT_FAILED", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
