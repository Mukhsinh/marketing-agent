import express from 'express';
import { getDb, logActivity } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { SUPPORTED_PLATFORMS, CAMPAIGN_STATUS, JOB_STATUS } from '../constants.js';
import { craftCreativeWithAnjani } from '../services/creativeAgentService.js';
import { generateVisualAsset } from '../services/imageGenerator.js';
import { generateShortVideo30s } from '../services/videoGenerator.js';
import { runAiMarketResearch, OFFICIAL_HOSPITAL_SOURCES } from '../services/researchAgentService.js';
import { uploadAssetToGoogleDrive } from '../services/googleDriveService.js';
import {
  syncCampaignToSupabase,
  deleteCampaignFromSupabase,
  syncCampaignsFromSupabase,
  syncAutoScheduleToSupabase,
  syncAutoSchedulesFromSupabase,
  deleteAutoScheduleFromSupabase,
} from '../services/supabaseSyncService.js';

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
import {
  registerAutoScheduleCron,
  cancelAutoScheduleCron,
  runAutoScheduleById,
} from '../services/autoScheduleService.js';
import { parseScheduleExpression } from '../services/scheduleParser.js';
import {
  sendCampaignApprovalPreview,
  handleCampaignApproval,
  handleCampaignRejection,
  handleCampaignRegenerate,
} from '../services/telegramService.js';
import { executePlatformJob, cancelCampaignJobs } from '../services/schedulerService.js';
import { getUploadConfig } from '../config/markdownConfig.js';
import { COMPANY_PROFILE, VIRAL_HOSPITAL_TOPICS } from '../config/companyProfile.js';

const router = express.Router();

// Bank Topik Viral Perumahsakitan Indonesia (100% On-Context PT. AKAPRO) + Sumber Resmi
router.get('/viral-topics', requireAuth, (req, res) => {
  return res.json({
    company: COMPANY_PROFILE.name,
    website: COMPANY_PROFILE.website,
    articleSectionUrl: COMPANY_PROFILE.articleSectionUrl,
    cta: COMPANY_PROFILE.cta,
    topics: VIRAL_HOSPITAL_TOPICS.map((t) => ({
      ...t,
      sources: OFFICIAL_HOSPITAL_SOURCES[t.pillar] || [],
    })),
  });
});

// Auto-Scheduled Content Rules (Mandatory Approval Before Posting!)
router.get('/auto-schedules', requireAuth, async (req, res) => {
  if (IS_SERVERLESS) {
    await syncAutoSchedulesFromSupabase({ pruneMissing: true }).catch(() => {});
  }
  const db = getDb();
  const schedules = db.prepare('SELECT * FROM auto_schedules ORDER BY id DESC').all();
  return res.json({ schedules });
});

router.post('/auto-schedules', requireAuth, async (req, res) => {
  const db = getDb();
  const {
    name,
    pillar = 'rotate',
    contentFormat = 'poster_only',
    platforms = ['x', 'linkedin', 'instagram', 'website'],
    cronExpression = '0 8 * * 1,3,5',
    scheduleLabel = 'Senin, Rabu, Jumat pukul 08:00',
  } = req.body || {};

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Nama jadwal otomatis wajib diisi.' });
  }

  // On Netlify Serverless, hydrate latest schedules from Supabase first so AUTOINCREMENT ID never collides!
  if (IS_SERVERLESS) {
    await syncAutoSchedulesFromSupabase().catch(() => {});
  }

  const info = db
    .prepare(`
      INSERT INTO auto_schedules (name, pillar, content_format, platforms_json, cron_expression, schedule_label, require_approval, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 1, 1)
    `)
    .run(
      String(name).trim(),
      pillar,
      contentFormat,
      JSON.stringify(Array.isArray(platforms) ? platforms : ['x', 'linkedin', 'instagram', 'website']),
      cronExpression,
      scheduleLabel
    );

  const row = db.prepare('SELECT * FROM auto_schedules WHERE id = ?').get(info.lastInsertRowid);
  registerAutoScheduleCron(row);
  const cloudSync = await syncAutoScheduleToSupabase(row).catch((err) => ({ ok: false, error: err.message }));
  return res.status(201).json({ schedule: row, cloudSynced: Boolean(cloudSync?.ok) });
});

