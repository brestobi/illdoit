import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const bytes = (base64: string) => Uint8Array.from(atob(base64), value => value.charCodeAt(0));

async function valid(req: Request, raw: string, secret: string) {
  const id = req.headers.get("webhook-id");
  const time = req.headers.get("webhook-timestamp");
  const signatures = req.headers.get("webhook-signature");
  if (!id || !time || !signatures || !/^\d+$/.test(time) ||
      Math.abs(Date.now() / 1000 - Number(time)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", bytes(secret.slice(6)),
    { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const content = new TextEncoder().encode([id, time, raw].join("."));
  for (const signature of signatures.split(" ")) {
    if (!signature.startsWith("v1,")) continue;
    try {
      if (await crypto.subtle.verify("HMAC", key, bytes(signature.slice(3)), content)) return true;
    } catch { /* Ignore malformed signatures during key rotation. */ }
  }
  return false;
}

Deno.serve(async req => {
  if (req.method === "GET") {
    return new Response("Return to your wallet to check the payment status. You can close this page.");
  }
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const secret = Deno.env.get("YOCO_WEBHOOK_SECRET");
  const mode = Deno.env.get("YOCO_MODE");
  if (!secret?.startsWith("whsec_") || (mode !== "live" && mode !== "test")) return new Response(null, { status: 503 });
  const raw = await req.text();
  if (!await valid(req, raw, secret)) return new Response(null, { status: 401 });
  const { type, payload } = JSON.parse(raw);
  if (!["payment.succeeded", "payment.failed", "checkout.expired"].includes(type)) return new Response("Ignored");
  const expired = type === "checkout.expired";
  const checkoutId = expired ? payload?.id : payload?.metadata?.checkoutId;
  if (!checkoutId || typeof checkoutId !== "string") return new Response(null, { status: 400 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: payment, error } = await db.from("payments").select("id,amount,currency,status,metadata")
    .eq("external_id", checkoutId).maybeSingle();
  if (error) return new Response(null, { status: 500 });
  if (!payment || payment.status === "successful") return new Response("No pending wallet payment");
  const success = type === "payment.succeeded";
  if (payment.metadata?.mode !== mode || (!expired && (
    payload.mode !== mode || payload.currency !== "ZAR" || payment.currency !== payload.currency ||
    payload.amount !== Math.round(payment.amount * 100) || payload.status !== (success ? "succeeded" : "failed")
  ))) return new Response(null, { status: 400 });
  // A checkout can have a failed attempt followed by a successful retry.
  const updated = await db.from("payments").update({
    status: success ? "successful" : "failed", updated_at: new Date().toISOString(),
  }).eq("id", payment.id).eq("external_id", checkoutId).neq("status", "successful");
  return new Response(updated.error ? "Retry later" : "Received", { status: updated.error ? 500 : 200 });
});
