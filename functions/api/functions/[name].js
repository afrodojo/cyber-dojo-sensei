import {
  errorResponse,
  handleOptions,
  isSuperAdminEmail,
  jsonResponse,
  sendResendEmail,
  verifySupabaseJwt,
} from '../../_lib/common.js';

const KNOWN_FUNCTIONS = new Set([
  'analyzeRelevantThreats',
  'autonomousGrantDiscovery',
  'autoPublishBlogToLinkedIn',
  'autoRemediateSecurityIssues',
  'calculateLeadScore',
  'createHubSpotDealFromWebinar',
  'createSentinelDeal',
  'engageLinkedInComments',
  'ensureMasterAdmin',
  'fetchAndCurateBulletins',
  'fetchBlogFeed',
  'fetchConferences',
  'fetchDefensePlatformCourses',
  'fetchSocialMetrics',
  'generateAIFollowUpSuggestions',
  'generateLeadReport',
  'generateNewsletter',
  'generateSocialPostsFromBlog',
  'getActivitySummary',
  'getGitHubCommits',
  'handleBriefingOutcome',
  'handleEmailFollowUpCreated',
  'handleLeadStatusChange',
  'ingestThreatIntelligence',
  'monitorSecurityViolations',
  'notifyGrantDiscovered',
  'notifySubscribersOnPublish',
  'personalizeContent',
  'postBlogToLinkedIn',
  'postCareerTransitionToLinkedIn',
  'postInstagramCyberTip',
  'postWeeklyLinkedInInsight',
  'processArticleSubmission',
  'readAndCategorizeSupportEmails',
  'receiveGrantAnnouncement',
  'registerForWorkshop',
  'rssFeed',
  'scanSecurityIssues',
  'sendFollowUpEmail',
  'sendLegislativeAlerts',
  'sendWeeklyLegislativeAlert',
  'sendWeeklyMemberDigest',
  'seoAnalysis',
  'submitTestimonial',
  'subscribeNewsletter',
  'syncBriefingOutcomesToCRM',
  'syncCalendarEvents',
  'syncContactToHubSpot',
  'syncEmailMetricsToCRM',
  'syncLeadsFromCRM',
  'syncWebinarRegistrantsToHubSpot',
  'websiteOptimizer',
]);

export async function onRequestOptions({ request, env }) {
  return handleOptions(request, env);
}

export async function onRequestGet({ request, env, params }) {
  const name = params?.name || '';
  if (!KNOWN_FUNCTIONS.has(name)) {
    return errorResponse(`Unknown function: ${name}`, 404, request, env);
  }
  return jsonResponse(
    {
      success: true,
      stub: true,
      function: name,
      data: [],
      message: `Cloudflare Pages Function stub for ${name}.`,
    },
    200,
    request,
    env
  );
}

export async function onRequestPost({ request, env, params }) {
  const name = params?.name || '';
  if (!KNOWN_FUNCTIONS.has(name)) {
    return errorResponse(`Unknown function: ${name}`, 404, request, env);
  }

  const payload = await request.json().catch(() => ({}));

  if (name === 'ensureMasterAdmin') {
    const { user } = await verifySupabaseJwt(request, env);
    if (!user) {
      return jsonResponse({ master_admin: false, promoted: false, role: 'anonymous' }, 200, request, env);
    }
    const role = user?.app_metadata?.role || user?.user_metadata?.role;
    const isAdmin = role === 'admin' || role === 'super_admin' || isSuperAdminEmail(user?.email);
    return jsonResponse(
      {
        master_admin: isAdmin,
        promoted: false,
        role: isAdmin ? 'admin' : role || 'user',
      },
      200,
      request,
      env
    );
  }

  if (name === 'getGitHubCommits') {
    try {
      const repo = payload?.repo || 'afrodojo/cyber-dojo-sensei';
      const ghRes = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=10`, {
        headers: {
          'User-Agent': 'cyber-dojo-sensei-cloudflare-pages',
          Accept: 'application/vnd.github+json',
        },
      });
      if (ghRes.ok) {
        const raw = await ghRes.json();
        const commits = Array.isArray(raw)
          ? raw.map((c) => ({
              sha: c.sha,
              message: c.commit?.message || '',
              author: c.commit?.author?.name || c.author?.login || 'Unknown',
              date: c.commit?.author?.date || '',
              url: c.html_url,
              avatarUrl: c.author?.avatar_url || null,
            }))
          : [];
        return jsonResponse({ success: true, repo, commits }, 200, request, env);
      }
    } catch {
      // Fallback to empty list cleanly
    }
    return jsonResponse({ success: true, repo: 'afrodojo/cyber-dojo-sensei', commits: [] }, 200, request, env);
  }

  if (name === 'sendFollowUpEmail' && payload?.to && payload?.subject) {
    const { user } = await verifySupabaseJwt(request, env);
    if (!user) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    const mailResult = await sendResendEmail(env, payload);
    return jsonResponse({ success: mailResult.ok, ...mailResult }, 200, request, env);
  }

  return jsonResponse(
    {
      success: true,
      stub: true,
      function: name,
      data: [],
      commits: [],
      issues: [],
      recommendations: [],
      message: `Cloudflare Pages Function stub for ${name}. See CLOUDFLARE_MIGRATION.md to wire D1/KV/R2/Resend.`,
    },
    200,
    request,
    env
  );
}