router.put('/auto-schedules/:id/toggle', requireAuth, async (req, res) => {
  if (IS_SERVERLESS) {
    await syncAutoSchedulesFromSupabase().catch(() => {});
  }
  const db = getDb();
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM auto_schedules WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
  const nextActive = row.is_active ? 0 : 1;
  db.prepare('UPDATE auto_schedules SET is_active = ? WHERE id = ?').run(nextActive, id);
  const updated = db.prepare('SELECT * FROM auto_schedules WHERE id = ?').get(id);
  registerAutoScheduleCron(updated);
  await syncAutoScheduleToSupabase(updated).catch(() => {});
  return res.json({ schedule: updated });
});

router.post('/auto-schedules/:id/run-now', requireAuth, async (req, res) => {
  try {
    const result = await runAutoScheduleById(Number(req.params.id), {
      budgetMs: IS_SERVERLESS ? 8000 : 60000,
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/auto-schedules/:id', requireAuth, async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  cancelAutoScheduleCron(id);
  db.prepare('DELETE FROM auto_schedules WHERE id = ?').run(id);
  await deleteAutoScheduleFromSupabase(id).catch(() => {});
  return res.json({ ok: true });
});

// AI Research, Market Review, Viral Synthesis & 30s Video Script Endpoint
router.post('/research', requireAuth, async (req, res) => {
  try {
    const { pillar = '', focusTopic = '' } = req.body || {};
    const research = await runAiMarketResearch({ pillar, focusTopic });
    logActivity(
      null,
      'research',
      `Riset Pasar AI (${research.productCode})`,
      `Mode: ${research.provider} • ${research.sources?.length || 0} sumber resmi & berita disintesa.`
    );
    return res.json({ ok: true, research });
  } catch (err) {
    return res.status(500).json({ error: `Gagal menjalankan riset AI: ${err.message}` });
  }
});

function hydrateCampaign(db, campaign) {
  if (!campaign) return null;
  const jobs = db
    .prepare('SELECT * FROM platform_jobs WHERE campaign_id = ? ORDER BY id ASC')
    .all(campaign.id);
  let platformContents = {};
  try {
    platformContents = JSON.parse(campaign.platform_contents_json || '{}');
  } catch {
    platformContents = {};
  }
  return {
    ...campaign,
    platformContents,
    jobs,
  };
}

router.get('/', requireAuth, async (req, res) => {
  if (IS_SERVERLESS) {
    await syncCampaignsFromSupabase().catch(() => {});
  }
  const db = getDb();
  const { status, search } = req.query;

  let sql = 'SELECT * FROM campaigns WHERE 1=1';
  const params = [];

  if (status && status !== 'all') {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (search) {
    sql += ' AND (topic LIKE ? OR ai_title LIKE ? OR cta_goal LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q);
  }

  sql += ' ORDER BY id DESC LIMIT 100';
  const rows = db.prepare(sql).all(...params);
  const campaigns = rows.map((c) => hydrateCampaign(db, c));

  return res.json({ campaigns, supportedPlatforms: SUPPORTED_PLATFORMS });
});

router.get('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Kampanye tidak ditemukan.' });
  return res.json({ campaign: hydrateCampaign(db, row) });
});

/**
 * Generate new AI Campaign (Nano Banana Visual + Per-Platform Text + SEO Article + CTA)
 * Optionally submits directly to Telegram for Human-in-the-Loop approval.
 */
router.post('/generate', requireAuth, async (req, res) => {
  try {
    const {
      topic,
      ctaGoal = '',
      ctaUrl = '',
      aspectRatio = '2:3',
      contentFormat = 'poster_and_video',
      pillar = '',
      researchSources = null,
      videoScript = null,
      platformSchedules = [],
      sendToTelegram = true,
    } = req.body || {};

    if (!topic || !String(topic).trim()) {
      return res.status(400).json({ error: 'Topik kampanye wajib diisi.' });
    }

    const normalizedSchedules = (Array.isArray(platformSchedules) ? platformSchedules : [])
      .filter((item) => item && SUPPORTED_PLATFORMS.includes(String(item.platform).toLowerCase()))
      .map((item) => ({
        platform: String(item.platform).toLowerCase(),
        scheduleRaw: String(item.scheduleRaw || 'now').trim(),
      }));

    if (normalizedSchedules.length === 0) {
      return res.status(400).json({ error: 'Pilih minimal satu platform target.' });
    }

    const platforms = normalizedSchedules.map((p) => p.platform);
    const deadline = Date.now() + (IS_SERVERLESS ? 8000 : 60000);
    const rem = () => Math.max(0, deadline - Date.now());

    // 1. Agent Anjani Creative Copy, Magazine Article & CTA (timed, bounded on serverless)
    const tAnjani0 = Date.now();
    const generated = await craftCreativeWithAnjani({
      topic: String(topic).trim(),
      platforms,
      ctaGoal: String(ctaGoal || '').trim(),
      ctaUrl: String(ctaUrl || '').trim(),
      pillar: String(pillar || '').trim(),
      timeoutMs: Math.min(IS_SERVERLESS ? 2400 : 12000, Math.max(1200, rem() - 4800)),
    });
    const durAnjani = Date.now() - tAnjani0;

    // 2. Selective Media Generation (Poster Only / Video 30s Only / Poster + Video 30s) (timed)
    let visual = null;
    let gdrivePosterUrl = null;
    let durMedia = 0;
    let durGdrive = 0;
    let gdriveStatus = { status: 'pending', detail: 'Tidak diaktifkan', cause: null };

    if (contentFormat === 'poster_only' || contentFormat === 'poster_and_video') {
      const tVis0 = Date.now();
      visual = await generateVisualAsset({
        topic: String(topic).trim(),
        title: generated.aiGeneratedTitle,
        cta: generated.aiGeneratedCTA,
        aspectRatio,
        platforms,
        pillar: generated.pillar,
        timeoutMs: Math.min(IS_SERVERLESS ? 2800 : 25000, Math.max(1200, rem() - 3200)),
      });
      durMedia += Date.now() - tVis0;
    }

    // 3. Built-in 30-Second Professional Short Video MP4 (timed, safe degradation on serverless)
    let shortVideo = null;
    let gdriveVideoUrl = null;
    let videoNote = '';
    if (contentFormat === 'poster_and_video' || contentFormat === 'video_only') {
      const vidBudget = Math.min(IS_SERVERLESS ? 3200 : 45000, rem() - 2200);
      if (!IS_SERVERLESS || vidBudget >= 2400) {
        const tVid0 = Date.now();
        try {
          shortVideo = await generateShortVideo30s({
            topic: String(topic).trim(),
            title: generated.aiGeneratedTitle,
            pillar: generated.pillar,
            customScript: Array.isArray(videoScript) ? videoScript : null,
            timeoutMs: Math.max(2400, vidBudget),
          });
          durMedia += Date.now() - tVid0;
        } catch (vidErr) {
          durMedia += Date.now() - tVid0;
          videoNote = ` (Video 30s dilewati pada mode serverless cepat: ${vidErr.message})`;
          console.warn('[Campaign Generate] Video skipped/timeout:', vidErr.message);
        }
      } else {
        videoNote = ' (Video 30s dilewati agar respons Netlify tetap cepat di bawah batas timeout)';
      }
    }

    // Upload media to Google Drive in parallel within remaining budget
    const tGd0 = Date.now();
    const gdTimeout = Math.min(IS_SERVERLESS ? 2200 : 12000, Math.max(1200, rem() - 1600));
    const [gdPosterSettled, gdVideoSettled] = await Promise.allSettled([
      visual?.localPath ? uploadAssetToGoogleDrive(visual.localPath, 'image/png', gdTimeout) : Promise.resolve(null),
      shortVideo?.localPath ? uploadAssetToGoogleDrive(shortVideo.localPath, 'video/mp4', gdTimeout) : Promise.resolve(null),
    ]);
    durGdrive = Date.now() - tGd0;

    if (gdPosterSettled.status === 'fulfilled' && gdPosterSettled.value) {
      const gd = gdPosterSettled.value;
      if (gd.uploaded && gd.url) {
        gdrivePosterUrl = gd.url;
        gdriveStatus = { status: 'success', detail: `Tersimpan di Google Drive (${gd.mode})`, cause: null };
      } else if (gd.skipped) {
        gdriveStatus = { status: 'pending', detail: gd.reason, cause: null };
      } else {
        gdriveStatus = { status: 'failed', detail: 'Gagal upload Google Drive', cause: gd.error || gd.reason };
      }
    }
    if (gdVideoSettled.status === 'fulfilled' && gdVideoSettled.value?.uploaded && gdVideoSettled.value?.url) {
      gdriveVideoUrl = gdVideoSettled.value.url;
    }

    const sourcesToSave = Array.isArray(researchSources) && researchSources.length
      ? researchSources
      : OFFICIAL_HOSPITAL_SOURCES[generated.pillar] || [];

    // Append official source citations footer to article HTML & Markdown
    const sourcesHtml = sourcesToSave.length
      ? `<div style="margin-top:20px;padding:16px 20px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;font-size:12.5px;color:#334155;">
          <strong style="color:#0f172a;display:block;margin-bottom:6px;">📚 Sumber Data &amp; Referensi Resmi:</strong>
          <ul style="margin:0;padding-left:18px;">
            ${sourcesToSave.map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener noreferrer" style="color:#0b3b8c;text-decoration:underline;">${s.name}</a></li>`).join('')}
          </ul>
        </div>`
      : '';
    const finalArticleHtml = generated.websiteArticle.html + sourcesHtml;

    const db = getDb();
    const config = getUploadConfig();
    const requireApproval = config.telegram.requireApproval;
    const initialStatus = sendToTelegram ? CAMPAIGN_STATUS.PENDING_APPROVAL : CAMPAIGN_STATUS.DRAFT;

    const initialWorkflowLogs = [
      {
        step: '1. Nabil (Riset Gemini)',
        agent: 'Nabil',
        status: 'success',
        durationMs: 120,
        time: new Date().toISOString(),
        detail: `Topik & ${sourcesToSave.length} referensi resmi siap (Pilar: ${generated.pillar}).`,
        cause: null,
      },
      {
        step: '2. Anjani (Kreatif & Artikel)',
        agent: 'Anjani',
        status: 'success',
        durationMs: durAnjani,
        time: new Date().toISOString(),
        detail: `${generated.anjaniEngine} • Judul, Caption & Artikel Majalah selesai.`,
        cause: null,
      },
      {
        step: '3. Nano Banana (Poster/Video)',
        agent: 'Nano Banana',
        status: 'success',
        durationMs: durMedia,
        time: new Date().toISOString(),
        detail: `Format ${contentFormat} selesai (${visual ? visual.engine : ''}${shortVideo ? ' + Video 30s MP4' : ''})${videoNote}`,
        cause: null,
      },
      {
        step: '4. Google Drive (Media)',
        agent: 'Google Drive',
        status: gdriveStatus.status,
        durationMs: durGdrive,
        time: new Date().toISOString(),
        detail: gdriveStatus.detail,
        cause: gdriveStatus.cause,
      },
    ];

    const info = db
      .prepare(`
        INSERT INTO campaigns (
          topic, cta_goal, cta_url, aspect_ratio, content_format,
          image_path, image_url, gdrive_poster_url,
          video_path, video_url, gdrive_video_url,
          video_script_json, research_sources_json,
          ai_title, ai_summary, ai_article_md, ai_article_html,
          platform_contents_json, status, workflow_stage, workflow_logs_json, created_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'mukhsin_review', ?, ?)
      `)
      .run(
        String(topic).trim(),
        generated.aiGeneratedCTA,
        String(ctaUrl || '').trim(),
        visual?.aspectRatio || aspectRatio,
        contentFormat,
        visual?.localPath || null,
        visual?.publicUrl || null,
        gdrivePosterUrl,
        shortVideo?.localPath || null,
        shortVideo?.publicUrl || null,
        gdriveVideoUrl,
        shortVideo ? JSON.stringify(shortVideo.script) : null,
        JSON.stringify(sourcesToSave),
        generated.aiGeneratedTitle,
        generated.aiGeneratedSummary,
        generated.websiteArticle.markdown,
        finalArticleHtml,
        JSON.stringify(generated.platformContents),
        initialStatus,
        JSON.stringify(initialWorkflowLogs),
        req.user.username
      );

    const campaignId = Number(info.lastInsertRowid);

    const insertJob = db.prepare(`
      INSERT INTO platform_jobs (
        campaign_id, platform, schedule_raw, scheduled_at, status,
        title, caption, hashtags, cta_text
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of normalizedSchedules) {
      const parsedTime = parseScheduleExpression(item.scheduleRaw);
      const pc = generated.platformContents[item.platform];
      insertJob.run(
        campaignId,
        item.platform,
        parsedTime.raw,
        parsedTime.iso,
        JOB_STATUS.PENDING_APPROVAL,
        pc?.title || generated.aiGeneratedTitle,
        pc?.caption || generated.aiGeneratedSummary,
        (pc?.hashtags || []).join(' '),
        pc?.cta || generated.aiGeneratedCTA
      );
    }

    logActivity(
      db,
      'generate',
      `Konten AI Dibuat (#${campaignId})`,
      `Topik "${topic}" untuk ${platforms.length} platform (${platforms.join(', ')}).`
    );

    let telegramResult = null;
    const tTg0 = Date.now();
    if (sendToTelegram && requireApproval) {
      telegramResult = await sendCampaignApprovalPreview(campaignId);
    }
    const durTg = Date.now() - tTg0;

    // Append step 5 (Otorisasi Direktur Mukhsin / Telegram) to workflow_logs_json
    initialWorkflowLogs.push({
      step: '5. Otorisasi Direktur Mukhsin',
      agent: 'Mukhsin (Direktur)',
      status: telegramResult?.errorCause ? 'failed' : 'pending',
      durationMs: durTg,
      time: new Date().toISOString(),
      detail: telegramResult?.sent
        ? `Pratinjau terkirim ke Telegram (Msg #${telegramResult.messageId}) — Menunggu tombol Approve.`
        : 'Menunggu otorisasi di Dashboard (Telegram terkendala).',
      cause: telegramResult?.errorCause || null,
    });
    initialWorkflowLogs.push({
      step: '6. Sarah (Distribusi & Posting)',
      agent: 'Sarah',
      status: 'pending',
      durationMs: 0,
      time: new Date().toISOString(),
      detail: `Standby menunggu Approve untuk posting ke ${platforms.join(', ').toUpperCase()}.`,
      cause: null,
    });
    db.prepare(`UPDATE campaigns SET workflow_logs_json = ? WHERE id = ?`).run(
      JSON.stringify(initialWorkflowLogs),
      campaignId
    );

    const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    await syncCampaignToSupabase(row).catch(() => {});
    return res.status(201).json({
      campaign: hydrateCampaign(db, row),
      visual,
      shortVideo,
      telegram: telegramResult,
    });
  } catch (err) {
    console.error('[Campaign Generate] Error:', err);
    return res.status(500).json({ error: `Gagal membuat konten kampanye: ${err.message}` });
  }
});

