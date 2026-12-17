const DEFAULT_ALLOWED_ORIGINS = [
  'https://cyberdojosensei.eds-360.com',
  'https://phdsensei.eds-360.com',
  'https://emergingdefensesolutions.com',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3000',
];

export const SUPER_ADMIN_DOMAINS = ['eds-360.com', 'emergingdefensesolutions.com'];

export function isSuperAdminEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const domain = email.trim().toLowerCase().split('@')[1];
  return Boolean(domain && SUPER_ADMIN_DOMAINS.includes(domain));
}

export function getCorsHeaders(request, env) {
  const origin = request?.headers?.get('Origin') || '';
  const configured = (env?.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const allowed = configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
  const allowOrigin =
    origin && (allowed.includes(origin) || origin.endsWith('.eds-360.com') || origin.endsWith('.pages.dev'))
      ? origin
      : '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, apikey',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

export function handleOptions(request, env) {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(request, env),
  });
}

export function jsonResponse(data, status = 200, request = null, env = null, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...getCorsHeaders(request, env),
      ...extraHeaders,
    },
  });
}

export function errorResponse(message, status = 400, request = null, env = null) {
  return jsonResponse({ error: message, success: false }, status, request, env);
}

export function getBearerToken(request) {
  const authHeader = request?.headers?.get('Authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

/**
 * Verifies a Supabase access token against Supabase Auth `/auth/v1/user`.
 * Returns `{ user, error }`.
 */
export async function verifySupabaseJwt(request, env) {
  const token = getBearerToken(request);
  if (!token) {
    return { user: null, error: 'Missing Bearer token' };
  }

  const supabaseUrl = (env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseKey = env?.SUPABASE_ANON_KEY || env?.VITE_SUPABASE_ANON_KEY || env?.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!supabaseUrl || !supabaseKey) {
    return { user: null, error: 'Supabase environment variables not configured' };
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseKey,
      },
    });
    if (!res.ok) {
      return { user: null, error: `Invalid or expired token (${res.status})` };
    }
    const user = await res.json();
    return { user, error: null };
  } catch (err) {
    return { user: null, error: err?.message || 'JWT verification failed' };
  }
}

/**
 * Sends a transactional email via Resend REST API.
 */
export async function sendResendEmail(env, { to, subject, html, text, from, replyTo }) {
  const apiKey = env?.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, skipped: true, reason: 'RESEND_API_KEY not configured' };
  }

  const sender = from || env?.RESEND_FROM_EMAIL || 'Cyber Dojo Sensei <noreply@eds-360.com>';
  const payload = {
    from: sender,
    to: Array.isArray(to) ? to : [to],
    subject,
    ...(html ? { html } : {}),
    ...(text ? { text } : {}),
    ...(replyTo ? { reply_to: replyTo } : {}),
  };

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: errText || 'Resend API request failed' };
  }

  const data = await res.json().catch(() => ({}));
  return { ok: true, data };
}
