import fs from 'node:fs';
import { Telegraf, Markup } from 'telegraf';
import { getDb, logActivity } from '../db/database.js';
import { getUploadConfig, saveUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';
import { CAMPAIGN_STATUS, JOB_STATUS } from '../constants.js';
import { scheduleApprovedCampaign, cancelCampaignJobs } from './schedulerService.js';
import { generateCampaignContent } from './contentGenerator.js';
import { craftCreativeWithAnjani } from './creativeAgentService.js';
import { runAiMarketResearch } from './researchAgentService.js';
import { generateVisualAsset } from './imageGenerator.js';
import { uploadAssetToGoogleDrive } from './googleDriveService.js';
import { syncCampaignToSupabase, syncMasterUploadConfigToSupabase } from './supabaseSyncService.js';
import { parseScheduleExpression } from './scheduleParser.js';

let botInstance = null;
let botStatus = {
  connected: false,
  configured: false,
  botUsername: null,
  lastError: null,
};

export function getTelegramStatus() {
  return { ...botStatus };
}

export async function initTelegramBot() {
  await stopTelegramBot();

  const config = getUploadConfig();
  const { botToken, adminChatId } = config.telegram;

  if (isPlaceholderValue(botToken)) {
    botStatus = {
      connected: false,
      configured: false,
      botUsername: null,
      lastError: 'Bot Token Telegram belum diatur di upload_config.md',
    };
    return botStatus;
  }

  try {
    const bot = new Telegraf(botToken);
    const me = await bot.telegram.getMe();

    bot.start(async (ctx) => {
      const cfgNow = getUploadConfig();
      const botIdPrefix = String(cfgNow.telegram.botToken || '').split(':')[0];
      if (!cfgNow.telegram.adminChatId || cfgNow.telegram.adminChatId === botIdPrefix || isPlaceholderValue(cfgNow.telegram.adminChatId)) {
        const nextData = { ...cfgNow.data, telegram: { ...(cfgNow.data.telegram || {}), admin_chat_id: String(ctx.chat.id) } };
        saveUploadConfig(nextData);
        await syncMasterUploadConfigToSupabase(nextData).catch(() => {});
      }
      ctx.reply(
        `🤖 *E-OFFICE Bot (@${me.username}) Terhubung!*\n\n✅ Chat ID Direktur Anda (\`${ctx.chat.id}\`) telah otomatis tersimpan ke sistem.\nAnda sekarang siap menerima pratinjau Poster Infografis & Video 30 Detik beserta tombol *Approve / Revisi / Reject* langsung di sini!`,
        { parse_mode: 'Markdown' }
      );
    });

    bot.command('status', (ctx) => {
      const db = getDb();
      const pending = db.prepare(`SELECT COUNT(*) as c FROM campaigns WHERE status = 'pending_approval'`).get().c;
      const scheduled = db.prepare(`SELECT COUNT(*) as c FROM platform_jobs WHERE status = 'scheduled'`).get().c;
      const leads = db.prepare(`SELECT COUNT(*) as c FROM leads`).get().c;
      ctx.reply(
        `📊 *Status AI Marketing Agent*\n• Menunggu Approval: *${pending}*\n• Job Terjadwal: *${scheduled}*\n• Total Prospek CRM: *${leads}*`,
        { parse_mode: 'Markdown' }
      );
    });

    // Inline Keyboard Callback Handlers
    bot.action(/^approve_(\d+)$/, async (ctx) => {
      const campaignId = Number(ctx.match[1]);
      await ctx.answerCbQuery('✅ Disetujui! Menjalankan jadwal publikasi...');
      try {
        const res = await handleCampaignApproval(campaignId, `telegram:${ctx.from?.username || ctx.from?.id}`);
        await ctx.reply(
          `✅ *Kampanye #${campaignId} DISETUJUI!*\n\n${res.summaryLines.join('\n')}`,
          { parse_mode: 'Markdown' }
        );
      } catch (err) {
        await ctx.reply(`❌ Gagal memproses approval kampanye #${campaignId}: ${err.message}`);
      }
    });

    bot.action(/^regenerate_(\d+)$/, async (ctx) => {
      const campaignId = Number(ctx.match[1]);
      await ctx.answerCbQuery('🔄 Membuat ulang konten & visual AI...');
      try {
        await handleCampaignRegenerate(campaignId);
        await sendCampaignApprovalPreview(campaignId);
        await ctx.reply(`🔄 Konten kampanye #${campaignId} berhasil dibuat ulang! Silakan tinjau pratinjau terbaru di atas.`);
      } catch (err) {
        await ctx.reply(`❌ Gagal regenerate kampanye #${campaignId}: ${err.message}`);
      }
    });

    bot.action(/^reject_(\d+)$/, async (ctx) => {
      const campaignId = Number(ctx.match[1]);
      await ctx.answerCbQuery('🚫 Kampanye ditolak.');
      handleCampaignRejection(campaignId, `Ditolak via Telegram oleh ${ctx.from?.username || ctx.from?.id}`);
      await ctx.reply(`🚫 *Kampanye #${campaignId} DITOLAK* dan tidak akan dipublikasikan.`, {
        parse_mode: 'Markdown',
      });
    });

    // Director Feedback Routing Buttons (Nabil / Anjani / Sarah)
    bot.action(/^fb_(nabil|anjani|sarah)_(\d+)$/, async (ctx) => {
      const employee = ctx.match[1];
      const campaignId = Number(ctx.match[2]);
      const chatId = String(ctx.chat?.id || '');
      setPendingTelegramFeedback(chatId, { campaignId, employee });
      await ctx.answerCbQuery(`✍️ Ketik feedback untuk ${EMPLOYEE_LABELS[employee]}...`);
      await ctx.reply(
        `✍️ *MODE FEEDBACK DIREKTUR → ${EMPLOYEE_LABELS[employee]}*\n` +
          `Kampanye: *#${campaignId}*\n\n` +
          `Silakan ketik & kirim instruksi revisi Anda di chat ini sekarang.\n` +
          `_${EMPLOYEE_LABELS[employee]} akan segera menindaklanjuti, menyinkronkan poster & penjelasan, lalu mengirim pratinjau terbaru kembali ke sini._`,
        { parse_mode: 'Markdown' }
      );
    });

    // Capture Director feedback text messages or /revisi command
    bot.on('text', async (ctx) => {
      const text = String(ctx.message?.text || '').trim();
      const chatId = String(ctx.chat?.id || '');
      const actor = `telegram:${ctx.from?.username || ctx.from?.id || 'direktur'}`;
      if (!text || text.startsWith('/start') || text.startsWith('/status')) return;

      const handled = await tryHandleDirectorFeedbackText({ chatId, text, actor, replyFn: (msg) => ctx.reply(msg, { parse_mode: 'Markdown' }) });
      if (!handled && text.startsWith('/revisi')) {
        await ctx.reply('Format perintah cepat:\n`/revisi <ID_Kampanye> <nabil|anjani|sarah> <instruksi revisi>`', { parse_mode: 'Markdown' });
      }
    });

    bot.launch({ dropPendingUpdates: true }).catch((err) => {
      console.error('[Telegram] Bot launch warning:', err.message);
      botStatus.connected = false;
      botStatus.lastError = err.message;
    });

    botInstance = bot;
    botStatus = {
      connected: true,
      configured: true,
      botUsername: me.username,
      adminChatIdConfigured: !isPlaceholderValue(adminChatId),
      lastError: null,
    };
    console.log(`[Telegram] Bot @${me.username} connected & listening for approvals.`);
    return botStatus;
  } catch (err) {
    botStatus = {
      connected: false,
      configured: true,
      botUsername: null,
      lastError: err.message,
    };
    console.error('[Telegram] Initialization failed:', err.message);
    return botStatus;
  }
}

export async function stopTelegramBot() {
  if (botInstance) {
    try {
      botInstance.stop('Reloading configuration');
    } catch {
      // ignore
    }
    botInstance = null;
  }
}

export async function sendCampaignApprovalPreview(campaignId) {
  const db = getDb();
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  if (!campaign) throw new Error('Kampanye tidak ditemukan.');

  const jobs = db.prepare('SELECT * FROM platform_jobs WHERE campaign_id = ?').all(campaignId);
  const config = getUploadConfig();
  const { botToken, adminChatId } = config.telegram;

  // Mark campaign as pending_approval
  db.prepare(`UPDATE campaigns SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
    CAMPAIGN_STATUS.PENDING_APPROVAL,
    campaignId
  );
  db.prepare(`UPDATE platform_jobs SET status = ?, updated_at = datetime('now') WHERE campaign_id = ?`).run(
    JOB_STATUS.PENDING_APPROVAL,
    campaignId
  );

  const scheduleSummary = jobs
    .map((j) => `• ${j.platform.toUpperCase()}: ${j.schedule_raw} (${new Date(j.scheduled_at).toLocaleString('id-ID')})`)
    .join('\n');

  const firstCaption = jobs[0]?.caption || campaign.ai_summary || '';
  const previewText = [
    `📢 *OTORISASI KONTEN MARKETING (#${campaign.id})*`,
    ``,
    `📌 *Judul:* ${campaign.ai_title}`,
    `🎯 *CTA:* ${campaign.cta_goal}`,
    ``,
    `📝 *Pratinjau Caption:*`,
    `${firstCaption.slice(0, 420)}${firstCaption.length > 420 ? '...' : ''}`,
    ``,
    `🗓️ *Target Platform & Jadwal:*`,
    scheduleSummary,
    ``,
    `Silakan pilih tindakan di bawah ini:`,
  ].join('\n');

  const botIdPrefix = String(botToken || '').split(':')[0];
  if (isPlaceholderValue(botToken) || isPlaceholderValue(adminChatId) || !String(botToken).includes(':') || String(adminChatId) === botIdPrefix) {
    const reason =
      !String(botToken).includes(':') && !isPlaceholderValue(botToken)
        ? 'Format Bot Token Telegram tidak lengkap (kurang angka Bot ID sebelum tanda ":").'
        : String(adminChatId) === botIdPrefix
          ? `Admin Chat ID (${adminChatId}) masih sama dengan Bot ID @cs_notifikasi_bot! Buka https://t.me/cs_notifikasi_bot lalu tekan /start agar Chat ID pribadi Anda tersimpan otomatis.`
          : 'Bot Token atau Admin Chat ID belum diatur di upload_config.md.';
    logActivity(db, 'telegram', `Menunggu Approval (#${campaign.id})`, reason);
    return {
      sent: false,
      simulated: true,
      errorCause: reason,
      message: reason,
      previewText,
    };
  }

  const client = botInstance ? botInstance.telegram : new Telegraf(botToken).telegram;
  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('✅ Approve & Posting Sekarang', `approve_${campaign.id}`)],
    [
      Markup.button.callback('🔍 Feedback → Nabil (Riset)', `fb_nabil_${campaign.id}`),
      Markup.button.callback('🎨 Feedback → Anjani (Konten & Poster)', `fb_anjani_${campaign.id}`),
    ],
    [
      Markup.button.callback('📣 Feedback → Sarah (Jadwal)', `fb_sarah_${campaign.id}`),
      Markup.button.callback('🚫 Reject', `reject_${campaign.id}`),
    ],
  ]);

  let sentMsg;
  const tgTimeoutMs = process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME ? 3500 : 12000;
  try {
    const sendPromise =
      campaign.image_path && fs.existsSync(campaign.image_path)
        ? client.sendPhoto(
            adminChatId,
            { source: campaign.image_path },
            {
              caption: previewText.slice(0, 1020),
              parse_mode: 'Markdown',
              ...keyboard,
            }
          )
        : client.sendMessage(adminChatId, previewText, {
            parse_mode: 'Markdown',
            ...keyboard,
          });
    sentMsg = await Promise.race([
      sendPromise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(`Telegram API timeout (${tgTimeoutMs}ms)`)), tgTimeoutMs)),
    ]);
  } catch (err) {
    const errMsg = `Telegram API gagal (${err.message}). Kampanye tetap tersimpan dan bisa disetujui di Dashboard.`;
    logActivity(db, 'telegram', `Gagal Kirim Pratinjau Telegram (#${campaign.id})`, errMsg);
    return { sent: false, simulated: false, errorCause: errMsg, message: errMsg, previewText };
  }

  db.prepare(`
    UPDATE campaigns
    SET telegram_message_id = ?, telegram_chat_id = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(String(sentMsg.message_id), String(adminChatId), campaign.id);

  logActivity(
    db,
    'telegram',
    `Pratinjau Terkirim ke Telegram (#${campaign.id})`,
    `Menunggu tombol Approve dari Admin Chat ID ${adminChatId}.`
  );

  return {
    sent: true,
    simulated: false,
    messageId: sentMsg.message_id,
    chatId: adminChatId,
    previewText,
  };
}

