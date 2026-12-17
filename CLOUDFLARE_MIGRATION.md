# Cloudflare Infrastructure Migration Guide

This document inventories all legacy Base44 artifacts removed from `cyber-dojo-sensei` and maps them to Cloudflare-native services (Pages Functions, D1, R2, KV, Cron Triggers), Supabase Auth, and Resend.

## 1. Architecture Mapping

| Legacy Base44 Layer | Target Replacement |
| :--- | :--- |
| `@base44/sdk` Auth & `base44.auth.*` | Supabase Auth (`@supabase/supabase-js`) + domain/role checks (`src/lib/authRoles.js`) |
| `base44.entities.*` (`42` JSONC schemas) | Cloudflare Pages Functions (`/api/entities/[entity]`) backed by **Cloudflare D1** (`DB`) |
| `base44.functions.invoke(...)` (`52` Deno functions) | Cloudflare Pages Functions (`/api/functions/[name]`) |
| `base44.integrations.Core.SendEmail` / `gmail` connector | **Resend** REST API (`functions/_lib/common.js` -> `sendResendEmail`) |
| `base44.integrations.Core.UploadFile` / file storage | **Cloudflare R2** (`R2`) or Supabase Storage |
| `base44.agents.*` (`9` agent definitions) | Cloudflare Workers AI / external LLM Gateway (`api.eds-360.com`) + D1 `AgentConversation` |
| `base44/workflows/*` (`24` scheduled/event workflows) | **Cloudflare Cron Triggers** + Queues / D1 triggers |
| Caching / rate limiting / OAuth state | **Cloudflare KV** (`KV`) |

---

## 2. Legacy Entities Inventory (`42` -> Cloudflare D1 `DB`)

All 42 entity schemas previously under `base44/entities/*.jsonc` map to D1 tables (with `id TEXT PRIMARY KEY`, `data TEXT NOT NULL`, `created_date TEXT`, `updated_date TEXT` or normalized columns):

1. `AgentConversation`
2. `AIFollowUpSuggestion`
3. `AnalyticsEvent`
4. `ArticleSubmission`
5. `BlogFeedItem`
6. `BlogPost`
7. `CaseStudy`
8. `ClientLogo`
9. `Conference`
10. `Course`
11. `CRMConfig`
12. `CRMFieldMapping`
13. `CRMSyncLog`
14. `CyberBulletin`
15. `EmailFollowUp`
16. `ExecutiveBriefing`
17. `Lead`
18. `LeadReport`
19. `LeadScore`
20. `LegislativeAlertSubscriber`
21. `LinkedInEngagement`
22. `OpportunityData`
23. `Partner`
24. `PhDGrant`
25. `Referral`
26. `ResearchFundingInquiry`
27. `ResourceDownload`
28. `SecurityAssessment`
29. `SecurityMetric`
30. `SecurityViolationLog`
31. `SocialPost`
32. `SpeakingEngagement`
33. `Subscriber`
34. `SupportInquiry`
35. `Testimonial`
36. `ThreatIntelligence`
37. `User` (backed primarily by Supabase `auth.users` + optional D1/Postgres profile)
38. `UserPreference`
39. `Webinar`
40. `WebinarRegistration`
41. `Workshop`
42. `WorkshopRegistration`

---

## 3. Legacy Functions Inventory (`52` -> Cloudflare Pages Functions / Workers)

Currently handled via the safe dispatcher at `functions/api/functions/[name].js`:

