import { supabase } from './supabaseClient';
import { getUserRole, isSuperAdmin } from './authRoles';

async function getAccessToken() {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

async function getSessionUser() {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data?.session?.user) return null;
    return data.session.user;
  } catch {
    return null;
  }
}

function normalizeUser(rawUser) {
  if (!rawUser) return null;
  const admin = isSuperAdmin(rawUser);
  const role = admin ? 'admin' : getUserRole(rawUser);
  return {
    ...rawUser,
    full_name:
      rawUser.user_metadata?.full_name ||
      rawUser.full_name ||
      rawUser.email?.split('@')[0] ||
      'Member',
    role,
    created_date: rawUser.created_at || rawUser.created_date || null,
  };
}

async function authHeaders(extra = {}) {
  const token = await getAccessToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function fetchJsonSafe(url, options = {}) {
  try {
    const res = await fetch(url, options);
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const text = await res.text();
    if (!text) return { ok: true, status: res.status, data: null };
    try {
      return { ok: true, status: res.status, data: JSON.parse(text) };
    } catch {
      return { ok: false, status: res.status, data: null };
    }
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

function createEntityProxy(entityName) {
  const baseUrl = `/api/entities/${encodeURIComponent(entityName)}`;

  const list = async (sort = '-created_date', limit = 100) => {
    const params = new URLSearchParams();
    if (sort) params.set('sort', String(sort));
    if (limit !== undefined && limit !== null) params.set('limit', String(limit));
    const qs = params.toString();
    const { ok, data } = await fetchJsonSafe(`${baseUrl}${qs ? `?${qs}` : ''}`, {
      headers: await authHeaders(),
    });
    if (!ok) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    return [];
  };

  const filter = async (criteria = {}, sort = '-created_date', limit = 100) => {
    const rows = await list(sort, limit);
    if (!criteria || typeof criteria !== 'object' || Object.keys(criteria).length === 0) {
      return rows;
    }
    return rows.filter((row) =>
      Object.entries(criteria).every(([k, v]) => {
        if (v === undefined) return true;
        return row?.[k] === v;
      })
    );
  };

  const get = async (id) => {
    if (!id) return null;
    const rows = await list();
    return rows.find((r) => r?.id === id) || null;
  };

  const create = async (payload = {}) => {
    const { ok, data } = await fetchJsonSafe(baseUrl, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(payload),
    });
    if (!ok || !data) {
      return { id: crypto.randomUUID?.() || String(Date.now()), ...payload };
    }
    return data;
  };

  const update = async (id, payload = {}) => {
    const { ok, data } = await fetchJsonSafe(`${baseUrl}?id=${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: await authHeaders(),
      body: JSON.stringify({ id, ...payload }),
    });
    return ok && data ? data : { id, ...payload };
  };

  const bulkUpdate = async (updates = []) => {
    if (!Array.isArray(updates)) return [];
    return Promise.all(
      updates.map((u) => update(u.id, u.data || u))
    );
  };

  const remove = async (id) => {
    const { ok, data } = await fetchJsonSafe(`${baseUrl}?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: await authHeaders(),
    });
    return ok && data ? data : { deleted: true, id };
  };

  const entityObj = {
    list,
    filter,
    get,
    create,
    update,
    bulkUpdate,
    delete: remove,
    subscribe: () => () => {},
  };

  if (entityName === 'User') {
    entityObj.me = () => apiClient.auth.me();
  }

  return entityObj;
}

const entityCache = new Map();

export const entities = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (!entityCache.has(prop)) {
        entityCache.set(prop, createEntityProxy(prop));
      }
      return entityCache.get(prop);
    },
  }
);

async function invokeFunction(name, payload = {}) {
  const { ok, status, data } = await fetchJsonSafe(
    `/api/functions/${encodeURIComponent(name)}`,
    {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(payload ?? {}),
    }
  );
  if (!ok || !data) {
    return { success: false, status, data: [] };
  }
  if (typeof data === 'object' && !Array.isArray(data)) {
    return { ...data, data };
  }
  return { success: true, data };
}

