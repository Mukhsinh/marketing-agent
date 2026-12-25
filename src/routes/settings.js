import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { logActivity, getCompanySettings, updateCompanySettings, ROOT_DIR } from '../db/database.js';
import {
  getUploadConfig,
  saveUploadConfig,
  getStyleReference,
  saveStyleReference,
  getTitleRequirement,
  saveTitleRequirement,
  getApiConnectionStatus,
  isPlaceholderValue,
} from '../config/markdownConfig.js';
import {
  initTelegramBot,
  sendTelegramTestMessage,
  getTelegramStatus,
  processTelegramWebhookUpdate,
  registerTelegramWebhookUrl,
} from '../services/telegramService.js';
import { testWebsiteCmsConnection } from '../services/uploadService.js';
import {
  testSupabaseConnection,
  syncCompanyToSupabase,
  syncIntegrationToSupabase,
  syncMasterUploadConfigToSupabase,
  hydrateStateFromSupabase,
} from '../services/supabaseSyncService.js';
import { getMcpConfig, saveMcpConfig, getMcpServersWithStatus } from '../services/mcpService.js';

const router = express.Router();

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);

router.get('/all', requireAuth, async (req, res) => {
  let cfg = getUploadConfig();
  if (IS_SERVERLESS || isPlaceholderValue(cfg.apiKey) || isPlaceholderValue(cfg.aiAgent?.apiKey)) {
    await hydrateStateFromSupabase(true).catch(() => {});
    cfg = getUploadConfig();
  }
  return res.json({
    uploadConfig: cfg,
    styleReference: getStyleReference(),
    titleRequirement: getTitleRequirement(),
    mcpServers: getMcpServersWithStatus(),
    telegramStatus: getTelegramStatus(),
    connectionStatus: getApiConnectionStatus(),
    companySettings: getCompanySettings(),
  });
});

// Company Letterhead (Kop Perusahaan & Logo) Endpoints
router.get('/company', requireAuth, (req, res) => {
  return res.json({ company: getCompanySettings() });
});

router.put('/company', requireAuth, (req, res) => {
  try {
    const updated = updateCompanySettings(req.body || {});
    syncCompanyToSupabase(updated);
    logActivity(null, 'settings', 'Pengaturan Perusahaan Diperbarui', `${updated.company_name} (${updated.website})`);
    return res.json({ ok: true, company: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/company/logo', requireAuth, (req, res) => {
  try {
    const { dataUrl, fileName = 'company-logo.png' } = req.body || {};
    if (!dataUrl || !String(dataUrl).startsWith('data:image/')) {
      return res.status(400).json({ error: 'Format file logo harus berupa gambar (PNG/JPG/WEBP).' });
    }
    const match = String(dataUrl).match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!match) return res.status(400).json({ error: 'Data base64 logo tidak valid.' });
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1].replace(/[^a-z0-9]/gi, '');
    const safeName = `company-logo-custom.${ext}`;
    const destPath = path.join(ROOT_DIR, 'public', safeName);
    fs.writeFileSync(destPath, Buffer.from(match[2], 'base64'));

    const updated = updateCompanySettings({ logo_url: `/${safeName}?t=${Date.now()}` });
    logActivity(null, 'settings', 'Logo Perusahaan Diperbarui', `Logo baru tersimpan di public/${safeName}`);
    return res.json({ ok: true, company: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/upload-config', requireAuth, async (req, res) => {
  try {
    const { data, content } = req.body || {};
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'Payload konfigurasi upload_config.md tidak valid.' });
    }
    const saved = saveUploadConfig(data, content);
    // Persist full master config to Supabase Cloud so Netlify serverless functions stay 100% autonomous 24/7!
    const cloudSync = await syncMasterUploadConfigToSupabase(data).catch((err) => ({ ok: false, error: err.message }));
    // Hot-reload Telegram Bot when token/config changes (local mode; serverless uses webhook)
    const telegramStatus = IS_SERVERLESS ? { connected: true, mode: 'webhook' } : await initTelegramBot();
    logActivity(
      null,
      'settings',
      'upload_config.md Diperbarui',
      cloudSync?.ok
        ? 'Konfigurasi API & CS Hotline tersimpan lokal dan tersinkronisasi ke Supabase Cloud.'
        : `Konfigurasi tersimpan lokal, namun sinkronisasi Supabase terkendala: ${cloudSync?.error || 'unknown'}`
    );
    return res.json({
      ok: true,
      cloudSynced: Boolean(cloudSync?.ok),
      cloudSyncError: cloudSync?.ok ? null : (cloudSync?.error || 'Gagal sinkron ke Supabase Cloud'),
      uploadConfig: saved,
      telegramStatus,
      connectionStatus: getApiConnectionStatus(),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Public Serverless Telegram Webhook (for 24/7 Approve / Regenerate / Reject on Netlify)
router.post('/telegram-webhook', async (req, res) => {
  try {
    const result = await processTelegramWebhookUpdate(req.body || {});
    return res.json(result);
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message });
  }
});

// Superadmin 1-click register Telegram Webhook to Netlify domain
router.post('/register-telegram-webhook', requireAuth, async (req, res) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const webhookUrl = req.body?.webhookUrl || `${proto}://${host}/api/settings/telegram-webhook`;
  const result = await registerTelegramWebhookUrl(webhookUrl);
  return res.json(result);
});

router.put('/style-reference', requireAuth, (req, res) => {
  try {
    const { data, content } = req.body || {};
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'Payload style_reference.md tidak valid.' });
    }
    const saved = saveStyleReference(data, content);
    logActivity(null, 'settings', 'style_reference.md Diperbarui', 'Referensi gaya visual dan warna brand berhasil disimpan.');
    return res.json({ ok: true, styleReference: saved });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/title-requirement', requireAuth, (req, res) => {
  try {
    const { data, content } = req.body || {};
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'Payload title_requirement.md tidak valid.' });
    }
    const saved = saveTitleRequirement(data, content);
    logActivity(null, 'settings', 'title_requirement.md Diperbarui', 'Aturan tone, hashtag, dan template CTA per platform berhasil disimpan.');
    return res.json({ ok: true, titleRequirement: saved });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/test-telegram', requireAuth, async (req, res) => {
  const result = await sendTelegramTestMessage();
  return res.json(result);
});

