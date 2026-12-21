import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, key);

Deno.serve(async (req) => {
  if (req.method !== 'POST' || req.headers.get('Authorization') !== `Bearer ${key}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  const { data: expired, error } = await supabase.rpc('wallet_expire_open_jobs');
  if (error) {
    console.error('Error settling expired jobs:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }
  return new Response(JSON.stringify({ message: 'Expired jobs settled', expired }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
});
