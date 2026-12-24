import { getDb, logActivity } from '../db/database.js';
import { getTitleRequirement } from '../config/markdownConfig.js';
import { syncLeadToSupabase } from './supabaseSyncService.js';
import { dispatchHasanWhatsApp, dispatchHasanEmail } from './hasanAgentService.js';

/**
 * CRM Prospek & Auto Follow-Up Engine
 * - Handles incoming inquiries/comments/messages via Webhook or Dashboard
 * - Matches against Auto Follow-Up Rules & Knowledge Base
 * - Stores leads neatly in SQLite + exports CSV
 */

export function generateAutoFollowUpReply({ name, platform, message }) {
  const db = getDb();
  const textLower = String(message || '').toLowerCase();
  const platLower = String(platform || 'all').toLowerCase();

  // 1. Check active Auto Follow-Up Rules ordered by priority
  const rules = db
    .prepare(`SELECT * FROM followup_rules WHERE is_active = 1 ORDER BY priority DESC, id ASC`)
    .all();

  for (const rule of rules) {
    if (rule.platform !== 'all' && rule.platform.toLowerCase() !== platLower) continue;
    const keywords = String(rule.keywords || '')
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    const matched = keywords.some((kw) => textLower.includes(kw));
    if (matched) {
      db.prepare(`UPDATE followup_rules SET triggered_count = triggered_count + 1 WHERE id = ?`).run(rule.id);
      const reply = rule.reply_template
        .replace(/\{\{name\}\}/gi, name || 'Kak')
        .replace(/\{\{platform\}\}/gi, platform || 'media sosial')
        .replace(/\{\{cta_link\}\}/gi, rule.cta_link || 'https://websiteanda.com');

      return {
        matched: true,
        source: `Rule: ${rule.name}`,
        ruleId: rule.id,
        reply,
      };
    }
  }

  // 2. Fallback to Business Knowledge Base
  const kbItems = db.prepare(`SELECT * FROM knowledge_base WHERE is_active = 1`).all();
  for (const kb of kbItems) {
    const keywords = String(kb.keywords || '')
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    if (keywords.some((kw) => textLower.includes(kw))) {
      return {
        matched: true,
        source: `Knowledge Base: ${kb.category}`,
        kbId: kb.id,
        reply: `Halo ${name || 'Kak'}! Terima kasih sudah menghubungi kami melalui ${platform || 'kanal kami'}. ${kb.answer} Jika ingin diskusi lebih lanjut, silakan balas pesan ini ya!`,
      };
    }
  }

  // 3. Default AI polite fallback using global brand rules
  const req = getTitleRequirement();
  const defaultCta =
    req.data?.global_rules?.default_cta || 'Pelajari selengkapnya & konsultasi gratis melalui website kami!';
  return {
    matched: false,
    source: 'Default AI Auto Follow-Up',
    reply: `Halo ${name || 'Kak'}! Terima kasih atas pesan Anda mengenai "${String(message || '').slice(0, 80)}". Tim kami telah mencatat pertanyaan Anda dan akan segera menindaklanjuti. ${defaultCta}`,
  };
}

export function ingestLeadWebhook({ name, contact, platform, interest, sourcePostId = null, autoReply = true }) {
  const db = getDb();
  const cleanName = String(name || 'Prospek Baru').trim();
  const cleanContact = String(contact || '-').trim();
  const cleanPlatform = String(platform || 'website').toLowerCase().trim();
  const cleanInterest = String(interest || 'Tertarik dengan layanan').trim();

  let autoReplyResult = null;
  if (autoReply) {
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
      autoReply ? 1 : 0,
      autoReplyResult ? autoReplyResult.reply : null,
      sourcePostId
    );

  // Update daily analytics
  const today = new Date().toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO platform_analytics (platform, metric_date, posts_count, impressions, engagements, cta_clicks, leads_generated, conversions)
    VALUES (?, ?, 0, 0, 1, 1, 1, 0)
    ON CONFLICT(platform, metric_date)
    DO UPDATE SET leads_generated = leads_generated + 1, engagements = engagements + 1
  `).run(cleanPlatform, today);

  logActivity(
    db,
    'lead',
    `Prospek Baru dari ${cleanPlatform.toUpperCase()}`,
    `${cleanName} (${cleanContact}) — Auto follow-up ${autoReply ? 'terkirim' : 'dinonaktifkan'}.`
  );

  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(info.lastInsertRowid);
  syncLeadToSupabase(lead);

  // Hasan automatically dispatches WhatsApp & Email follow-up in background when configured!
  if (autoReply && autoReplyResult?.reply) {
    dispatchHasanWhatsApp({ toNumber: cleanContact, message: autoReplyResult.reply }).catch(() => {});
    dispatchHasanEmail({
      toEmail: cleanContact,
      subject: `Tindak Lanjut Konsultasi — PT. Akademi Profesional Indonesia (AKAPRO)`,
      body: autoReplyResult.reply,
    }).catch(() => {});
  }

  return { lead, autoReply: autoReplyResult };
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