router.post('/test-cms', requireAuth, async (req, res) => {
  const result = await testWebsiteCmsConnection();
  return res.json(result);
});

router.post('/test-supabase', requireAuth, async (req, res) => {
  const result = await testSupabaseConnection();
  return res.json(result);
});

// Live Diagnostics for ALL installed API Keys with exact durationMs & error causes
router.post('/live-diagnostics', requireAuth, async (req, res) => {
  const cfg = getUploadConfig();

  const probe = async (id, label, role, fn) => {
    const t0 = Date.now();
    try {
      const r = await fn();
      return {
        id,
        label,
        role,
        ok: Boolean(r.ok),
        color: r.ok ? 'green' : 'red',
        durationMs: Date.now() - t0,
        detail: r.detail || (r.ok ? 'Terkoneksi normal' : 'Gagal'),
        cause: r.ok ? null : (r.cause || r.detail),
      };
    } catch (err) {
      return {
        id,
        label,
        role,
        ok: false,
        color: 'red',
        durationMs: Date.now() - t0,
        detail: err.message,
        cause: err.message,
      };
    }
  };

  const results = await Promise.all([
    probe('supabase', 'Supabase Cloud', 'Database & Analitik', async () => {
      if (isPlaceholderValue(cfg.supabase.url) || isPlaceholderValue(cfg.supabase.serviceRoleKey)) {
        return { ok: false, cause: 'URL / Service Role Key belum diisi' };
      }
      const r = await fetch(`${cfg.supabase.url}/rest/v1/company_settings?select=id&limit=1`, {
        headers: { apikey: cfg.supabase.serviceRoleKey, Authorization: `Bearer ${cfg.supabase.serviceRoleKey}` },
      });
      return { ok: r.ok, detail: `HTTP ${r.status} • Project ${cfg.supabase.projectRef}`, cause: r.ok ? null : `HTTP ${r.status}` };
    }),
    probe('nabil_gemini', 'Nabil (Gemini AI)', 'Riset & Regulasi RS', async () => {
      if (isPlaceholderValue(cfg.aiAgent.apiKey)) return { ok: false, cause: 'Gemini API Key Nabil belum dipasang' };
      const model = cfg.aiAgent.model || 'gemini-3-flash-preview';
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.aiAgent.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: 'ok' }] }], generationConfig: { maxOutputTokens: 5 } }),
        }
      );
      const txt = await r.text();
      return { ok: r.ok, detail: `Model ${model} • HTTP ${r.status}`, cause: r.ok ? null : `HTTP ${r.status}: ${txt.slice(0, 120)}` };
    }),
    probe('anjani_creative', 'Anjani (Kreatif AI)', 'Copywriting & Artikel', async () => {
      const key = cfg.anjaniCreative.geminiApiKey || cfg.aiAgent.apiKey;
      if (isPlaceholderValue(key)) return { ok: false, cause: 'API Key Anjani belum dipasang' };
      const model = cfg.anjaniCreative.model || 'gemini-3-flash-preview';
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: 'ok' }] }], generationConfig: { maxOutputTokens: 5 } }),
        }
      );
      const txt = await r.text();
      return { ok: r.ok, detail: `${cfg.anjaniCreative.provider.toUpperCase()} (${model}) • HTTP ${r.status}`, cause: r.ok ? null : `HTTP ${r.status}: ${txt.slice(0, 120)}` };
    }),
    probe('nano_banana', 'Nano Banana Pro', 'Poster & Video 30s', async () => {
      if (isPlaceholderValue(cfg.nanoBanana.apiKey)) return { ok: false, cause: 'Nano Banana API Key belum diisi' };
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cfg.nanoBanana.apiKey)}`
      );
      return { ok: r.ok, detail: `Nano Banana Key Valid • HTTP ${r.status}`, cause: r.ok ? null : `HTTP ${r.status}: Key ditolak` };
    }),
    probe('google_drive', 'Google Drive Storage', 'Penyimpanan Media', async () => {
      if (!cfg.googleDrive.enabled || isPlaceholderValue(cfg.googleDrive.webhookUrl)) {
        return { ok: false, cause: 'Google Drive belum diaktifkan / Webhook URL kosong' };
      }
      const r = await fetch(cfg.googleDrive.webhookUrl, { method: 'GET' });
      return { ok: r.status < 500, detail: `Folder ${cfg.googleDrive.folderId} • HTTP ${r.status}`, cause: r.status < 500 ? null : `HTTP ${r.status}` };
    }),
    probe('telegram', 'Direktur Mukhsin (Telegram)', 'Otorisasi Approval', async () => {
      if (isPlaceholderValue(cfg.telegram.botToken)) return { ok: false, cause: 'Bot Token Telegram belum dipasang' };
      if (!cfg.telegram.botToken.includes(':')) {
        return { ok: false, cause: 'Format Bot Token tidak lengkap (kurang angka Bot ID sebelum tanda ":", contoh: 1234567890:AAEtWDD...)' };
      }
      const r = await fetch(`https://api.telegram.org/bot${cfg.telegram.botToken}/getMe`);
      const d = await r.json().catch(() => ({}));
      return { ok: Boolean(d.ok), detail: d.ok ? `@${d.result?.username} aktif` : `HTTP ${r.status}`, cause: d.ok ? null : (d.description || 'Token Telegram tidak valid') };
    }),
    probe('upload_post', 'Sarah (Upload-Post)', 'Auto-Post Medsos', async () => {
      if (isPlaceholderValue(cfg.apiKey)) return { ok: false, cause: 'API Key Upload-Post belum diisi' };
      const r = await fetch('https://api.upload-post.com/api/uploadposts/users', {
        headers: { Authorization: `Apikey ${cfg.apiKey}` },
      });
      const d = await r.json().catch(() => ({}));
      const prof = (d.profiles || [])[0];
      const igHandle = prof?.social_accounts?.instagram?.handle || '';
      return {
        ok: Boolean(r.ok && d.success),
        detail: d.success ? `Profile "${cfg.profileUser}" • IG @${igHandle || 'ready'}` : `HTTP ${r.status}`,
        cause: d.success ? null : 'API Key Upload-Post ditolak',
      };
    }),
    probe('hasan_whatsapp', 'Kaka (Fonnte WA)', 'Auto Follow-Up WA', async () => {
      if (!cfg.hasanCrmAi.whatsappEnabled || isPlaceholderValue(cfg.hasanCrmAi.whatsappApiToken)) {
        return { ok: false, cause: 'WhatsApp Gateway Hasan belum diaktifkan / Token kosong' };
      }
      const r = await fetch('https://api.fonnte.com/device', {
        method: 'POST',
        headers: { Authorization: cfg.hasanCrmAi.whatsappApiToken },
      });
      const d = await r.json().catch(() => ({}));
      const ok = Boolean(r.ok && d.device_status === 'connect');
      return { ok, detail: ok ? `WA ${d.device} Connected` : `Status: ${d.device_status || 'disconnected'}`, cause: ok ? null : (d.reason || 'Perangkat WA belum terhubung') };
    }),
    probe('website_cms', 'Website akapro.id/#artikel', 'Publikasi Artikel', async () => {
      if (isPlaceholderValue(cfg.websiteCms.apiToken)) {
        return { ok: false, cause: 'API Token Website CMS akapro.id masih placeholder (gunakan Live Feed JSON atau pasang token)' };
      }
      const r = await fetch(cfg.websiteCms.endpointUrl, { method: 'HEAD' }).catch(() => ({ status: 500 }));
      return { ok: r.status < 500, detail: `HTTP ${r.status}`, cause: r.status < 500 ? null : 'Endpoint tidak merespons' };
    }),
  ]);

  return res.json({
    ok: true,
    checkedAt: new Date().toISOString(),
    passedCount: results.filter((x) => x.ok).length,
    totalCount: results.length,
    results,
  });
});

// MCP Integration Panel Endpoints
router.get('/mcp', requireAuth, (req, res) => {
  return res.json({
    raw: getMcpConfig(),
    servers: getMcpServersWithStatus(),
  });
});

router.put('/mcp', requireAuth, (req, res) => {
  try {
    const { mcpServers } = req.body || {};
    if (!mcpServers || typeof mcpServers !== 'object') {
      return res.status(400).json({ error: 'Format mcpServers tidak valid.' });
    }
    saveMcpConfig({ mcpServers });
    logActivity(null, 'mcp', 'Konfigurasi MCP Diperbarui', `Total ${Object.keys(mcpServers).length} server MCP tersimpan di mcp_config.json.`);
    return res.json({ ok: true, servers: getMcpServersWithStatus() });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;

