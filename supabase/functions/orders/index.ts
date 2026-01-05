import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-trace-id, x-test-mode, x-idempotency-key, x-user-id",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const traceId = req.headers.get("x-trace-id");
  const testMode = req.headers.get("x-test-mode") === "true";
  const userId = req.headers.get("x-user-id");
  const idempotencyKey = req.headers.get("x-idempotency-key");
  const startTime = Date.now();

  try {
    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    
    // GET /orders/:id - Get single order
    if (req.method === "GET" && pathParts.length >= 2) {
      const orderId = pathParts[pathParts.length - 1];
      
      const { data: order, error } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();

      if (error || !order) {
        return new Response(
          JSON.stringify({ error: "ORDER_NOT_FOUND" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify(order),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // GET /orders - List orders for user
    if (req.method === "GET") {
      const { data: orders, error } = await supabase
        .from("orders")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);

      return new Response(
        JSON.stringify(orders || []),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // POST /orders - Create order
    if (req.method === "POST") {
      const body = await req.json();
      const { symbol = "BTC/USD", side, type, price, size, clientOrderId } = body;

      // === INPUT VALIDATION ===
      
      // Validate size - must be positive
      if (size === undefined || size === null || size <= 0) {
        console.log(`[${traceId}] Invalid size: ${size}`);
        return new Response(
          JSON.stringify({ error: "INVALID_SIZE", message: "Size must be a positive number" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Validate size precision (max 8 decimal places for BTC)
      const sizeStr = size.toString();
      const decimalPlaces = sizeStr.includes('.') ? sizeStr.split('.')[1].length : 0;
      if (decimalPlaces > 8) {
        console.log(`[${traceId}] Invalid precision: ${decimalPlaces} decimals`);
        return new Response(
          JSON.stringify({ error: "INVALID_PRECISION", message: "Size exceeds precision limit (max 8 decimals)" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Validate extreme size (max 1000 BTC per order)
      if (size > 1000) {
        console.log(`[${traceId}] Size exceeds limit: ${size}`);
        return new Response(
          JSON.stringify({ error: "SIZE_EXCEEDS_LIMIT", message: "Size exceeds maximum order limit (1000)" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Validate symbol
      const validSymbols = ['BTC/USD', 'ETH/USD'];
      if (!validSymbols.includes(symbol)) {
        console.log(`[${traceId}] Invalid symbol: ${symbol}`);
        return new Response(
          JSON.stringify({ error: "INVALID_SYMBOL", message: `Symbol must be one of: ${validSymbols.join(', ')}` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Validate side
      if (!['buy', 'sell'].includes(side)) {
        console.log(`[${traceId}] Invalid side: ${side}`);
        return new Response(
          JSON.stringify({ error: "INVALID_SIDE", message: "Side must be 'buy' or 'sell'" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Validate type
      if (!['market', 'limit'].includes(type)) {
        console.log(`[${traceId}] Invalid type: ${type}`);
        return new Response(
          JSON.stringify({ error: "INVALID_TYPE", message: "Type must be 'market' or 'limit'" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      console.log(`[${traceId}] Processing order: ${side} ${size} ${symbol} @ ${type === 'market' ? 'market' : price}`);

      // Check idempotency
      if (idempotencyKey) {
        const { data: existingOrder } = await supabase
          .from("orders")
          .select("*")
          .eq("user_id", userId)
          .eq("idempotency_key", idempotencyKey)
          .single();

        if (existingOrder) {
          console.log(`[${traceId}] Idempotent request - returning existing order: ${existingOrder.id}`);
          
          await supabase.from("audit_events").insert({
            user_id: userId,
            trace_id: traceId,
            event_type: "IDEMPOTENT_REQUEST",
            entity_type: "order",
            entity_id: existingOrder.id,
            details: { idempotencyKey },
          });

          return new Response(
            JSON.stringify(existingOrder),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      // Get user balance
      const { data: balances } = await supabase
        .from("balances")
        .select("*")
        .eq("user_id", userId);

      const usdBalance = balances?.find(b => b.asset === "USD");
      const btcBalance = balances?.find(b => b.asset === "BTC");

      // Mock current price (in real system, get from market data)
      const currentPrice = price || 97500;
      const orderValue = currentPrice * size;
      const fee = orderValue * 0.001;

      // Validate balance
      if (side === "buy") {
        if (!usdBalance || Number(usdBalance.available) < orderValue + fee) {
          console.log(`[${traceId}] Insufficient USD balance`);
          
          await supabase.from("audit_events").insert({
            user_id: userId,
            trace_id: traceId,
            event_type: "ORDER_REJECTED",
            details: { reason: "INSUFFICIENT_BALANCE", required: orderValue + fee, available: usdBalance?.available },
          });

          return new Response(
            JSON.stringify({ error: "INSUFFICIENT_BALANCE", message: "Not enough USD" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } else {
        if (!btcBalance || Number(btcBalance.available) < size) {
          console.log(`[${traceId}] Insufficient BTC balance`);
          
          await supabase.from("audit_events").insert({
            user_id: userId,
            trace_id: traceId,
            event_type: "ORDER_REJECTED",
            details: { reason: "INSUFFICIENT_BALANCE", required: size, available: btcBalance?.available },
          });

          return new Response(
            JSON.stringify({ error: "INSUFFICIENT_BALANCE", message: "Not enough BTC" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      // Create order
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert({
          user_id: userId,
          client_order_id: clientOrderId,
          idempotency_key: idempotencyKey,
          symbol,
          side,
          type,
          price: currentPrice,
          size,
          filled_size: size,
          status: "filled",
          fee,
          trace_id: traceId,
        })
        .select()
        .single();

      if (orderError) {
        console.error(`[${traceId}] Order creation error:`, orderError);
        throw orderError;
      }

      console.log(`[${traceId}] Order created: ${order.id}`);

      // Log order created event
      await supabase.from("audit_events").insert({
        user_id: userId,
        trace_id: traceId,
        event_type: "ORDER_CREATED",
        entity_type: "order",
        entity_id: order.id,
        details: { symbol, side, type, size, price: currentPrice },
      });

      // Create fill
      const { data: fill } = await supabase
        .from("fills")
        .insert({
          order_id: order.id,
          user_id: userId,
          price: currentPrice,
          size,
          fee,
          trace_id: traceId,
        })
        .select()
        .single();

      console.log(`[${traceId}] Fill created: ${fill?.id}`);

      // Log fill created event
      await supabase.from("audit_events").insert({
        user_id: userId,
        trace_id: traceId,
        event_type: "FILL_CREATED",
        entity_type: "fill",
        entity_id: fill?.id,
        details: { orderId: order.id, price: currentPrice, size, fee },
      });

      // Update balances
      if (side === "buy") {
        await supabase
          .from("balances")
          .update({ 
            available: Number(usdBalance!.available) - orderValue - fee,
            total: Number(usdBalance!.total) - orderValue - fee,
            trace_id: traceId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", usdBalance!.id);

        await supabase
          .from("balances")
          .update({ 
            available: Number(btcBalance?.available || 0) + size,
            total: Number(btcBalance?.total || 0) + size,
            trace_id: traceId,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId)
          .eq("asset", "BTC");
      } else {
        await supabase
          .from("balances")
          .update({ 
            available: Number(btcBalance!.available) - size,
            total: Number(btcBalance!.total) - size,
            trace_id: traceId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", btcBalance!.id);

        await supabase
          .from("balances")
          .update({ 
            available: Number(usdBalance?.available || 0) + orderValue - fee,
            total: Number(usdBalance?.total || 0) + orderValue - fee,
            trace_id: traceId,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId)
          .eq("asset", "USD");
      }

      // Log balance update event
      await supabase.from("audit_events").insert({
        user_id: userId,
        trace_id: traceId,
        event_type: "BALANCE_UPDATED",
        details: { side, orderValue, fee },
      });

      // Log order filled event
      await supabase.from("audit_events").insert({
        user_id: userId,
        trace_id: traceId,
        event_type: "ORDER_FILLED",
        entity_type: "order",
        entity_id: order.id,
        details: { filledSize: size, filledPrice: currentPrice },
      });

      console.log(`[${traceId}] Order complete in ${Date.now() - startTime}ms`);

      return new Response(
        JSON.stringify(order),
        { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "METHOD_NOT_ALLOWED" }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const error = err as Error;
    console.error(`[${traceId}] Order error:`, error);
    return new Response(
      JSON.stringify({ error: "ORDER_FAILED", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
