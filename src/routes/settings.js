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
} from '../config/markdownConfig.js';
import { initTelegramBot, sendTelegramTestMessage, getTelegramStatus } from '../services/telegramService.js';
import { testWebsiteCmsConnection } from '../services/uploadService.js';
import { testSupabaseConnection, syncCompanyToSupabase, syncIntegrationToSupabase } from '../services/supabaseSyncService.js';
import { getMcpConfig, saveMcpConfig, getMcpServersWithStatus } from '../services/mcpService.js';

const router = express.Router();

router.get('/all', requireAuth, (req, res) => {
  return res.json({
    uploadConfig: getUploadConfig(),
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
    // Hot-reload Telegram Bot when token/config changes
    const telegramStatus = await initTelegramBot();
    logActivity(null, 'settings', 'upload_config.md Diperbarui', 'Konfigurasi upload-post, Telegram, dan Website CMS disinkronkan.');
    return res.json({ ok: true, uploadConfig: saved, telegramStatus, connectionStatus: getApiConnectionStatus() });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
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

