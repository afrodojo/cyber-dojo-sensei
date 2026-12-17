import { handleOptions, jsonResponse } from '../_lib/common.js';

export async function onRequestOptions({ request, env }) {
  return handleOptions(request, env);
}

export async function onRequestGet({ request, env }) {
  return jsonResponse(
    {
      ok: true,
      service: 'cyber-dojo-sensei',
      runtime: 'cloudflare-pages',
      bindings: {
        db: Boolean(env?.DB),
        kv: Boolean(env?.KV),
        r2: Boolean(env?.R2),
        supabase: Boolean(env?.SUPABASE_URL || env?.VITE_SUPABASE_URL),
        resend: Boolean(env?.RESEND_API_KEY),
      },
      timestamp: new Date().toISOString(),
    },
    200,
    request,
    env
  );
}