export const Core = {
  SendEmail: (payload) => invokeFunction('sendFollowUpEmail', payload),
  InvokeLLM: (payload) => invokeFunction('invokeLLM', payload),
  UploadFile: async ({ file } = {}) => ({
    file_url: file?.name ? `pending-upload://${file.name}` : '',
    success: false,
  }),
};

export const SendEmail = Core.SendEmail;
export const InvokeLLM = Core.InvokeLLM;
export const UploadFile = Core.UploadFile;

export const apiClient = {
  auth: {
    async isAuthenticated() {
      const user = await getSessionUser();
      return Boolean(user);
    },
    async me() {
      const user = await getSessionUser();
      if (!user) {
        const err = new Error('Not authenticated');
        err.status = 401;
        throw err;
      }
      return normalizeUser(user);
    },
    async updateMe(updates = {}) {
      if (!supabase) throw new Error('Supabase auth is not configured');
      const { data, error } = await supabase.auth.updateUser({ data: updates });
      if (error) throw error;
      return normalizeUser(data.user);
    },
    async logout(redirectUrl) {
      try {
        await supabase?.auth.signOut();
      } catch {
        // Ignore signOut errors when clearing local state
      }
      if (typeof window !== 'undefined' && typeof redirectUrl === 'string' && redirectUrl) {
        window.location.href = redirectUrl;
      }
    },
    redirectToLogin(returnTo) {
      if (typeof window === 'undefined') return;
      const target =
        typeof returnTo === 'string' && returnTo && !returnTo.includes('/SignIn')
          ? `/SignIn?returnTo=${encodeURIComponent(returnTo)}`
          : '/SignIn';
      window.location.href = target;
    },
  },
  entities,
  functions: {
    invoke: invokeFunction,
  },
  integrations: {
    Core,
  },
  agents: {
    async getConversation(conversationId) {
      return { id: conversationId || 'local-conv', messages: [] };
    },
    async createConversation({ agent_name = 'assistant', metadata = {} } = {}) {
      return {
        id: crypto.randomUUID?.() || `conv-${Date.now()}`,
        agent_name,
        metadata,
        messages: [],
      };
    },
    async updateConversation(conversationId, patch = {}) {
      return { id: conversationId, ...patch };
    },
    async addMessage(conversation, message) {
      return { ...conversation, messages: [...(conversation?.messages || []), message] };
    },
    subscribeToConversation() {
      return () => {};
    },
    getWhatsAppConnectURL() {
      return '';
    },
  },
  appLogs: {
    async logUserInApp() {
      return { ok: true };
    },
  },
};

// Direct entity exports for legacy callers
export const User = entities.User;
export const BlogPost = entities.BlogPost;
export const CaseStudy = entities.CaseStudy;
export const Lead = entities.Lead;
export const Testimonial = entities.Testimonial;
export const Webinar = entities.Webinar;
export const SecurityAssessment = entities.SecurityAssessment;
export const SecurityMetric = entities.SecurityMetric;
export const ResourceDownload = entities.ResourceDownload;
export const ExecutiveBriefing = entities.ExecutiveBriefing;
export const Referral = entities.Referral;
export const SecurityViolationLog = entities.SecurityViolationLog;

// Direct function helpers for legacy callers
export const callFunction = (name) => (payload = {}) => invokeFunction(name, payload);
export const ensureMasterAdmin = callFunction('ensureMasterAdmin');
export const processArticleSubmission = callFunction('processArticleSubmission');
export const getGitHubCommits = callFunction('getGitHubCommits');
export const fetchSocialMetrics = callFunction('fetchSocialMetrics');
export const subscribeNewsletter = callFunction('subscribeNewsletter');
export const submitTestimonial = callFunction('submitTestimonial');
export const generateSocialPostsFromBlog = callFunction('generateSocialPostsFromBlog');
export const postBlogToLinkedIn = callFunction('postBlogToLinkedIn');
export const fetchConferences = callFunction('fetchConferences');
export const fetchBlogFeed = callFunction('fetchBlogFeed');
export const engageLinkedInComments = callFunction('engageLinkedInComments');
export const postCareerTransitionToLinkedIn = callFunction('postCareerTransitionToLinkedIn');

export default apiClient;