| Category | Legacy Functions | Target Binding / Integration |
| :--- | :--- | :--- |
| **Auth / Admin** | `ensureMasterAdmin` | Supabase JWT + `SUPER_ADMIN_DOMAINS` (`@eds-360.com`, `@emergingdefensesolutions.com`) |
| **Email & Alerts (Resend)** | `sendFollowUpEmail`, `sendLegislativeAlerts`, `sendWeeklyLegislativeAlert`, `sendWeeklyMemberDigest`, `subscribeNewsletter`, `notifyGrantDiscovered`, `notifySubscribersOnPublish`, `registerForWorkshop`, `submitTestimonial`, `handleEmailFollowUpCreated`, `readAndCategorizeSupportEmails` | Resend (`RESEND_API_KEY`) + D1 (`DB`) |
| **Content & Feeds** | `fetchAndCurateBulletins`, `fetchBlogFeed`, `fetchConferences`, `fetchDefensePlatformCourses`, `getGitHubCommits`, `personalizeContent`, `processArticleSubmission`, `rssFeed`, `seoAnalysis`, `websiteOptimizer` | Cloudflare `fetch()` + KV cache + D1 (`DB`) + R2 (`R2`) |
| **AI & Intelligence** | `analyzeRelevantThreats`, `autonomousGrantDiscovery`, `calculateLeadScore`, `generateAIFollowUpSuggestions`, `generateLeadReport`, `generateNewsletter`, `generateSocialPostsFromBlog`, `ingestThreatIntelligence`, `receiveGrantAnnouncement` | Workers AI / LLM API + D1 (`DB`) |
| **CRM & Social Connectors** | `autoPublishBlogToLinkedIn`, `createHubSpotDealFromWebinar`, `createSentinelDeal`, `engageLinkedInComments`, `fetchSocialMetrics`, `handleBriefingOutcome`, `handleLeadStatusChange`, `postBlogToLinkedIn`, `postCareerTransitionToLinkedIn`, `postInstagramCyberTip`, `postWeeklyLinkedInInsight`, `syncBriefingOutcomesToCRM`, `syncCalendarEvents`, `syncContactToHubSpot`, `syncEmailMetricsToCRM`, `syncLeadsFromCRM`, `syncWebinarRegistrantsToHubSpot` | Secrets (`HUBSPOT_API_KEY`, `SALESFORCE_*`, `LINKEDIN_*`, `INSTAGRAM_*`) + KV + D1 (`DB`) |
| **Security & Monitoring** | `autoRemediateSecurityIssues`, `getActivitySummary`, `monitorSecurityViolations`, `scanSecurityIssues` | D1 (`DB`) + KV rate limits + Observability |

---

## 4. Legacy Agents (`9`) & Connectors (`3`)

- **Agents (`9`):** `bulletin_curator`, `content_strategist`, `live_chat_support`, `newsletter_writer`, `security_compliance_monitor`, `security_monitor`, `social_media_manager`, `strategic_planner`, `website_optimizer` -> Migrate to Cloudflare Workers AI / external agent API backed by D1 `AgentConversation`.
- **Connectors (`3`):** `gmail` -> **Resend**; `linkedin` & `instagram` -> OAuth token storage in **KV** + scheduled Workers.

---

## 5. Legacy Workflows (`24` -> Cloudflare Cron Triggers & Event Hooks)

- **Daily Cron (`0 6 * * *`):**
  - `Daily CRM Lead Pull - HubSpot`
  - `Daily CRM Lead Pull - Salesforce`
  - `Daily Instagram Cyber Tip`
  - `Daily PhD Grant Discovery Agent`
- **Weekly Cron (`0 8 * * 1`):**
  - `Weekly Bulletin Refresh`
  - `Weekly Lead Re-scoring`
  - `Weekly Legislative Alert Digest` (and duplicate `69ce56b86697681edef12926`)
  - `Weekly LinkedIn Security Insight`
  - `Weekly Member Digest Email`
- **Periodic Cron (`0 */6 * * *`):**
  - `Auto-Engage LinkedIn Comments`
  - `Auto-Refresh Blog Feed`
  - `Auto-Refresh Conferences`
  - `Refresh Social Media Metrics`
- **Event-Driven (Pages Function / D1 Mutation Hooks):**
  - `Auto-Generate Social Posts on Publish`
  - `Auto-Share Blog Post to LinkedIn`
  - `Auto-score Lead on Update`
  - `Generate AI Suggestions on Email Send`
  - `Notify Subscribers on Blog Publish`
  - `PhD Grant Discovery Email Notification`
  - `Post Blog to LinkedIn`
  - `Sync Email Follow-up to CRM`
  - `Sync Executive Briefing Outcome to CRM`
  - `Sync Lead Status to CRM`

---

## 6. Environment Variables & Secrets

### Frontend (Vite / Cloudflare Pages build & runtime)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

### Backend (Cloudflare Pages Secrets / Environment)
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL` (optional, defaults to `Cyber Dojo Sensei <noreply@eds-360.com>`)
- `ALLOWED_ORIGINS` (optional comma-separated CORS allowlist)
