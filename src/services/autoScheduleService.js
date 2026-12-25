import schedule from 'node-schedule';
import { getDb, logActivity } from '../db/database.js';
import { CAMPAIGN_STATUS, JOB_STATUS } from '../constants.js';
import { runAiMarketResearch } from './researchAgentService.js';
import { generateCampaignContent } from './contentGenerator.js';
import { generateVisualAsset } from './imageGenerator.js';
import { generateShortVideo30s } from './videoGenerator.js';
import { uploadAssetToGoogleDrive } from './googleDriveService.js';
import { syncCampaignToSupabase, syncAutoScheduleToSupabase, syncAutoSchedulesFromSupabase } from './supabaseSyncService.js';
import { sendCampaignApprovalPreview } from './telegramService.js';
import { parseScheduleExpression } from './scheduleParser.js';

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
const PILLAR_ROTATION = ['unit_cost', 'remunerasi', 'manajemen_risiko', 'renstra', 'komplain', 'survei_kepuasan'];
const activeCronJobs = new Map();

export async function runAutoScheduleById(scheduleId, { budgetMs = IS_SERVERLESS ? 8000 : 60000 } = {}) {
  const deadline = Date.now() + budgetMs;
  const rem = () => Math.max(0, deadline - Date.now());

  const db = getDb();
  let row = db.prepare('SELECT * FROM auto_schedules WHERE id = ?').get(scheduleId);
  if (!row && IS_SERVERLESS) {
    await syncAutoSchedulesFromSupabase().catch(() => {});
    row = db.prepare('SELECT * FROM auto_schedules WHERE id = ?').get(scheduleId);
  }
  if (!row) throw new Error('Jadwal otomatis tidak ditemukan.');

  const pillar =
    row.pillar === 'rotate'
      ? PILLAR_ROTATION[Math.floor(Date.now() / 1000) % PILLAR_ROTATION.length]
      : row.pillar;

  let platforms = ['x', 'linkedin', 'instagram', 'website'];
  try {
    platforms = JSON.parse(row.platforms_json || '[]');
  } catch {
    // keep default
  }
  if (!platforms.length) platforms = ['x', 'linkedin', 'instagram', 'website'];

  // 1. Token-efficient AI Research (bounded by serverless budget)
  const research = await runAiMarketResearch({
    pillar,
    timeoutMs: Math.min(IS_SERVERLESS ? 2400 : 12000, Math.max(1200, rem() - 4500)),
  });

  // 2. Content Generation
  const generated = generateCampaignContent({
    topic: research.recommendedTopic,
    platforms,
    ctaGoal: research.cta,
    ctaUrl: 'https://www.akapro.id',
    pillar,
  });

  // 3. Selective Media Generation (Poster / Video / Both)
  let visual = null;
  let shortVideo = null;
  let gdrivePosterUrl = null;
  let gdriveVideoUrl = null;

  if (row.content_format === 'poster_only' || row.content_format === 'poster_and_video') {
    visual = await generateVisualAsset({
      topic: research.recommendedTopic,
      title: generated.aiGeneratedTitle,
      cta: generated.aiGeneratedCTA,
      aspectRatio: '2:3',
      platforms,
      pillar,
      timeoutMs: Math.min(IS_SERVERLESS ? 2800 : 25000, Math.max(1200, rem() - 3200)),
    });
  }

  if (row.content_format === 'video_only' || row.content_format === 'poster_and_video') {
    const vidBudget = Math.min(IS_SERVERLESS ? 3500 : 45000, rem() - 2500);
    if (!IS_SERVERLESS || vidBudget >= 2500) {
      try {
        shortVideo = await generateShortVideo30s({
          topic: research.recommendedTopic,
          title: generated.aiGeneratedTitle,
          pillar,
          customScript: research.videoScript30s,
          timeoutMs: Math.max(2500, vidBudget),
        });
      } catch (vidErr) {
        console.warn('[AutoSchedule] Video render skipped/timeout:', vidErr.message);
      }
    }
  }

  // Upload media to Google Drive in parallel within remaining budget
  const gdTimeout = Math.min(IS_SERVERLESS ? 2400 : 12000, Math.max(1200, rem() - 1800));
  const [gdPosterRes, gdVideoRes] = await Promise.allSettled([
    visual?.localPath ? uploadAssetToGoogleDrive(visual.localPath, 'image/png', gdTimeout) : Promise.resolve(null),
    shortVideo?.localPath ? uploadAssetToGoogleDrive(shortVideo.localPath, 'video/mp4', gdTimeout) : Promise.resolve(null),
  ]);
  if (gdPosterRes.status === 'fulfilled' && gdPosterRes.value?.uploaded && gdPosterRes.value?.url) {
    gdrivePosterUrl = gdPosterRes.value.url;
  }
  if (gdVideoRes.status === 'fulfilled' && gdVideoRes.value?.uploaded && gdVideoRes.value?.url) {
    gdriveVideoUrl = gdVideoRes.value.url;
  }

  // 4. Always save as PENDING_APPROVAL (Mandatory Human-in-the-Loop!)
  const info = db
    .prepare(`
      INSERT INTO campaigns (
        topic, cta_goal, cta_url, aspect_ratio, content_format,
        image_path, image_url, gdrive_poster_url,
        video_path, video_url, gdrive_video_url,
        video_script_json, research_sources_json,
        ai_title, ai_summary, ai_article_md, ai_article_html,
        platform_contents_json, status, created_by
      )
      VALUES (?, ?, ?, '2:3', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'auto_schedule')
    `)
    .run(
      research.recommendedTopic,
      generated.aiGeneratedCTA,
      'https://www.akapro.id',
      row.content_format,
      visual?.localPath || null,
      visual?.publicUrl || null,
      gdrivePosterUrl,
      shortVideo?.localPath || null,
      shortVideo?.publicUrl || null,
      gdriveVideoUrl,
      shortVideo ? JSON.stringify(shortVideo.script) : null,
      JSON.stringify(research.sources || []),
      generated.aiGeneratedTitle,
      generated.aiGeneratedSummary,
      generated.websiteArticle.markdown,
      generated.websiteArticle.html,
      JSON.stringify(generated.platformContents),
      CAMPAIGN_STATUS.PENDING_APPROVAL
    );

  const campaignId = Number(info.lastInsertRowid);
  const insertJob = db.prepare(`
    INSERT INTO platform_jobs (
      campaign_id, platform, schedule_raw, scheduled_at, status,
      title, caption, hashtags, cta_text
    )
    VALUES (?, ?, 'now', ?, ?, ?, ?, ?, ?)
  `);

  const nowIso = parseScheduleExpression('now').iso;
  for (const plat of platforms) {
    const pc = generated.platformContents[plat];
    insertJob.run(
      campaignId,
      plat,
      nowIso,
      JOB_STATUS.PENDING_APPROVAL,
      pc?.title || generated.aiGeneratedTitle,
      pc?.caption || generated.aiGeneratedSummary,
      (pc?.hashtags || []).join(' '),
      pc?.cta || generated.aiGeneratedCTA
    );
  }

  db.prepare(`UPDATE auto_schedules SET last_run_at = datetime('now') WHERE id = ?`).run(scheduleId);
  const updatedSched = db.prepare('SELECT * FROM auto_schedules WHERE id = ?').get(scheduleId);
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);

  // Run Telegram approval preview + Supabase syncs IN PARALLEL and AWAIT them before Lambda freezes!
  const [tgSettled] = await Promise.allSettled([
    sendCampaignApprovalPreview(campaignId),
    updatedSched ? syncAutoScheduleToSupabase(updatedSched) : Promise.resolve(),
    syncCampaignToSupabase(campaign),
  ]);
  const tg = tgSettled.status === 'fulfilled' ? tgSettled.value : { sent: false, errorCause: tgSettled.reason?.message };

  logActivity(
    db,
    'auto_schedule',
    `Auto-Schedule "${row.name}" → Menunggu Approval (#${campaignId})`,
    `Format: ${row.content_format}. Pratinjau dikirim ke Telegram; publikasi menunggu otorisasi user.`
  );

  return { campaignId, campaign, telegram: tg };
}

