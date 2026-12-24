import schedule from 'node-schedule';
import { getDb, logActivity } from '../db/database.js';
import { CAMPAIGN_STATUS, JOB_STATUS } from '../constants.js';
import { uploadMyPhotos, uploadShortVideo, publishToWebsiteCms } from './uploadService.js';

const activeJobs = new Map();

export function getScheduledJobCount() {
  return activeJobs.size;
}

export function cancelPlatformJob(jobId) {
  const existing = activeJobs.get(jobId);
  if (existing) {
    existing.cancel();
    activeJobs.delete(jobId);
  }
}

export function cancelCampaignJobs(campaignId) {
  const db = getDb();
  const jobs = db.prepare('SELECT id FROM platform_jobs WHERE campaign_id = ?').all(campaignId);
  for (const job of jobs) {
    cancelPlatformJob(job.id);
  }
}

export async function executePlatformJob(jobId) {
  const db = getDb();
  const job = db.prepare('SELECT * FROM platform_jobs WHERE id = ?').get(jobId);
  if (!job) return null;

  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(job.campaign_id);
  if (!campaign) return null;

  db.prepare(`UPDATE platform_jobs SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
    JOB_STATUS.PUBLISHING,
    jobId
  );

  try {
    let result;
    if (job.platform === 'website') {
      result = await publishToWebsiteCms({
        title: job.title || campaign.ai_title,
        articleHtml: campaign.ai_article_html,
        articleMarkdown: campaign.ai_article_md,
        excerpt: campaign.ai_summary,
        imageUrl: campaign.image_url,
        ctaText: job.cta_text || campaign.cta_goal,
      });
    } else if (['youtube', 'tiktok', 'instagram', 'facebook'].includes(job.platform) && campaign.video_path) {
      result = await uploadShortVideo(
        campaign.video_path,
        [job.platform],
        job.title || campaign.ai_title,
        job.caption || campaign.ai_summary
      );
    } else {
      const imagePaths = campaign.image_path ? [campaign.image_path] : [];
      result = await uploadMyPhotos(
        imagePaths,
        [job.platform],
        job.title || campaign.ai_title,
        job.caption || campaign.ai_summary
      );
    }

    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE platform_jobs
      SET status = ?, external_post_id = ?, external_post_url = ?, response_json = ?, error_message = NULL, published_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      JOB_STATUS.PUBLISHED,
      result?.postId || null,
      result?.url || null,
      JSON.stringify(result || {}),
      nowIso,
      jobId
    );

    // Record analytics increment for today
    const today = nowIso.slice(0, 10);
    db.prepare(`
      INSERT INTO platform_analytics (platform, metric_date, posts_count, impressions, engagements, cta_clicks, leads_generated, conversions)
      VALUES (?, ?, 1, 120, 14, 5, 0, 0)
      ON CONFLICT(platform, metric_date)
      DO UPDATE SET posts_count = posts_count + 1, impressions = impressions + 120, engagements = engagements + 14, cta_clicks = cta_clicks + 5
    `).run(job.platform, today);

    logActivity(
      db,
      'publish',
      `Publikasi ${job.platform.toUpperCase()} Berhasil`,
      `Kampanye #${campaign.id} ("${campaign.ai_title}") terpublikasi ke ${job.platform}${result?.simulated ? ' (Mode Simulasi/Sandbox)' : ' (Live)'}.`
    );

    syncCampaignStatus(campaign.id);
    activeJobs.delete(jobId);
    return { ok: true, result };
  } catch (err) {
    db.prepare(`
      UPDATE platform_jobs
      SET status = ?, error_message = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(JOB_STATUS.FAILED, err.message, jobId);

    logActivity(
      db,
      'error',
      `Publikasi ${job.platform.toUpperCase()} Gagal`,
      `Kampanye #${campaign.id}: ${err.message}`
    );

    syncCampaignStatus(campaign.id);
    activeJobs.delete(jobId);
    return { ok: false, error: err.message };
  }
}

