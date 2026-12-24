import express from 'express';
import { getDb, logActivity } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { LEAD_STATUSES } from '../constants.js';
import {
  ingestLeadWebhook,
  generateAutoFollowUpReply,
  leadsToCsv,
} from '../services/crmService.js';
import {
  runHasanStrategicEvaluation,
  dispatchHasanWhatsApp,
} from '../services/hasanAgentService.js';

const router = express.Router();

// Agent Hasan: Strategic Evaluation & Feedback for Nabil & Anjani
router.post('/hasan/evaluate', requireAuth, async (req, res) => {
  try {
    const evaluation = await runHasanStrategicEvaluation();
    return res.json(evaluation);
  } catch (err) {
    return res.status(500).json({ error: `Gagal menjalankan evaluasi Hasan: ${err.message}` });
  }
});

// Agent Hasan: Test Automatic WhatsApp Follow-Up
router.post('/hasan/test-whatsapp', requireAuth, async (req, res) => {
  const { toNumber, message } = req.body || {};
  const result = await dispatchHasanWhatsApp({
    toNumber: toNumber || '085726112001',
    message:
      message ||
      'Halo! Ini pesan uji otomatis dari Agent AI Hasan (CRM & Follow-Up) PT. Akademi Profesional Indonesia (www.akapro.id).',
  });
  return res.json(result);
});

// Public Webhook endpoint for incoming leads/comments/messages from social media or website forms
router.post('/webhook/incoming', (req, res) => {
  const { name, contact, platform, interest, message, sourcePostId, autoReply = true } = req.body || {};
  const result = ingestLeadWebhook({
    name,
    contact,
    platform,
    interest: interest || message,
    sourcePostId,
    autoReply,
  });
  return res.status(201).json({ ok: true, ...result });
});

// Leads list with filter & search
router.get('/leads', requireAuth, (req, res) => {
  const db = getDb();
  const { platform, status, search } = req.query;

  let sql = 'SELECT * FROM leads WHERE 1=1';
  const params = [];

  if (platform && platform !== 'all') {
    sql += ' AND platform = ?';
    params.push(platform);
  }
  if (status && status !== 'all') {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (search) {
    sql += ' AND (name LIKE ? OR contact LIKE ? OR interest LIKE ? OR notes LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q, q);
  }

  sql += ' ORDER BY id DESC';
  const leads = db.prepare(sql).all(...params);
  return res.json({ leads, statuses: LEAD_STATUSES });
});

// Export Leads to CSV
router.get('/leads/export/csv', requireAuth, (req, res) => {
  const db = getDb();
  const leads = db.prepare('SELECT * FROM leads ORDER BY id DESC').all();
  const csv = leadsToCsv(leads);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="crm-prospek-${new Date().toISOString().slice(0, 10)}.csv"`);
  return res.send('\uFEFF' + csv);
});

router.post('/leads', requireAuth, (req, res) => {
  const { name, contact, platform, interest, autoReply = true } = req.body || {};
  if (!name || !contact) {
    return res.status(400).json({ error: 'Nama dan kontak prospek wajib diisi.' });
  }
  const result = ingestLeadWebhook({ name, contact, platform, interest, autoReply });
  return res.status(201).json(result);
});

router.put('/leads/:id', requireAuth, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { status, notes, name, contact, interest } = req.body || {};

  const existing = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Prospek tidak ditemukan.' });

  db.prepare(`
    UPDATE leads
    SET status = COALESCE(?, status),
        notes = COALESCE(?, notes),
        name = COALESCE(?, name),
        contact = COALESCE(?, contact),
        interest = COALESCE(?, interest),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(status ?? null, notes ?? null, name ?? null, contact ?? null, interest ?? null, id);

  // Track conversion when moved to Closed
  if (status === 'Closed' && existing.status !== 'Closed') {
    const today = new Date().toISOString().slice(0, 10);
    db.prepare(`
      INSERT INTO platform_analytics (platform, metric_date, posts_count, impressions, engagements, cta_clicks, leads_generated, conversions)
      VALUES (?, ?, 0, 0, 0, 0, 0, 1)
      ON CONFLICT(platform, metric_date)
      DO UPDATE SET conversions = conversions + 1
    `).run(existing.platform, today);
    logActivity(db, 'lead', `Prospek Closed: ${existing.name}`, `Konversi berhasil dari platform ${existing.platform}.`);
  }

  const updated = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  return res.json({ lead: updated });
});

router.delete('/leads/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM leads WHERE id = ?').run(Number(req.params.id));
  return res.json({ ok: true });
});