export async function handleCampaignApproval(campaignId, approver = 'admin') {
  const db = getDb();
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  if (!campaign) throw new Error('Kampanye tidak ditemukan.');

  db.prepare(`
    UPDATE campaigns
    SET approved_by = ?, approved_at = datetime('now'), status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(approver, CAMPAIGN_STATUS.SCHEDULED, campaignId);

  logActivity(
    db,
    'approval',
    `Kampanye #${campaignId} Disetujui`,
    `Disetujui oleh ${approver}. Menjalankan eksekusi jadwal per platform.`
  );

  const results = await scheduleApprovedCampaign(campaignId);
  const summaryLines = results.map((r) =>
    r.immediate
      ? `• ${r.platform.toUpperCase()}: ${r.ok ? '✅ Terpublikasi Sekarang' : `❌ Gagal (${r.error})`}`
      : `• ${r.platform.toUpperCase()}: ⏰ Terjadwal pada ${new Date(r.scheduledAt).toLocaleString('id-ID')}`
  );

  return { ok: true, results, summaryLines };
}

export function handleCampaignRejection(campaignId, reason = 'Ditolak oleh Admin') {
  const db = getDb();
  cancelCampaignJobs(campaignId);
  db.prepare(`
    UPDATE campaigns
    SET status = ?, rejected_reason = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(CAMPAIGN_STATUS.REJECTED, reason, campaignId);

  db.prepare(`
    UPDATE platform_jobs
    SET status = ?, updated_at = datetime('now')
    WHERE campaign_id = ?
  `).run(JOB_STATUS.REJECTED, campaignId);

  logActivity(db, 'approval', `Kampanye #${campaignId} Ditolak`, reason);
  return { ok: true };
}

export async function handleCampaignRegenerate(campaignId) {
  const db = getDb();
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  if (!campaign) throw new Error('Kampanye tidak ditemukan.');

  const jobs = db.prepare('SELECT * FROM platform_jobs WHERE campaign_id = ?').all(campaignId);
  const platforms = jobs.map((j) => j.platform);

  const variantSeed = Math.floor(Math.random() * 100) + 1;
  const generated = generateCampaignContent({
    topic: campaign.topic,
    platforms,
    ctaGoal: campaign.cta_goal,
    ctaUrl: campaign.cta_url,
    variantSeed,
  });

  const visual = await generateVisualAsset({
    topic: campaign.topic,
    title: generated.aiGeneratedTitle,
    cta: generated.aiGeneratedCTA,
    aspectRatio: campaign.aspect_ratio || '1:1',
    platforms,
  });

  db.prepare(`
    UPDATE campaigns
    SET image_path = ?, image_url = ?, ai_title = ?, ai_summary = ?, ai_article_md = ?, ai_article_html = ?,
        platform_contents_json = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    visual.localPath,
    visual.publicUrl,
    generated.aiGeneratedTitle,
    generated.aiGeneratedSummary,
    generated.websiteArticle.markdown,
    generated.websiteArticle.html,
    JSON.stringify(generated.platformContents),
    CAMPAIGN_STATUS.PENDING_APPROVAL,
    campaignId
  );

  for (const job of jobs) {
    const pc = generated.platformContents[job.platform];
    if (pc) {
      db.prepare(`
        UPDATE platform_jobs
        SET title = ?, caption = ?, hashtags = ?, cta_text = ?, status = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(pc.title, pc.caption, pc.hashtags.join(' '), pc.cta, JOB_STATUS.PENDING_APPROVAL, job.id);
    }
  }

  logActivity(db, 'generate', `Konten Kampanye #${campaignId} Dibuat Ulang`, `Judul baru: "${generated.aiGeneratedTitle}"`);
  return { ok: true, title: generated.aiGeneratedTitle, imageUrl: visual.publicUrl };
}