export function registerAutoScheduleCron(row) {
  cancelAutoScheduleCron(row.id);
  if (!row.is_active) return;
  try {
    const job = schedule.scheduleJob(row.cron_expression, async () => {
      console.log(`[AutoSchedule] Firing cron "${row.name}" (#${row.id}) — Mandatory Approval mode`);
      await runAutoScheduleById(row.id).catch((err) =>
        console.error(`[AutoSchedule] Error on #${row.id}:`, err.message)
      );
    });
    if (job) activeCronJobs.set(row.id, job);
  } catch (err) {
    console.warn(`[AutoSchedule] Invalid cron "${row.cron_expression}":`, err.message);
  }
}

export function cancelAutoScheduleCron(id) {
  const existing = activeCronJobs.get(id);
  if (existing) {
    existing.cancel();
    activeCronJobs.delete(id);
  }
}

export function restoreAutoSchedules() {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM auto_schedules WHERE is_active = 1').all();
  for (const row of rows) {
    registerAutoScheduleCron(row);
  }
  if (rows.length > 0) {
    console.log(`[AutoSchedule] Restored ${rows.length} recurring auto-schedule(s) (Mandatory Approval).`);
  }
}

function matchCronField(field, value) {
  if (!field || field === '*') return true;
  const parts = String(field).split(',');
  for (const p of parts) {
    if (p.includes('-')) {
      const [a, b] = p.split('-').map(Number);
      if (!Number.isNaN(a) && !Number.isNaN(b) && value >= a && value <= b) return true;
    } else if (p.startsWith('*/')) {
      const step = Number(p.slice(2));
      if (step > 0 && value % step === 0) return true;
    } else if (Number(p) === value) {
      return true;
    }
  }
  return false;
}

