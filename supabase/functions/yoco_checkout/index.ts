import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (body: object, status = 200) => Response.json(body, { status, headers });

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("YOCO_SECRET_KEY");
  const mode = Deno.env.get("YOCO_MODE");
  if (!key || !Deno.env.get("YOCO_WEBHOOK_SECRET") || (mode !== "live" && mode !== "test")) {
    return reply({ error: "Checkout is unavailable" }, 503);
  }
  try {
    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
    if (!token) return reply({ error: "Sign in first" }, 401);
    const { data: { user }, error } = await db.auth.getUser(token);
    if (error || !user) return reply({ error: "Sign in first" }, 401);
    const body = await req.json();
    const amount = Number(body.amount);
    const cents = Math.round(amount * 100);
    if (!Number.isSafeInteger(cents) || cents < 1 || cents > 9999999999 || cents / 100 !== amount ||
        (body.currency && body.currency !== "ZAR")) return reply({ error: "Invalid amount" }, 400);

    const [account, config] = await Promise.all([
      db.from("users").select("account_status").eq("id", user.id).single(),
      db.from("platform_config").select("value").eq("key", "min_deposit_amount").maybeSingle(),
    ]);
    if (account.data?.account_status !== "active") return reply({ error: "Account unavailable" }, 403);
    if (config.error || !(amount >= Number(config.data?.value ?? 10))) return reply({ error: "Deposit below minimum" }, 400);

    const requestId = typeof body.reference === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(body.reference)
      ? body.reference : crypto.randomUUID();
    const reference = user.id + "-" + requestId;
    const created = await db.from("payments").insert({
      reference, amount, currency: "ZAR", user_id: user.id, status: "pending", metadata: { mode },
    });
    if (created.error && created.error.code !== "23505") throw created.error;
    const { data: payment } = await db.from("payments").select("id,amount,status,metadata")
      .eq("reference", reference).eq("user_id", user.id).single();
    if (!payment || payment.amount !== amount || payment.status !== "pending" || payment.metadata?.mode !== mode) {
      return reply({ error: "Check your payment history before retrying" }, 409);
    }
    const redirect = url + "/functions/v1/yoco_webhook?action=";
    const response = await fetch("https://payments.yoco.com/api/checkouts", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", "Idempotency-Key": payment.id },
      body: JSON.stringify({
        amount: cents, currency: "ZAR", clientReferenceId: payment.id,
        successUrl: redirect + "success", cancelUrl: redirect + "cancel", failureUrl: redirect + "failure",
        metadata: { payment_id: payment.id },
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      if (response.status === 400 || response.status === 422) {
        await db.from("payments").update({ status: "failed" }).eq("id", payment.id).eq("status", "pending").is("external_id", null);
      }
      return reply({ error: "Checkout unavailable" }, 502);
    }
    const checkout = await response.json();
    if (!checkout.id || checkout.processingMode !== mode || checkout.amount !== cents ||
        checkout.currency !== "ZAR" || new URL(checkout.redirectUrl).protocol !== "https:") {
      return reply({ error: "Invalid checkout response" }, 502);
    }
    const saved = await db.from("payments").update({ external_id: checkout.id })
      .eq("id", payment.id).eq("status", "pending").is("external_id", null);
    if (saved.error) throw saved.error;
    const bound = await db.from("payments").select("id").eq("id", payment.id)
      .eq("external_id", checkout.id).eq("status", "pending").single();
    if (bound.error) return reply({ error: "Check payment status" }, 409);
    return reply({ checkout_url: checkout.redirectUrl, payment_id: payment.id, reference });
  } catch {
    return reply({ error: "Could not start checkout" }, 502);
  }
});