export async function sendTelegramTestMessage() {
  const config = getUploadConfig();
  const { botToken, adminChatId } = config.telegram;
  if (isPlaceholderValue(botToken) || isPlaceholderValue(adminChatId)) {
    return {
      ok: false,
      message: 'Bot Token atau Admin Chat ID belum diisi dengan nilai valid di upload_config.md.',
    };
  }
  try {
    const tg = new Telegraf(botToken).telegram;
    await tg.sendMessage(
      adminChatId,
      '✅ *Koneksi Telegram Berhasil!*\nAI Marketing Automation Agent siap mengirim pratinjau konten dan menerima otorisasi Anda.',
      { parse_mode: 'Markdown' }
    );
    return { ok: true, message: 'Pesan uji berhasil dikirim ke Telegram Admin!' };
  } catch (err) {
    return { ok: false, message: `Gagal mengirim pesan Telegram: ${err.message}` };
  }
}

function normalizeWaDigits(raw = '') {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

/**
 * Mengirim notifikasi real-time ke Telegram Direktur saat ada Prospek Baru,
 * Follow-Up Leads di CRM, atau Chat Masuk di CS Hotline (Otomatis maupun Manual).
 */
export async function sendTelegramLeadNotification({
  eventTitle = '🔔 Aktivitas Prospek CRM',
  lead = {},
  mode = 'auto',
  followUpText = '',
  routedToPic = false,
}) {
  const config = getUploadConfig();
  const { botToken, adminChatId } = config.telegram;
  if (isPlaceholderValue(botToken) || isPlaceholderValue(adminChatId)) {
    return { sent: false, reason: 'Telegram belum dikonfigurasi' };
  }

  const waDigits = normalizeWaDigits(lead.contact || '');
  const waLink = waDigits ? `https://wa.me/${waDigits}` : '';
  const modeLabel =
    mode === 'manual'
      ? '🖐️ Mode MANUAL (Menunggu balasan manusia)'
      : routedToPic
        ? '🎯 Eskalasi ke PIC (Mukhsin Hadi — Manual)'
        : '🤖 Auto-Reply Kaka Terkirim';

  const lines = [
    `${eventTitle}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `👤 *Nama:* ${lead.name || '-'}`,
    `📱 *Kontak:* ${lead.contact || '-'}${waLink ? `\n👉 *Chat WA Prospek:* ${waLink}` : ''}`,
    `🌐 *Sumber:* ${String(lead.platform || 'whatsapp').toUpperCase()}`,
    `📌 *Status:* ${lead.status || 'New'}`,
    `💬 *Pesan / Minat:* ${String(lead.interest || '-').slice(0, 240)}`,
    `⚙️ *Tindakan:* ${modeLabel}`,
  ];

  if (lead.notes) {
    lines.push(`📝 *Catatan CRM:* ${String(lead.notes).slice(0, 240)}`);
  }
  if (followUpText) {
    lines.push(`✉️ *Ringkasan Follow-Up:* ${String(followUpText).slice(0, 260)}`);
  }

  try {
    const tg = new Telegraf(botToken).telegram;
    await tg.sendMessage(adminChatId, lines.join('\n'), {
      parse_mode: 'Markdown',
      disable_web_page_preview: true,
    });
    return { sent: true };
  } catch (err) {
    // Fallback without Markdown in case lead text contains unescaped special chars
    try {
      const tg = new Telegraf(botToken).telegram;
      await tg.sendMessage(adminChatId, lines.join('\n').replace(/\*/g, ''), {
        disable_web_page_preview: true,
      });
      return { sent: true };
    } catch (err2) {
      return { sent: false, reason: err2.message };
    }
  }
}

/**
 * Serverless Telegram Webhook Processor (24/7 on Netlify without long-polling!)
 * Handles /start, /status, and Inline Approval Buttons (Approve / Regenerate / Reject)
 * even when Superadmin is NOT logged into the web dashboard.
 */
export async function processTelegramWebhookUpdate(update = {}) {
  const config = getUploadConfig();
  const { botToken } = config.telegram;
  if (isPlaceholderValue(botToken)) {
    return { ok: false, reason: 'Bot Token Telegram belum dipasang' };
  }
  const tg = new Telegraf(botToken).telegram;

  // 1. Handle Inline Keyboard Callback Queries (Approve / Regenerate / Reject)
  if (update.callback_query) {
    const cq = update.callback_query;
    const data = String(cq.data || '');
    const chatId = cq.message?.chat?.id;
    const actor = cq.from?.username || cq.from?.id || 'direktur';

    const approveMatch = data.match(/^approve_(\d+)$/);
    if (approveMatch) {
      const campaignId = Number(approveMatch[1]);
      await tg.answerCbQuery(cq.id, '✅ Disetujui! Menjalankan jadwal publikasi...').catch(() => {});
      try {
        const res = await handleCampaignApproval(campaignId, `telegram:${actor}`);
        if (chatId) {
          await tg.sendMessage(chatId, `✅ *Kampanye #${campaignId} DISETUJUI!*\n\n${res.summaryLines.join('\n')}`, {
            parse_mode: 'Markdown',
          });
        }
        return { ok: true, action: 'approve', campaignId };
      } catch (err) {
        if (chatId) await tg.sendMessage(chatId, `❌ Gagal memproses approval #${campaignId}: ${err.message}`);
        return { ok: false, error: err.message };
      }
    }

    const regenMatch = data.match(/^regenerate_(\d+)$/);
    if (regenMatch) {
      const campaignId = Number(regenMatch[1]);
      await tg.answerCbQuery(cq.id, '🔄 Membuat ulang konten & visual AI...').catch(() => {});
      try {
        await handleCampaignRegenerate(campaignId);
        await sendCampaignApprovalPreview(campaignId);
        if (chatId) await tg.sendMessage(chatId, `🔄 Konten kampanye #${campaignId} berhasil dibuat ulang!`);
        return { ok: true, action: 'regenerate', campaignId };
      } catch (err) {
        if (chatId) await tg.sendMessage(chatId, `❌ Gagal regenerate #${campaignId}: ${err.message}`);
        return { ok: false, error: err.message };
      }
    }

    const rejectMatch = data.match(/^reject_(\d+)$/);
    if (rejectMatch) {
      const campaignId = Number(rejectMatch[1]);
      await tg.answerCbQuery(cq.id, '🚫 Kampanye ditolak.').catch(() => {});
      handleCampaignRejection(campaignId, `Ditolak via Telegram oleh ${actor}`);
      if (chatId) {
        await tg.sendMessage(chatId, `🚫 *Kampanye #${campaignId} DITOLAK* dan tidak akan dipublikasikan.`, {
          parse_mode: 'Markdown',
        });
      }
      return { ok: true, action: 'reject', campaignId };
    }

    const fbMatch = data.match(/^fb_(nabil|anjani|sarah)_(\d+)$/);
    if (fbMatch && chatId) {
      const employee = fbMatch[1];
      const campaignId = Number(fbMatch[2]);
      setPendingTelegramFeedback(String(chatId), { campaignId, employee });
      await tg.answerCbQuery(cq.id, `✍️ Ketik feedback untuk ${EMPLOYEE_LABELS[employee]}...`).catch(() => {});
      await tg.sendMessage(
        chatId,
        `✍️ *MODE FEEDBACK DIREKTUR → ${EMPLOYEE_LABELS[employee]}*\n` +
          `Kampanye: *#${campaignId}*\n\n` +
          `Silakan ketik & kirim instruksi revisi Anda di chat ini sekarang.\n` +
          `_${EMPLOYEE_LABELS[employee]} akan segera menindaklanjuti, menyinkronkan poster & penjelasan, lalu mengirim pratinjau terbaru kembali ke sini._`,
        { parse_mode: 'Markdown' }
      );
      return { ok: true, action: 'feedback_prompt', employee, campaignId };
    }
  }

  // 2. Handle Text Commands (/start, /status) & Director Feedback Follow-Up Messages
  if (update.message?.text) {
    const text = String(update.message.text).trim();
    const chatId = update.message.chat?.id;
    const actor = `telegram:${update.message.from?.username || update.message.from?.id || 'direktur'}`;
    if (text.startsWith('/start') && chatId) {
      const cfgNow = getUploadConfig();
      const nextData = { ...cfgNow.data, telegram: { ...(cfgNow.data.telegram || {}), admin_chat_id: String(chatId) } };
      saveUploadConfig(nextData);
      await syncMasterUploadConfigToSupabase(nextData).catch(() => {});
      await tg.sendMessage(
        chatId,
        `🤖 *E-OFFICE Bot Aktif 24/7 (Mode Serverless Webhook)!*\n✅ Chat ID Direktur (\`${chatId}\`) tersimpan. Anda siap menerima pratinjau konten & notifikasi prospek CRM.`,
        { parse_mode: 'Markdown' }
      );
      return { ok: true, action: 'start', chatId };
    }
    if (text.startsWith('/status') && chatId) {
      const db = getDb();
      const pending = db.prepare(`SELECT COUNT(*) as c FROM campaigns WHERE status = 'pending_approval'`).get().c;
      const scheduled = db.prepare(`SELECT COUNT(*) as c FROM platform_jobs WHERE status = 'scheduled'`).get().c;
      const leads = db.prepare(`SELECT COUNT(*) as c FROM leads`).get().c;
      await tg.sendMessage(
        chatId,
        `📊 *Status E-OFFICE AI Marketing (24/7)*\n• Menunggu Approval: *${pending}*\n• Job Terjadwal: *${scheduled}*\n• Total Prospek CRM: *${leads}*`,
        { parse_mode: 'Markdown' }
      );
      return { ok: true, action: 'status' };
    }
    if (chatId) {
      const fbResult = await tryHandleDirectorFeedbackText({
        chatId: String(chatId),
        text,
        actor,
        replyFn: (msg) => tg.sendMessage(chatId, msg, { parse_mode: 'Markdown' }),
      });
      if (fbResult) return { ok: true, action: 'feedback_executed', ...fbResult };
    }
  }

  return { ok: true, ignored: true };
}

