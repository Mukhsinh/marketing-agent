import express from 'express';
import { getDb, getCompanySettings } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { PLATFORM_META } from '../constants.js';
import { getTelegramStatus } from '../services/telegramService.js';
import { getScheduledJobCount } from '../services/schedulerService.js';
import { getApiConnectionStatus } from '../config/markdownConfig.js';
import { COMPANY_PROFILE } from '../config/companyProfile.js';

const router = express.Router();

router.get('/overview', requireAuth, (req, res) => {
  const db = getDb();

  const totals = db
    .prepare(`
      SELECT
        COALESCE(SUM(posts_count), 0) AS total_posts,
        COALESCE(SUM(impressions), 0) AS total_impressions,
        COALESCE(SUM(engagements), 0) AS total_engagements,
        COALESCE(SUM(cta_clicks), 0) AS total_cta_clicks,
        COALESCE(SUM(leads_generated), 0) AS total_leads_metric,
        COALESCE(SUM(conversions), 0) AS total_conversions
      FROM platform_analytics
    `)
    .get();

  const realPublishedPosts = db
    .prepare(`SELECT COUNT(*) AS c FROM platform_jobs WHERE status = 'published'`)
    .get().c;
  const leadsTotal = db.prepare('SELECT COUNT(*) AS c FROM leads').get().c;
  const leadsNew = db.prepare(`SELECT COUNT(*) AS c FROM leads WHERE status = 'New'`).get().c;
  const leadsClosed = db.prepare(`SELECT COUNT(*) AS c FROM leads WHERE status = 'Closed'`).get().c;

  const pendingApprovals = db
    .prepare(`SELECT COUNT(*) AS c FROM campaigns WHERE status = 'pending_approval'`)
    .get().c;
  const scheduledJobs = db
    .prepare(`SELECT COUNT(*) AS c FROM platform_jobs WHERE status = 'scheduled'`)
    .get().c;
  const publishedCampaigns = db
    .prepare(`SELECT COUNT(*) AS c FROM campaigns WHERE status IN ('published', 'partially_published')`)
    .get().c;

  const engagementRate =
    totals.total_impressions > 0
      ? Number(((totals.total_engagements / totals.total_impressions) * 100).toFixed(2))
      : 0;

  const conversionRate =
    leadsTotal > 0
      ? Number(((leadsClosed / leadsTotal) * 100).toFixed(2))
      : 0;

  const byPlatform = db
    .prepare(`
      SELECT
        p.platform,
        COALESCE(j.real_posts, p.posts_count, 0) AS posts,
        COALESCE(p.impressions, 0) AS impressions,
        COALESCE(p.engagements, 0) AS engagements,
        COALESCE(p.cta_clicks, 0) AS cta_clicks,
        COALESCE(l.real_leads, 0) AS leads,
        COALESCE(l.real_conversions, 0) AS conversions
      FROM (
        SELECT platform, SUM(posts_count) AS posts_count, SUM(impressions) AS impressions, SUM(engagements) AS engagements, SUM(cta_clicks) AS cta_clicks
        FROM platform_analytics GROUP BY platform
        UNION
        SELECT DISTINCT platform, 0, 0, 0, 0 FROM platform_jobs WHERE status = 'published' AND platform NOT IN (SELECT DISTINCT platform FROM platform_analytics)
        UNION
        SELECT DISTINCT platform, 0, 0, 0, 0 FROM leads WHERE platform NOT IN (SELECT DISTINCT platform FROM platform_analytics)
      ) p
      LEFT JOIN (
        SELECT platform, COUNT(*) AS real_posts FROM platform_jobs WHERE status = 'published' GROUP BY platform
      ) j ON j.platform = p.platform
      LEFT JOIN (
        SELECT platform, COUNT(*) AS real_leads, SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END) AS real_conversions FROM leads GROUP BY platform
      ) l ON l.platform = p.platform
      WHERE COALESCE(j.real_posts, p.posts_count, 0) > 0 OR COALESCE(l.real_leads, 0) > 0 OR COALESCE(p.impressions, 0) > 0
      ORDER BY posts DESC, leads DESC, impressions DESC
    `)
    .all()
    .map((row) => ({
      ...row,
      label: PLATFORM_META[row.platform]?.label || row.platform,
      color: PLATFORM_META[row.platform]?.color || '#3B82F6',
      engagementRate: row.impressions > 0 ? Number(((row.engagements / row.impressions) * 100).toFixed(2)) : 0,
    }));

  const dailyTrends = db
    .prepare(`
      SELECT
        metric_date AS date,
        SUM(posts_count) AS posts,
        SUM(impressions) AS impressions,
        SUM(engagements) AS engagements,
        SUM(cta_clicks) AS cta_clicks,
        SUM(leads_generated) AS leads
      FROM platform_analytics
      GROUP BY metric_date
      ORDER BY metric_date ASC
      LIMIT 30
    `)
    .all();

  const recentLogs = db
    .prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 12')
    .all();

  const company = getCompanySettings();
  return res.json({
    kpis: {
      totalPosts: realPublishedPosts,
      impressions: totals.total_impressions,
      engagements: totals.total_engagements,
      engagementRate,
      ctaClicks: totals.total_cta_clicks,
      newLeads: leadsNew,
      totalLeads: leadsTotal,
      closedLeads: leadsClosed,
      conversionRate,
      pendingApprovals,
      scheduledJobs,
      publishedCampaigns,
      activeMemoryJobs: getScheduledJobCount(),
    },
    isRealDataOnly: true,
    serverTimestamp: new Date().toISOString(),
    telegram: getTelegramStatus(),
    connectionStatus: getApiConnectionStatus(),
    companyProfile: company,
    byPlatform,
    dailyTrends,
    recentLogs,
  });
});

export default router;