// Auto Follow-Up Rules CRUD
router.get('/rules', requireAuth, (req, res) => {
  const db = getDb();
  const rules = db.prepare('SELECT * FROM followup_rules ORDER BY priority DESC, id DESC').all();
  const knowledgeBase = db.prepare('SELECT * FROM knowledge_base ORDER BY id DESC').all();
  return res.json({ rules, knowledgeBase });
});

router.post('/rules', requireAuth, (req, res) => {
  const db = getDb();
  const { name, platform = 'all', keywords, replyTemplate, ctaLink = '', priority = 50 } = req.body || {};
  if (!name || !keywords || !replyTemplate) {
    return res.status(400).json({ error: 'Nama rule, kata kunci, dan template balasan wajib diisi.' });
  }
  const info = db
    .prepare(`
      INSERT INTO followup_rules (name, platform, keywords, reply_template, cta_link, is_active, priority)
      VALUES (?, ?, ?, ?, ?, 1, ?)
    `)
    .run(name, platform, keywords, replyTemplate, ctaLink, Number(priority) || 50);

  const rule = db.prepare('SELECT * FROM followup_rules WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ rule });
});

router.put('/rules/:id', requireAuth, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { name, platform, keywords, replyTemplate, ctaLink, isActive, priority } = req.body || {};
  db.prepare(`
    UPDATE followup_rules
    SET name = COALESCE(?, name),
        platform = COALESCE(?, platform),
        keywords = COALESCE(?, keywords),
        reply_template = COALESCE(?, reply_template),
        cta_link = COALESCE(?, cta_link),
        is_active = COALESCE(?, is_active),
        priority = COALESCE(?, priority),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    name ?? null,
    platform ?? null,
    keywords ?? null,
    replyTemplate ?? null,
    ctaLink ?? null,
    isActive === undefined ? null : isActive ? 1 : 0,
    priority ?? null,
    id
  );
  const rule = db.prepare('SELECT * FROM followup_rules WHERE id = ?').get(id);
  return res.json({ rule });
});

router.delete('/rules/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM followup_rules WHERE id = ?').run(Number(req.params.id));
  return res.json({ ok: true });
});

// Knowledge Base CRUD
router.post('/knowledge-base', requireAuth, (req, res) => {
  const db = getDb();
  const { category = 'Umum', question, answer, keywords } = req.body || {};
  if (!question || !answer || !keywords) {
    return res.status(400).json({ error: 'Pertanyaan, jawaban, dan kata kunci wajib diisi.' });
  }
  const info = db
    .prepare('INSERT INTO knowledge_base (category, question, answer, keywords) VALUES (?, ?, ?, ?)')
    .run(category, question, answer, keywords);
  const item = db.prepare('SELECT * FROM knowledge_base WHERE id = ?').get(info.lastInsertRowid);
  return res.status(201).json({ item });
});

router.delete('/knowledge-base/:id', requireAuth, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM knowledge_base WHERE id = ?').run(Number(req.params.id));
  return res.json({ ok: true });
});

// Test Auto Follow-Up AI response without saving
router.post('/test-reply', requireAuth, (req, res) => {
  const { name = 'Calon Klien', platform = 'instagram', message = '' } = req.body || {};
  const result = generateAutoFollowUpReply({ name, platform, message });
  return res.json(result);
});

export default router;