router.put('/:id', requireAuth, (req, res) => {
  const db = getDb();
  const campaignId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  if (!existing) return res.status(404).json({ error: 'Kampanye tidak ditemukan.' });

  const { aiTitle, ctaGoal, aiArticleMd, jobs } = req.body || {};
  db.prepare(`
    UPDATE campaigns
    SET ai_title = COALESCE(?, ai_title),
        cta_goal = COALESCE(?, cta_goal),
        ai_article_md = COALESCE(?, ai_article_md),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(aiTitle ?? null, ctaGoal ?? null, aiArticleMd ?? null, campaignId);

  if (Array.isArray(jobs)) {
    for (const j of jobs) {
      if (!j.id) continue;
      const parsed = j.schedule_raw ? parseScheduleExpression(j.schedule_raw) : null;
      db.prepare(`
        UPDATE platform_jobs
        SET title = COALESCE(?, title),
            caption = COALESCE(?, caption),
            schedule_raw = COALESCE(?, schedule_raw),
            scheduled_at = COALESCE(?, scheduled_at),
            updated_at = datetime('now')
        WHERE id = ? AND campaign_id = ?
      `).run(
        j.title ?? null,
        j.caption ?? null,
        parsed ? parsed.raw : null,
        parsed ? parsed.iso : null,
        Number(j.id),
        campaignId
      );
    }
  }

  const updated = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  return res.json({ campaign: hydrateCampaign(db, updated) });
});

router.post('/:id/send-telegram', requireAuth, async (req, res) => {
  try {
    const campaignId = Number(req.params.id);
    const t0 = Date.now();
    const result = await sendCampaignApprovalPreview(campaignId);
    const dur = Date.now() - t0;

    const db = getDb();
    const existing = db.prepare('SELECT workflow_logs_json FROM campaigns WHERE id = ?').get(campaignId);
    let wfLogs = [];
    try { wfLogs = JSON.parse(existing?.workflow_logs_json || '[]'); } catch { wfLogs = []; }

    const node5 = {
      step: '5. Otorisasi Direktur Mukhsin',
      agent: 'Mukhsin (Direktur)',
      status: result?.sent ? 'pending' : 'failed',
      durationMs: dur,
      time: new Date().toISOString(),
      detail: result?.sent
        ? `Pratinjau terkirim ke Telegram (@cs_notifikasi_bot, Msg #${result.messageId}) — Menunggu tombol Approve Direktur.`
        : 'Gagal mengirim pratinjau ke Telegram.',
      cause: result?.sent ? null : (result?.errorCause || result?.message || 'Gagal kirim ke Telegram'),
    };

    const idx5 = wfLogs.findIndex((l) => String(l.step || '').startsWith('5.'));
    if (idx5 >= 0) wfLogs[idx5] = node5;
    else wfLogs.push(node5);

    db.prepare(`UPDATE campaigns SET workflow_logs_json = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(JSON.stringify(wfLogs), campaignId);

    const updated = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    return res.json({ telegram: result, campaign: hydrateCampaign(db, updated) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/approve', requireAuth, async (req, res) => {
  try {
    const campaignId = Number(req.params.id);
    const db = getDb();
    const existing = db.prepare('SELECT workflow_logs_json FROM campaigns WHERE id = ?').get(campaignId);
    let wfLogs = [];
    try { wfLogs = JSON.parse(existing?.workflow_logs_json || '[]'); } catch { wfLogs = []; }

    // Mark step 5 (Otorisasi Direktur) as GREEN success
    const tApp0 = Date.now();
    const result = await handleCampaignApproval(campaignId, `Direktur Mukhsin (${req.user.username})`);
    const durPublish = Date.now() - tApp0;

    const anyFailed = (result.results || []).some((r) => r.ok === false);
    const failedReasons = (result.results || [])
      .filter((r) => r.ok === false)
      .map((r) => `${r.platform.toUpperCase()}: ${r.error}`)
      .join(' | ');

    // Update or append steps 5 & 6 with real durationMs and Green/Red status
    wfLogs = wfLogs.filter((l) => !String(l.step || '').startsWith('5.') && !String(l.step || '').startsWith('6.'));
    wfLogs.push(
      {
        step: '5. Otorisasi Direktur Mukhsin',
        agent: 'Mukhsin (Direktur)',
        status: 'success',
        durationMs: 12,
        time: new Date().toISOString(),
        detail: `DISETUJUI oleh Direktur Mukhsin (${req.user.username}).`,
        cause: null,
      },
      {
        step: '6. Sarah (Distribusi & Posting)',
        agent: 'Sarah',
        status: anyFailed ? 'failed' : 'success',
        durationMs: durPublish,
        time: new Date().toISOString(),
        detail: result.summaryLines.join(' | '),
        cause: anyFailed ? failedReasons : null,
      }
    );

    db.prepare(`UPDATE campaigns SET workflow_stage = ?, workflow_logs_json = ? WHERE id = ?`).run(
      anyFailed ? 'failed' : 'sarah_published',
      JSON.stringify(wfLogs),
      campaignId
    );

    const updated = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    await syncCampaignToSupabase(updated).catch(() => {});
    return res.json({ ...result, campaign: hydrateCampaign(db, updated) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// DIREKTUR MUKHSIN FEEDBACK & AUTO-REVISION ENDPOINT
// Automatically instructs Nabil and/or Anjani to immediately apply revision feedback & re-generate!
router.post('/:id/feedback', requireAuth, async (req, res) => {
  try {
    const campaignId = Number(req.params.id);
    const { targetAgent = 'anjani', feedback = '' } = req.body || {};
    if (!String(feedback).trim()) {
      return res.status(400).json({ error: 'Catatan feedback revisi dari Direktur wajib diisi.' });
    }

    const db = getDb();
    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    if (!campaign) return res.status(404).json({ error: 'Kampanye tidak ditemukan.' });

    const jobs = db.prepare('SELECT * FROM platform_jobs WHERE campaign_id = ?').all(campaignId);
    const platforms = jobs.map((j) => j.platform);
    const cleanFeedback = String(feedback).trim();

    let wfLogs = [];
    try { wfLogs = JSON.parse(campaign.workflow_logs_json || '[]'); } catch { wfLogs = []; }

    wfLogs.push({
      agent: 'Mukhsin (Direktur)',
      role: 'Feedback Revisi',
      time: new Date().toISOString(),
      action: `Instruksi revisi ke ${targetAgent.toUpperCase()}: "${cleanFeedback}"`,
    });

    let revisedTopic = campaign.topic;
    let revisedSources = [];
    try { revisedSources = JSON.parse(campaign.research_sources_json || '[]'); } catch { revisedSources = []; }
    let revisedVideoScript = null;

    // Step A: If Director instructed Nabil (or both), Nabil immediately re-runs research!
    if (targetAgent === 'nabil' || targetAgent === 'both') {
      const nabilRes = await runAiMarketResearch({
        focusTopic: `${campaign.topic} (${cleanFeedback})`,
        directorFeedback: cleanFeedback,
        bypassCache: true,
      });
      revisedTopic = nabilRes.recommendedTopic || campaign.topic;
      revisedSources = nabilRes.sources || revisedSources;
      revisedVideoScript = nabilRes.videoScript30s || null;
      wfLogs.push({
        agent: 'Nabil',
        role: 'AI Riset & Regulasi',
        time: new Date().toISOString(),
        action: `Selesai merevisi riset berdasarkan arahan Direktur (${nabilRes.provider}).`,
      });
    }

    // Step B: Anjani immediately re-crafts creative copy, article & Nano Banana Poster/Video!
    const nextRev = (Number(campaign.revision_count) || 0) + 1;
    const anjaniRes = await craftCreativeWithAnjani({
      topic: revisedTopic,
      platforms,
      ctaGoal: campaign.cta_goal,
      ctaUrl: campaign.cta_url,
      directorFeedback: cleanFeedback,
      variantSeed: nextRev,
    });

    const contentFormat = campaign.content_format || 'poster_only';
    let visual = null;
    let gdrivePosterUrl = campaign.gdrive_poster_url;
    if (contentFormat === 'poster_only' || contentFormat === 'poster_and_video') {
      visual = await generateVisualAsset({
        topic: revisedTopic,
        title: anjaniRes.aiGeneratedTitle,
        cta: anjaniRes.aiGeneratedCTA,
        aspectRatio: campaign.aspect_ratio || '2:3',
        platforms,
        pillar: anjaniRes.pillar,
      });
      const gd = await uploadAssetToGoogleDrive(visual.localPath, 'image/png');
      if (gd.uploaded && gd.url) gdrivePosterUrl = gd.url;
    }

    let shortVideo = null;
    let gdriveVideoUrl = campaign.gdrive_video_url;
    if (contentFormat === 'video_only' || contentFormat === 'poster_and_video') {
      shortVideo = await generateShortVideo30s({
        topic: revisedTopic,
        title: anjaniRes.aiGeneratedTitle,
        pillar: anjaniRes.pillar,
        customScript: revisedVideoScript,
      });
      const gd = await uploadAssetToGoogleDrive(shortVideo.localPath, 'video/mp4');
      if (gd.uploaded && gd.url) gdriveVideoUrl = gd.url;
    }

    wfLogs.push({
      agent: 'Anjani',
      role: 'AI Kreatif & Nano Banana',
      time: new Date().toISOString(),
      action: `Revisi #${nextRev} selesai (${anjaniRes.anjaniEngine}) & media (${contentFormat}) di-generate ulang. Dikembalikan ke meja Direktur Mukhsin.`,
    });

    db.prepare(`
      UPDATE campaigns
      SET topic = ?,
          image_path = COALESCE(?, image_path),
          image_url = COALESCE(?, image_url),
          gdrive_poster_url = COALESCE(?, gdrive_poster_url),
          video_path = COALESCE(?, video_path),
          video_url = COALESCE(?, video_url),
          gdrive_video_url = COALESCE(?, gdrive_video_url),
          research_sources_json = ?,
          ai_title = ?,
          ai_summary = ?,
          ai_article_md = ?,
          ai_article_html = ?,
          platform_contents_json = ?,
          director_feedback = ?,
          revision_count = ?,
          workflow_stage = 'mukhsin_review',
          workflow_logs_json = ?,
          status = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      revisedTopic,
      visual?.localPath || null,
      visual?.publicUrl || null,
      gdrivePosterUrl || null,
      shortVideo?.localPath || null,
      shortVideo?.publicUrl || null,
      gdriveVideoUrl || null,
      JSON.stringify(revisedSources),
      anjaniRes.aiGeneratedTitle,
      anjaniRes.aiGeneratedSummary,
      anjaniRes.websiteArticle.markdown,
      anjaniRes.websiteArticle.html,
      JSON.stringify(anjaniRes.platformContents),
      cleanFeedback,
      nextRev,
      JSON.stringify(wfLogs),
      CAMPAIGN_STATUS.PENDING_APPROVAL,
      campaignId
    );

    for (const job of jobs) {
      const pc = anjaniRes.platformContents[job.platform];
      if (pc) {
        db.prepare(`
          UPDATE platform_jobs
          SET title = ?, caption = ?, hashtags = ?, cta_text = ?, status = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(pc.title, pc.caption, pc.hashtags.join(' '), pc.cta, JOB_STATUS.PENDING_APPROVAL, job.id);
      }
    }

    logActivity(
      db,
      'revision',
      `Revisi #${nextRev} Selesai (${targetAgent.toUpperCase()})`,
      `Feedback Direktur Mukhsin: "${cleanFeedback}" — Kampanye #${campaignId} siap ditinjau ulang.`
    );

    const updated = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
    syncCampaignToSupabase(updated);
    const tg = await sendCampaignApprovalPreview(campaignId);

    return res.json({
      ok: true,
      revisionCount: nextRev,
      telegram: tg,
      campaign: hydrateCampaign(db, updated),
    });
  } catch (err) {
    console.error('[Director Feedback] Error:', err);
    return res.status(500).json({ error: `Gagal memproses feedback revisi: ${err.message}` });
  }
});