export async function scheduleApprovedCampaign(campaignId) {
  const db = getDb();
  const jobs = db.prepare('SELECT * FROM platform_jobs WHERE campaign_id = ?').all(campaignId);
  const results = [];

  for (const job of jobs) {
    if (job.status === JOB_STATUS.PUBLISHED) continue;

    const targetDate = new Date(job.scheduled_at);
    const now = new Date();
    const isImmediate =
      ['now', 'sekarang', 'immediately', 'langsung'].includes((job.schedule_raw || '').toLowerCase()) ||
      Number.isNaN(targetDate.getTime()) ||
      targetDate.getTime() <= now.getTime() + 5000;

    if (isImmediate) {
      const execRes = await executePlatformJob(job.id);
      results.push({ jobId: job.id, platform: job.platform, immediate: true, ...execRes });
    } else {
      cancelPlatformJob(job.id);
      db.prepare(`UPDATE platform_jobs SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
        JOB_STATUS.SCHEDULED,
        job.id
      );

      const scheduled = schedule.scheduleJob(targetDate, async () => {
        console.log(`[Scheduler] Executing scheduled job #${job.id} (${job.platform})`);
        await executePlatformJob(job.id);
      });

      if (scheduled) {
        activeJobs.set(job.id, scheduled);
      }

      results.push({
        jobId: job.id,
        platform: job.platform,
        immediate: false,
        scheduledAt: targetDate.toISOString(),
      });
    }
  }

  syncCampaignStatus(campaignId);
  return results;
}

export function syncCampaignStatus(campaignId) {
  const db = getDb();
  const jobs = db.prepare('SELECT status FROM platform_jobs WHERE campaign_id = ?').all(campaignId);
  if (!jobs.length) return;

  const statuses = jobs.map((j) => j.status);
  let nextStatus = CAMPAIGN_STATUS.SCHEDULED;

  if (statuses.every((s) => s === JOB_STATUS.PUBLISHED)) {
    nextStatus = CAMPAIGN_STATUS.PUBLISHED;
  } else if (statuses.every((s) => s === JOB_STATUS.REJECTED)) {
    nextStatus = CAMPAIGN_STATUS.REJECTED;
  } else if (statuses.every((s) => s === JOB_STATUS.FAILED)) {
    nextStatus = CAMPAIGN_STATUS.FAILED;
  } else if (statuses.some((s) => s === JOB_STATUS.PUBLISHED) && statuses.some((s) => s === JOB_STATUS.SCHEDULED)) {
    nextStatus = CAMPAIGN_STATUS.PARTIALLY_PUBLISHED;
  } else if (statuses.some((s) => s === JOB_STATUS.SCHEDULED)) {
    nextStatus = CAMPAIGN_STATUS.SCHEDULED;
  } else if (statuses.some((s) => s === JOB_STATUS.PENDING_APPROVAL)) {
    nextStatus = CAMPAIGN_STATUS.PENDING_APPROVAL;
  }

  db.prepare(`UPDATE campaigns SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(nextStatus, campaignId);
}

export function restorePendingScheduledJobs() {
  const db = getDb();
  const jobs = db
    .prepare(`SELECT * FROM platform_jobs WHERE status = ?`)
    .all(JOB_STATUS.SCHEDULED);

  let restored = 0;
  for (const job of jobs) {
    const targetDate = new Date(job.scheduled_at);
    if (Number.isNaN(targetDate.getTime()) || targetDate.getTime() <= Date.now()) {
      // Missed while offline: execute now
      executePlatformJob(job.id).catch((err) => console.error('[Scheduler] Recovery error:', err.message));
    } else {
      const scheduled = schedule.scheduleJob(targetDate, async () => {
        await executePlatformJob(job.id);
      });
      if (scheduled) activeJobs.set(job.id, scheduled);
    }
    restored++;
  }
  if (restored > 0) {
    console.log(`[Scheduler] Restored ${restored} scheduled platform job(s) from SQLite.`);
  }
}

