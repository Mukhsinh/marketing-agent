import { getDb, logActivity } from '../db/database.js';
import { getTitleRequirement, getUploadConfig } from '../config/markdownConfig.js';
import { syncLeadToSupabase } from './supabaseSyncService.js';
import { dispatchHasanWhatsApp, dispatchHasanEmail, generateKakaCsReply } from './hasanAgentService.js';
import { sendTelegramLeadNotification } from './telegramService.js';

/**
 * CRM Prospek & Auto Follow-Up Engine (Powered by CS Hotline Kaka)
 */

export function generateAutoFollowUpReply({ name, platform, message }) {
  // Always use Kaka's warm, polite, persuasive female CS persona with instant PIC pricing escalation!
  const kaka = generateKakaCsReply({ senderName: name, message });
  return {
    matched: true,
    source: kaka.routedToPic ? 'CS Hotline Kaka → Eskalasi PIC Mukhsin Hadi' : 'CS Hotline Kaka (Persuasif & Demo)',
    intent: kaka.intent,
    routedToPic: kaka.routedToPic,
    reply: kaka.reply,
  };
}

export function ingestLeadWebhook({ name, contact, platform, interest, sourcePostId = null, autoReply = true, notifyTelegram = true }) {
  const db = getDb();
  const cfg = getUploadConfig();
  const csMode = cfg.hasanCrmAi?.csHotlineMode || 'auto';
  const effectiveAutoReply = Boolean(autoReply) && csMode !== 'manual';

  const cleanName = String(name || 'Prospek Baru').trim();
  const cleanContact = String(contact || '-').trim();
  const cleanPlatform = String(platform || 'website').toLowerCase().trim();
  const cleanInterest = String(interest || 'Tertarik dengan layanan').trim();

  let autoReplyResult = null;
  if (effectiveAutoReply) {
    autoReplyResult = generateAutoFollowUpReply({
      name: cleanName,
      platform: cleanPlatform,
      message: cleanInterest,
    });
  }

  const info = db
    .prepare(`
      INSERT INTO leads (name, contact, platform, interest, status, auto_reply_sent, auto_reply_text, source_post_id)
      VALUES (?, ?, ?, ?, 'New', ?, ?, ?)
    `)
    .run(
      cleanName,
      cleanContact,
      cleanPlatform,
      cleanInterest,
      effectiveAutoReply ? 1 : 0,
      autoReplyResult ? autoReplyResult.reply : null,
      sourcePostId
    );

  // Update daily analytics (real interaction & lead count only)
  const today = new Date().toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO platform_analytics (platform, metric_date, posts_count, impressions, engagements, cta_clicks, leads_generated, conversions)
    VALUES (?, ?, 0, 0, 1, 1, 1, 0)
    ON CONFLICT(platform, metric_date)
    DO UPDATE SET leads_generated = leads_generated + 1, engagements = engagements + 1, cta_clicks = cta_clicks + 1
  `).run(cleanPlatform, today);

  logActivity(
    db,
    'lead',
    `Prospek Baru dari ${cleanPlatform.toUpperCase()}`,
    `${cleanName} (${cleanContact}) — Mode CS: ${csMode.toUpperCase()}, Auto follow-up ${effectiveAutoReply ? 'terkirim' : 'manual'}.`
  );

  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(info.lastInsertRowid);
  syncLeadToSupabase(lead);

  // Dispatch WhatsApp & Email follow-up only when CS Hotline Mode is AUTO
  if (effectiveAutoReply && autoReplyResult?.reply) {
    dispatchHasanWhatsApp({ toNumber: cleanContact, message: autoReplyResult.reply }).catch(() => {});
    dispatchHasanEmail({
      toEmail: cleanContact,
      subject: `Tindak Lanjut Konsultasi — PT. Akademi Profesional Indonesia (AKAPRO)`,
      body: autoReplyResult.reply,
    }).catch(() => {});
  }

  // Send real-time lead notification to Telegram Director
  if (notifyTelegram) {
    sendTelegramLeadNotification({
      eventTitle: '🔔 PROSPEK BARU MASUK (CRM)',
      lead,
      mode: effectiveAutoReply ? 'auto' : 'manual',
      followUpText: autoReplyResult?.reply || '',
      routedToPic: Boolean(autoReplyResult?.routedToPic),
    }).catch(() => {});
  }

  return { lead, autoReply: autoReplyResult, csMode };
}

export function leadsToCsv(leads) {
  const headers = ['ID', 'Nama', 'Kontak', 'Sumber Platform', 'Minat/Pertanyaan', 'Status', 'Auto Reply Terkirim', 'Catatan', 'Tanggal Masuk'];
  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = leads.map((l) =>
    [
      l.id,
      l.name,
      l.contact,
      l.platform,
      l.interest,
      l.status,
      l.auto_reply_sent ? 'Ya' : 'Tidak',
      l.notes || '',
      l.created_at,
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}

