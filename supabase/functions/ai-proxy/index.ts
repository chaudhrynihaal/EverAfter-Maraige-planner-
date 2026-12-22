// Holds the real OpenRouter key server-side (as the OPENROUTER_API_KEY
// secret — never in the app bundle) and enforces both a per-wedding and a
// global daily cap, via public.check_and_increment_ai_usage (see
// supabase/ai_proxy.sql). This is the fix for the client-embedded
// EXPO_PUBLIC_OPENROUTER_API_KEY it replaces: that key shipped in every
// build with no limit at all, so anyone who extracted it from the compiled
// app could run unlimited billed requests.
//
// Only the app's "no user-supplied key" path calls this — a key pasted into
// Settings still goes straight to OpenRouter with the user's own key/bill.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const PER_WEDDING_DAILY_CAP = 30;
const GLOBAL_DAILY_CAP = 2000;
// Deliberately fixed here, not client-supplied — a caller shouldn't be able
// to ask this proxy to run a pricier model than the one this cap was sized
// for.
const MODEL = 'openai/gpt-4o-mini';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY')!;

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: { systemPrompt?: string; userMessage?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  const { systemPrompt, userMessage } = body;
  if (!systemPrompt || !userMessage) {
    return json({ error: 'systemPrompt and userMessage are required' }, 400);
  }

  // Same pair the app sends Supabase for RLS — proves this is a real,
  // already-claimed wedding, not just an invented string, since claiming
  // one requires calling register_wedding_secret first (see
  // wedding_secrets.sql).
  const weddingId = req.headers.get('x-wedding-id');
  const weddingSecret = req.headers.get('x-wedding-secret');
  if (!weddingId || !weddingSecret) {
    return json({ error: 'Missing wedding identity' }, 401);
  }

  const { data: wedding } = await admin
    .from('weddings')
    .select('wedding_id')
    .eq('wedding_id', weddingId)
    .eq('secret', weddingSecret)
    .maybeSingle();
  if (!wedding) {
    return json({ error: 'Invalid wedding credentials' }, 401);
  }

  const { data: allowed, error: rpcError } = await admin.rpc('check_and_increment_ai_usage', {
    p_wedding_id: weddingId,
    p_per_wedding_cap: PER_WEDDING_DAILY_CAP,
    p_global_cap: GLOBAL_DAILY_CAP,
  });
  if (rpcError) return json({ error: 'Rate limit check failed' }, 500);
  if (!allowed) return json({ error: 'Daily AI limit reached — try again tomorrow.' }, 429);

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${OPENROUTER_API_KEY}`,
        'HTTP-Referer': 'https://everafter.app',
        'X-Title': 'The Wedding Journal',
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      }),
    });
    if (!res.ok) return json({ error: 'Upstream AI request failed' }, 502);
    const upstream = await res.json();
    const content = upstream.choices?.[0]?.message?.content;
    if (typeof content !== 'string') return json({ error: 'No content in AI response' }, 502);
    return json({ content });
  } catch {
    return json({ error: 'Upstream AI request failed' }, 502);
  }
});