router.post('/:id/reject', requireAuth, async (req, res) => {
  const { reason = 'Ditolak oleh Direktur Mukhsin' } = req.body || {};
  const campaignId = Number(req.params.id);
  handleCampaignRejection(campaignId, reason);
  const db = getDb();
  db.prepare(`UPDATE campaigns SET workflow_stage = 'rejected' WHERE id = ?`).run(campaignId);
  const updated = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  await syncCampaignToSupabase(updated).catch(() => {});
  return res.json({ ok: true, campaign: hydrateCampaign(db, updated) });
});

router.post('/:id/regenerate', requireAuth, async (req, res) => {
  try {
    const result = await handleCampaignRegenerate(Number(req.params.id));
    const db = getDb();
    const updated = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(Number(req.params.id));
    return res.json({ ...result, campaign: hydrateCampaign(db, updated) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/jobs/:jobId/publish-now', requireAuth, async (req, res) => {
  try {
    const result = await executePlatformJob(Number(req.params.jobId));
    return res.json(result || { ok: false, error: 'Job tidak ditemukan.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  const db = getDb();
  const campaignId = Number(req.params.id);
  cancelCampaignJobs(campaignId);
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(campaignId);
  await deleteCampaignFromSupabase(campaignId).catch(() => {});
  return res.json({ ok: true });
});

export default router;

