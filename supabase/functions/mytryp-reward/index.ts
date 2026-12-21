import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const encoder = new TextEncoder();
const reply = (ok: boolean, status = 200) =>
  Response.json({ ok }, { status, headers: { 'cache-control': 'no-store' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(false, 405);
  const secret = Deno.env.get('ILLDOIT_REWARD_TOKEN');
  if (!secret || secret.length < 32 || req.headers.get('x-reward-token') !== secret) return reply(false, 401);
  const data = await req.json().catch(() => null);
  const reward = data?.reward;
  if (typeof reward !== 'string' || !/^[a-f0-9-]{36}$/.test(reward)) return reply(false, 400);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  if (data.action === 'deliver') {
    const { data: ok, error } = await db.rpc('deliver_mytryp_reward', {
      p_reward: reward, p_code: data.code, p_rate: data.rate,
    });
    return reply(ok === true, error ? 503 : ok ? 200 : 409);
  }
  if (data.action !== 'match') return reply(false, 400);
  const { data: contacts, error } = await db.rpc('mytryp_reward_contacts', { p_reward: reward });
  if (error) return reply(false, 503);
  if (!contacts) return reply(false);
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  async function matches(field: 'phone' | 'email') {
    const proof = data[field];
    const value = contacts[field];
    if (!value || typeof proof !== 'string' || !/^[0-9a-f]{64}$/.test(proof)) return false;
    const bytes = Uint8Array.from(proof.match(/../g)!, (p: string) => parseInt(p, 16));
    return await crypto.subtle.verify('HMAC', key, bytes, encoder.encode([reward, field, value].join(':')));
  }
  const [email, phone] = await Promise.all([matches('email'), matches('phone')]);
  return reply(email || phone);
});