const EMPLOYEE_LABELS = {
  nabil: 'Nabil (AI Riset & Regulasi)',
  anjani: 'Anjani (AI Kreatif, Copywriting & Poster)',
  sarah: 'Sarah (AI Distribusi & Jadwal)',
};

function setPendingTelegramFeedback(chatId, payload) {
  const db = getDb();
  db.prepare(`
    INSERT INTO app_secrets (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, created_at = datetime('now')
  `).run(`tg_pending_fb_${chatId}`, JSON.stringify({ ...payload, createdAt: Date.now() }));
}

function popPendingTelegramFeedback(chatId) {
  const db = getDb();
  const key = `tg_pending_fb_${chatId}`;
  const row = db.prepare('SELECT value FROM app_secrets WHERE key = ?').get(key);
  if (!row) return null;
  db.prepare('DELETE FROM app_secrets WHERE key = ?').run(key);
  try {
    return JSON.parse(row.value);
  } catch {
    return null;
  }
}

async function tryHandleDirectorFeedbackText({ chatId, text, actor, replyFn }) {
  // Check explicit slash command: /revisi <id> <nabil|anjani|sarah> <instruction>
  const cmdMatch = text.match(/^\/revisi\s+(\d+)\s+(nabil|anjani|sarah)\s+(.+)$/is);
  let target = null;
  let feedback = '';

  if (cmdMatch) {
    target = { campaignId: Number(cmdMatch[1]), employee: cmdMatch[2].toLowerCase() };
    feedback = cmdMatch[3].trim();
  } else {
    const pending = popPendingTelegramFeedback(chatId);
    if (pending && pending.campaignId && pending.employee) {
      target = pending;
      feedback = text;
    }
  }

  if (!target || !feedback) return null;

  await replyFn(
    `⚡ *Feedback Diterima!* Menginstruksikan *${EMPLOYEE_LABELS[target.employee]}* untuk segera menindaklanjuti Kampanye *#${target.campaignId}*...\n\n📝 _"${feedback}"_`
  ).catch(() => {});

  const result = await executeDirectorFeedbackByEmployee({
    campaignId: target.campaignId,
    employee: target.employee,
    feedback,
    actor,
  });

  await replyFn(
    `✅ *${EMPLOYEE_LABELS[target.employee]} Selesai Menindaklanjuti Kampanye #${target.campaignId}!*\n` +
      `📌 *Judul Terbaru:* ${result.title}\n` +
      `🖼️ *Sinkronisasi Poster:* ${result.visualEngine || 'Tetap sinkron'}\n\n` +
      `Pratinjau terbaru + tombol *Approve & Posting Sekarang* telah dikirim di atas.`
  ).catch(() => {});

  return result;
}

