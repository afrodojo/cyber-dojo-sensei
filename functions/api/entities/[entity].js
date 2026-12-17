import {
  errorResponse,
  handleOptions,
  isSuperAdminEmail,
  jsonResponse,
  verifySupabaseJwt,
} from '../../_lib/common.js';

const ALLOWED_ENTITIES = new Set([
  'AgentConversation',
  'AIFollowUpSuggestion',
  'AnalyticsEvent',
  'ArticleSubmission',
  'BlogFeedItem',
  'BlogPost',
  'CaseStudy',
  'ClientLogo',
  'Conference',
  'Course',
  'CRMConfig',
  'CRMFieldMapping',
  'CRMSyncLog',
  'CyberBulletin',
  'EmailFollowUp',
  'ExecutiveBriefing',
  'Lead',
  'LeadReport',
  'LeadScore',
  'LegislativeAlertSubscriber',
  'LinkedInEngagement',
  'OpportunityData',
  'Partner',
  'PhDGrant',
  'Referral',
  'ResearchFundingInquiry',
  'ResourceDownload',
  'SecurityAssessment',
  'SecurityMetric',
  'SecurityViolationLog',
  'SocialPost',
  'SpeakingEngagement',
  'Subscriber',
  'SupportInquiry',
  'Testimonial',
  'ThreatIntelligence',
  'User',
  'UserPreference',
  'Webinar',
  'WebinarRegistration',
  'Workshop',
  'WorkshopRegistration',
]);

function normalizeEntityName(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9_]/g, '');
}

function parseRow(row) {
  if (!row) return row;
  if (typeof row.data === 'string') {
    try {
      const parsed = JSON.parse(row.data);
      return {
        id: row.id,
        created_date: row.created_date,
        updated_date: row.updated_date,
        ...parsed,
      };
    } catch {
      return row;
    }
  }
  return row;
}

export async function onRequestOptions({ request, env }) {
  return handleOptions(request, env);
}

export async function onRequestGet({ request, env, params }) {
  const entity = normalizeEntityName(params?.entity);
  if (!ALLOWED_ENTITIES.has(entity)) {
    return errorResponse(`Unknown entity: ${entity || 'none'}`, 404, request, env);
  }

  // Return [] cleanly when D1 is unbound so public pages render safely
  if (!env?.DB) {
    return jsonResponse([], 200, request, env);
  }

  const url = new URL(request.url);
  const limitParam = parseInt(url.searchParams.get('limit') || '100', 10);
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 500) : 100;
  const sort = url.searchParams.get('sort') || '-created_date';
  const orderDir = sort.startsWith('-') ? 'DESC' : 'ASC';

  try {
    const stmt = env.DB.prepare(
      `SELECT id, data, created_date, updated_date FROM "${entity}" ORDER BY created_date ${orderDir} LIMIT ?`
    ).bind(limit);
    const result = await stmt.all();
    const rows = Array.isArray(result?.results) ? result.results.map(parseRow) : [];
    return jsonResponse(rows, 200, request, env);
  } catch {
    return jsonResponse([], 200, request, env);
  }
}

async function requireAuthOrAdmin(request, env) {
  const { user, error } = await verifySupabaseJwt(request, env);
  if (error || !user) {
    return { user: null, error: error || 'Unauthorized' };
  }
  const role = user?.app_metadata?.role || user?.user_metadata?.role;
  const isAdmin = role === 'admin' || role === 'super_admin' || isSuperAdminEmail(user?.email);
  return { user, isAdmin, error: null };
}

export async function onRequestPost({ request, env, params }) {
  const entity = normalizeEntityName(params?.entity);
  if (!ALLOWED_ENTITIES.has(entity)) {
    return errorResponse(`Unknown entity: ${entity || 'none'}`, 404, request, env);
  }

  const body = await request.json().catch(() => ({}));

  if (!env?.DB) {
    return jsonResponse(
      {
        id: crypto.randomUUID(),
        ...body,
        created_date: new Date().toISOString(),
        _persisted: false,
      },
      201,
      request,
      env
    );
  }

  const { user, error } = await requireAuthOrAdmin(request, env);
  if (error || !user) {
    return errorResponse(error || 'Unauthorized', 401, request, env);
  }

  try {
    const id = body.id || crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO "${entity}" (id, data, created_date, updated_date) VALUES (?, ?, ?, ?)`
    )
      .bind(id, JSON.stringify(body), now, now)
      .run();

    return jsonResponse({ id, ...body, created_date: now, updated_date: now }, 201, request, env);
  } catch (err) {
    return errorResponse(err?.message || 'Insert failed', 500, request, env);
  }
}

export async function onRequestPatch({ request, env, params }) {
  const entity = normalizeEntityName(params?.entity);
  if (!ALLOWED_ENTITIES.has(entity)) {
    return errorResponse(`Unknown entity: ${entity || 'none'}`, 404, request, env);
  }

  const { user, isAdmin, error } = await requireAuthOrAdmin(request, env);
  if (error || !user || !isAdmin) {
    return errorResponse(error || 'Forbidden', error ? 401 : 403, request, env);
  }

  const body = await request.json().catch(() => ({}));
  const url = new URL(request.url);
  const id = body.id || url.searchParams.get('id');

  if (!env?.DB) {
    return jsonResponse({ id, ...body, updated_date: new Date().toISOString(), _persisted: false }, 200, request, env);
  }

  try {
    const now = new Date().toISOString();
    const existing = await env.DB.prepare(`SELECT data FROM "${entity}" WHERE id = ?`).bind(id).first();
    const merged = { ...(existing?.data ? JSON.parse(existing.data) : {}), ...body };
    await env.DB.prepare(`UPDATE "${entity}" SET data = ?, updated_date = ? WHERE id = ?`)
      .bind(JSON.stringify(merged), now, id)
      .run();
    return jsonResponse({ id, ...merged, updated_date: now }, 200, request, env);
  } catch (err) {
    return errorResponse(err?.message || 'Update failed', 500, request, env);
  }
}

export async function onRequestDelete({ request, env, params }) {
  const entity = normalizeEntityName(params?.entity);
  if (!ALLOWED_ENTITIES.has(entity)) {
    return errorResponse(`Unknown entity: ${entity || 'none'}`, 404, request, env);
  }

  const { user, isAdmin, error } = await requireAuthOrAdmin(request, env);
  if (error || !user || !isAdmin) {
    return errorResponse(error || 'Forbidden', error ? 401 : 403, request, env);
  }

  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  if (!id) {
    return errorResponse('Missing id parameter', 400, request, env);
  }

  if (!env?.DB) {
    return jsonResponse({ deleted: true, id, _persisted: false }, 200, request, env);
  }

  try {
    await env.DB.prepare(`DELETE FROM "${entity}" WHERE id = ?`).bind(id).run();
    return jsonResponse({ deleted: true, id }, 200, request, env);
  } catch (err) {
    return errorResponse(err?.message || 'Delete failed', 500, request, env);
  }
}