/**
 * Evaluates a 5-field cron expression against current Asia/Jakarta (WIB, UTC+7) time
 * within a rolling window (default 5 minutes) for Netlify Serverless Scheduled Runner.
 */
export function isCronDueInWib(cronExpression, lastRunAt = null, windowMinutes = 5) {
  const parts = String(cronExpression || '').trim().split(/\s+/);
  if (parts.length < 5) return false;
  const [minField, hourField, , , dowField] = parts;

  // Convert UTC now to WIB (UTC+7)
  const nowUtcMs = Date.now();
  const wibDate = new Date(nowUtcMs + 7 * 60 * 60 * 1000);
  const wibYear = wibDate.getUTCFullYear();
  const wibMonth = wibDate.getUTCMonth();
  const wibDay = wibDate.getUTCDate();
  const wibDow = wibDate.getUTCDay(); // 0=Sun..6=Sat
  const wibTotalMin = wibDate.getUTCHours() * 60 + wibDate.getUTCMinutes();

  if (!matchCronField(dowField, wibDow)) return false;

  // Check if any minute in [wibTotalMin - windowMinutes + 1 .. wibTotalMin] matches the cron
  let matchedSlot = null;
  for (let offset = 0; offset < windowMinutes; offset++) {
    const checkMinTotal = wibTotalMin - offset;
    if (checkMinTotal < 0) continue;
    const h = Math.floor(checkMinTotal / 60);
    const m = checkMinTotal % 60;
    if (matchCronField(hourField, h) && matchCronField(minField, m)) {
      matchedSlot = `${wibYear}-${wibMonth + 1}-${wibDay} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      break;
    }
  }
  if (!matchedSlot) return false;

  // Prevent duplicate execution within the last 55 minutes
  if (lastRunAt) {
    const lastMs = new Date(String(lastRunAt).includes('T') ? lastRunAt : `${lastRunAt}Z`).getTime();
    if (!Number.isNaN(lastMs) && nowUtcMs - lastMs < 55 * 60 * 1000) {
      return false;
    }
  }

  return true;
}

/**
 * Autonomous runner invoked by Netlify Scheduled Function (every 5 minutes, 24/7)
 * Works completely without Superadmin login!
 */
export async function runDueAutoSchedulesAutonomous(windowMinutes = 5) {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM auto_schedules WHERE is_active = 1').all();
  const executed = [];

  for (const row of rows) {
    if (isCronDueInWib(row.cron_expression, row.last_run_at, windowMinutes)) {
      try {
        // Netlify Scheduled Functions allow up to 30s — budget 20s per schedule safely
        const res = await runAutoScheduleById(row.id, { budgetMs: 20000 });
        executed.push({ scheduleId: row.id, name: row.name, campaignId: res.campaignId, ok: true });
      } catch (err) {
        executed.push({ scheduleId: row.id, name: row.name, ok: false, error: err.message });
      }
    }
  }

  return { checked: rows.length, executed };
}