/**
 * Executes Director feedback immediately by the designated AI employee (Nabil, Anjani, or Sarah),
 * keeps Poster Infographic 100% synchronized with the updated explanation/caption,
 * uploads to Google Drive, syncs to Supabase, and resends Telegram Approval preview!
 */
export async function executeDirectorFeedbackByEmployee({ campaignId, employee = 'anjani', feedback, actor = 'direktur' }) {
  const db = getDb();
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  if (!campaign) throw new Error(`Kampanye #${campaignId} tidak ditemukan.`);

  const jobs = db.prepare('SELECT * FROM platform_jobs WHERE campaign_id = ?').all(campaignId);
  const platforms = jobs.map((j) => j.platform);
  let nextTopic = campaign.topic;
  let visualEngine = null;

  if (employee === 'sarah') {
    // Sarah updates schedule / platform instructions based on Director's feedback
    const lower = feedback.toLowerCase();
    const newScheduleRaw =
      lower.includes('sekarang') || lower.includes('now') || lower.includes('langsung')
        ? 'now'
        : feedback.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)
          ? `besok ${feedback.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)[0]}`
          : 'now';
    const parsed = parseScheduleExpression(newScheduleRaw);
    for (const j of jobs) {
      db.prepare(`UPDATE platform_jobs SET schedule_raw = ?, scheduled_at = ?, status = ?, updated_at = datetime('now') WHERE id = ?`).run(
        newScheduleRaw,
        parsed.iso,
        JOB_STATUS.PENDING_APPROVAL,
        j.id
      );
    }
    logActivity(
      db,
      'feedback',
      `Sarah Menindaklanjuti Feedback Direktur (#${campaignId})`,
      `Arahan (${actor}): "${feedback}" → Jadwal diperbarui ke ${newScheduleRaw}.`
    );
    await sendCampaignApprovalPreview(campaignId);
    return { ok: true, employee: 'sarah', campaignId, title: campaign.ai_title, scheduleRaw: newScheduleRaw };
  }

  // If designated to Nabil -> Nabil re-researches the topic first, then hands off to Anjani!
  if (employee === 'nabil') {
    const research = await runAiMarketResearch({ focusTopic: `${campaign.topic} — ${feedback}` });
    if (research?.recommendedTopic) {
      nextTopic = research.recommendedTopic;
    }
    logActivity(
      db,
      'feedback',
      `Nabil Meriset Ulang Sesuai Feedback Direktur (#${campaignId})`,
      `Arahan (${actor}): "${feedback}" → Topik diperbarui: "${nextTopic}".`
    );
  }

  // Anjani crafts synchronized caption, article & renders 100% synchronized infographic poster
  const crafted = await craftCreativeWithAnjani({
    topic: nextTopic,
    platforms,
    ctaGoal: campaign.cta_goal,
    ctaUrl: campaign.cta_url,
    directorFeedback: feedback,
    variantSeed: Math.floor(Math.random() * 100) + 1,
  });

  const visual = await generateVisualAsset({
    topic: nextTopic,
    title: crafted.aiGeneratedTitle,
    cta: crafted.aiGeneratedCTA,
    aspectRatio: campaign.aspect_ratio || '2:3',
    platforms,
    pillar: crafted.pillar,
    directorFeedback: feedback,
  });
  visualEngine = visual.engine;

  const gd = await uploadAssetToGoogleDrive(visual.localPath, 'image/png').catch(() => ({ uploaded: false }));
  const gdrivePosterUrl = gd?.uploaded && gd?.url ? gd.url : campaign.gdrive_poster_url;

  db.prepare(`
    UPDATE campaigns
    SET topic = ?, image_path = ?, image_url = ?, gdrive_poster_url = ?,
        ai_title = ?, ai_summary = ?, ai_article_md = ?, ai_article_html = ?,
        platform_contents_json = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    nextTopic,
    visual.localPath,
    visual.publicUrl,
    gdrivePosterUrl || null,
    crafted.aiGeneratedTitle,
    crafted.aiGeneratedSummary,
    crafted.websiteArticle.markdown,
    crafted.websiteArticle.html,
    JSON.stringify(crafted.platformContents),
    CAMPAIGN_STATUS.PENDING_APPROVAL,
    campaignId
  );

  for (const job of jobs) {
    const pc = crafted.platformContents[job.platform];
    if (pc) {
      db.prepare(`
        UPDATE platform_jobs
        SET title = ?, caption = ?, hashtags = ?, cta_text = ?, status = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(pc.title, pc.caption, (pc.hashtags || []).join(' '), pc.cta, JOB_STATUS.PENDING_APPROVAL, job.id);
    }
  }

  const updatedCampaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  syncCampaignToSupabase(updatedCampaign);

  logActivity(
    db,
    'feedback',
    `${EMPLOYEE_LABELS[employee]} Selesai Revisi (#${campaignId})`,
    `Arahan (${actor}): "${feedback}" → Poster & penjelasan disinkronkan ulang.`
  );

  // Resend fresh Telegram Approval preview with synchronized poster & Approve button!
  await sendCampaignApprovalPreview(campaignId);

  return {
    ok: true,
    employee,
    campaignId,
    title: crafted.aiGeneratedTitle,
    imageUrl: visual.publicUrl,
    gdrivePosterUrl,
    visualEngine,
  };
}

export async function registerTelegramWebhookUrl(webhookUrl) {
  const config = getUploadConfig();
  const { botToken } = config.telegram;
  if (isPlaceholderValue(botToken)) {
    return { ok: false, message: 'Bot Token Telegram belum dipasang.' };
  }
  try {
    const tg = new Telegraf(botToken).telegram;
    await tg.setWebhook(webhookUrl);
    return { ok: true, webhookUrl, message: `Webhook Telegram 24/7 aktif di ${webhookUrl}` };
  } catch (err) {
    return { ok: false, message: `Gagal mendaftarkan webhook Telegram: ${err.message}` };
  }
}

