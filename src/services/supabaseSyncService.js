import { getUploadConfig, saveUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';
import { getDb } from '../db/database.js';

let lastHydratedAt = 0;
let hydratingPromise = null;
const HYDRATE_TTL_MS = 60 * 1000; // Re-hydrate API keys & schedules every 60s across Lambda containers

/**
 * Supabase Cloud Sync Service
 * Syncs structured operational data ONLY (analytics, API integrations, CRM leads,
 * schedules, company settings, campaign metadata & Google Drive URLs).
 * NEVER uploads binary images or videos to Supabase!
 */

function getSupabaseHeaders() {
  const cfg = getUploadConfig();
  const sb = cfg.supabase || {};
  if (isPlaceholderValue(sb.url) || isPlaceholderValue(sb.serviceRoleKey)) return null;
  return {
    baseUrl: sb.url.replace(/\/+$/, ''),
    headers: {
      apikey: sb.serviceRoleKey,
      Authorization: `Bearer ${sb.serviceRoleKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
  };
}

async function upsertRow(table, payload, onConflict = '', timeoutMs = 4500) {
  const conn = getSupabaseHeaders();
  if (!conn) return { ok: false, skipped: true };
  try {
    const url = `${conn.baseUrl}/rest/v1/${table}${onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : ''}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: conn.headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[SupabaseSync] ${table} upsert HTTP ${res.status}:`, errText.slice(0, 240));
      return { ok: false, status: res.status, error: errText.slice(0, 240) };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    console.warn(`[SupabaseSync] ${table} sync warning:`, err.message);
    return { ok: false, error: err.message };
  }
}

function normalizeIsoTimestamp(val) {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;
  if (s.includes('T')) return s;
  return `${s.replace(' ', 'T')}Z`;
}

export function syncCampaignToSupabase(campaign) {
  if (!campaign) return Promise.resolve({ ok: false, skipped: true });
  return upsertRow(
    'campaigns',
    {
      local_id: campaign.id,
      topic: campaign.topic,
      content_format: campaign.content_format || 'poster_and_video',
      cta_goal: campaign.cta_goal || '',
      cta_url: campaign.cta_url || '',
      ai_title: campaign.ai_title,
      ai_summary: campaign.ai_summary || '',
      ai_article_html: campaign.ai_article_html || '',
      gdrive_poster_url: campaign.gdrive_poster_url || null,
      gdrive_video_url: campaign.gdrive_video_url || null,
      status: campaign.status,
      telegram_message_id: campaign.telegram_message_id || null,
      approved_by: campaign.approved_by || null,
      created_by: campaign.created_by || 'admin',
      updated_at: new Date().toISOString(),
    },
    'local_id'
  );
}

export async function deleteCampaignFromSupabase(localId) {
  const conn = getSupabaseHeaders();
  if (!conn) return { ok: false, skipped: true };
  try {
    const res = await fetch(`${conn.baseUrl}/rest/v1/campaigns?local_id=eq.${encodeURIComponent(localId)}`, {
      method: 'DELETE',
      headers: conn.headers,
      signal: AbortSignal.timeout(4000),
    });
    return { ok: res.ok };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export function syncLeadToSupabase(lead) {
  if (!lead) return;
  upsertRow(
    'leads',
    {
      local_id: lead.id,
      name: lead.name,
      contact: lead.contact,
      platform: lead.platform,
      interest: lead.interest,
      status: lead.status,
      auto_reply_sent: Boolean(lead.auto_reply_sent),
      auto_reply_text: lead.auto_reply_text || null,
      notes: lead.notes || '',
      updated_at: new Date().toISOString(),
    },
    'local_id'
  );
}

export function syncAnalyticsToSupabase({ platform, metricDate, postsCount, impressions, engagements, ctaClicks, leadsGenerated, conversions }) {
  upsertRow(
    'platform_analytics',
    {
      platform,
      metric_date: metricDate,
      posts_count: postsCount || 0,
      impressions: impressions || 0,
      engagements: engagements || 0,
      cta_clicks: ctaClicks || 0,
      leads_generated: leadsGenerated || 0,
      conversions: conversions || 0,
    },
    'platform,metric_date'
  );
}

export function syncCompanyToSupabase(company) {
  if (!company) return;
  upsertRow(
    'company_settings',
    {
      id: 1,
      company_name: company.company_name,
      short_name: company.short_name,
      ecosystem_name: company.ecosystem_name,
      tagline: company.tagline,
      address: company.address,
      legal_info: company.legal_info,
      pic_name: company.pic_name,
      whatsapp: company.whatsapp,
      website: company.website,
      article_url: company.article_url,
      logo_url: company.logo_url,
      updated_at: new Date().toISOString(),
    },
    'id'
  );
}

export function syncIntegrationToSupabase(key, category, configObj, isConnected) {
  return upsertRow(
    'api_integrations',
    {
      key,
      category,
      config_json: configObj,
      is_connected: Boolean(isConnected),
      updated_at: new Date().toISOString(),
    },
    'key'
  );
}

export function syncMasterUploadConfigToSupabase(configData) {
  if (!configData || typeof configData !== 'object') return Promise.resolve({ ok: false });
  return syncIntegrationToSupabase('upload_config_master', 'master_config', configData, true);
}

export function syncAutoScheduleToSupabase(row) {
  if (!row) return Promise.resolve({ ok: false });
  let platformsArr = ['x', 'linkedin', 'instagram', 'website'];
  try {
    const parsed = typeof row.platforms_json === 'string' ? JSON.parse(row.platforms_json) : row.platforms_json;
    if (Array.isArray(parsed) && parsed.length) platformsArr = parsed;
  } catch {
    // keep default
  }
  return upsertRow(
    'auto_schedules',
    {
      local_id: Number(row.id),
      name: row.name,
      pillar: row.pillar || 'rotate',
      content_format: row.content_format || 'poster_only',
      platforms_json: platformsArr,
      cron_expression: row.cron_expression,
      schedule_label: row.schedule_label,
      require_approval: Boolean(row.require_approval !== 0),
      is_active: Boolean(row.is_active !== 0),
      last_run_at: normalizeIsoTimestamp(row.last_run_at),
    },
    'local_id'
  );
}

export async function deleteAutoScheduleFromSupabase(localId) {
  const conn = getSupabaseHeaders();
  if (!conn) return { ok: false, skipped: true };
  try {
    const res = await fetch(`${conn.baseUrl}/rest/v1/auto_schedules?local_id=eq.${encodeURIComponent(localId)}`, {
      method: 'DELETE',
      headers: conn.headers,
      signal: AbortSignal.timeout(4000),
    });
    return { ok: res.ok };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function applyAutoSchedulesToLocalDb(db, schedRows, pruneMissing = false) {
  if (!Array.isArray(schedRows)) return 0;
  let count = 0;
  const remoteIds = new Set();

  for (const s of schedRows) {
    const targetId = Number(s.local_id ?? s.id);
    if (!Number.isFinite(targetId) || targetId <= 0) continue;
    remoteIds.add(targetId);

    const platformsStr = typeof s.platforms_json === 'string'
      ? s.platforms_json
      : JSON.stringify(Array.isArray(s.platforms_json) ? s.platforms_json : ['x', 'linkedin', 'instagram', 'website']);

    const exists = db.prepare('SELECT id FROM auto_schedules WHERE id = ?').get(targetId);
    if (exists) {
      db.prepare(`
        UPDATE auto_schedules
        SET name = ?, pillar = ?, content_format = ?, platforms_json = ?,
            cron_expression = ?, schedule_label = ?, require_approval = ?, is_active = ?,
            last_run_at = COALESCE(?, last_run_at)
        WHERE id = ?
      `).run(
        s.name,
        s.pillar || 'rotate',
        s.content_format || 'poster_only',
        platformsStr,
        s.cron_expression,
        s.schedule_label,
        s.require_approval ? 1 : 0,
        s.is_active ? 1 : 0,
        s.last_run_at || null,
        targetId
      );
    } else {
      db.prepare(`
        INSERT INTO auto_schedules (id, name, pillar, content_format, platforms_json, cron_expression, schedule_label, require_approval, is_active, last_run_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        targetId,
        s.name,
        s.pillar || 'rotate',
        s.content_format || 'poster_only',
        platformsStr,
        s.cron_expression,
        s.schedule_label,
        s.require_approval ? 1 : 0,
        s.is_active ? 1 : 0,
        s.last_run_at || null
      );
    }
    count++;
  }

  if (pruneMissing) {
    const localRows = db.prepare('SELECT id FROM auto_schedules').all();
    for (const lr of localRows) {
      if (!remoteIds.has(Number(lr.id))) {
        db.prepare('DELETE FROM auto_schedules WHERE id = ?').run(lr.id);
      }
    }
  }

  return count;
}

export async function syncAutoSchedulesFromSupabase({ pruneMissing = false } = {}) {
  const conn = getSupabaseHeaders();
  if (!conn) return { ok: false, skipped: true, count: 0 };
  try {
    const res = await fetch(`${conn.baseUrl}/rest/v1/auto_schedules?select=*&order=local_id.asc`, {
      headers: conn.headers,
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return { ok: false, status: res.status, count: 0 };
    const schedRows = await res.json();
    const db = getDb();
    if (db.setBatchMode) db.setBatchMode(true);
    const count = applyAutoSchedulesToLocalDb(db, schedRows, pruneMissing);
    if (db.setBatchMode) db.setBatchMode(false);
    return { ok: true, count };
  } catch (err) {
    console.warn('[SupabaseSync] Fetch auto_schedules warning:', err.message);
    return { ok: false, error: err.message, count: 0 };
  }
}

export async function syncCampaignsFromSupabase() {
  const conn = getSupabaseHeaders();
  if (!conn) return { ok: false, skipped: true, count: 0 };
  try {
    const res = await fetch(`${conn.baseUrl}/rest/v1/campaigns?select=*&order=id.desc&limit=50`, {
      headers: conn.headers,
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return { ok: false, status: res.status, count: 0 };
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) return { ok: true, count: 0 };

    const db = getDb();
    if (db.setBatchMode) db.setBatchMode(true);
    let count = 0;
    for (const c of rows) {
      const targetId = Number(c.local_id ?? c.id);
      if (!Number.isFinite(targetId) || targetId <= 0) continue;
      const exists = db.prepare('SELECT id FROM campaigns WHERE id = ?').get(targetId);
      if (!exists) {
        db.prepare(`
          INSERT INTO campaigns (
            id, topic, cta_goal, cta_url, aspect_ratio, content_format,
            image_url, gdrive_poster_url, video_url, gdrive_video_url,
            ai_title, ai_summary, ai_article_html, platform_contents_json,
            status, telegram_message_id, approved_by, created_by, created_at, updated_at
          ) VALUES (?, ?, ?, ?, '2:3', ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?, COALESCE(?, datetime('now')), COALESCE(?, datetime('now')))
        `).run(
          targetId,
          c.topic || 'Kampanye AKAPRO',
          c.cta_goal || '',
          c.cta_url || '',
          c.content_format || 'poster_only',
          c.gdrive_poster_url || null,
          c.gdrive_poster_url || null,
          c.gdrive_video_url || null,
          c.gdrive_video_url || null,
          c.ai_title || c.topic || 'Kampanye AKAPRO',
          c.ai_summary || '',
          c.ai_article_html || '',
          c.status || 'pending_approval',
          c.telegram_message_id || null,
          c.approved_by || null,
          c.created_by || 'admin',
          c.created_at || null,
          c.updated_at || null
        );
        count++;
      } else {
        db.prepare(`
          UPDATE campaigns
          SET status = COALESCE(?, status),
              gdrive_poster_url = COALESCE(?, gdrive_poster_url),
              gdrive_video_url = COALESCE(?, gdrive_video_url),
              telegram_message_id = COALESCE(?, telegram_message_id),
              approved_by = COALESCE(?, approved_by)
          WHERE id = ?
        `).run(
          c.status || null,
          c.gdrive_poster_url || null,
          c.gdrive_video_url || null,
          c.telegram_message_id || null,
          c.approved_by || null,
          targetId
        );
      }
    }
    if (db.setBatchMode) db.setBatchMode(false);
    return { ok: true, count };
  } catch (err) {
    console.warn('[SupabaseSync] Fetch campaigns warning:', err.message);
    return { ok: false, error: err.message, count: 0 };
  }
}

/**
 * Two-Way Cloud Hydration for Netlify Serverless 24/7 Autonomous Operation.
 * Loads master upload_config (all API keys & CS Hotline settings), company_settings,
 * and auto_schedules from Supabase Cloud into local /tmp storage on cold start.
 */
export async function hydrateStateFromSupabase(force = false) {
  if (!force && lastHydratedAt > 0 && Date.now() - lastHydratedAt < HYDRATE_TTL_MS) {
    return { ok: true, cached: true };
  }
  if (hydratingPromise && !force) return hydratingPromise;

  const conn = getSupabaseHeaders();
  if (!conn) return { ok: false, skipped: true, reason: 'Supabase env/config belum tersedia' };

  hydratingPromise = (async () => {
    const stats = { configHydrated: false, schedulesHydrated: 0, companyHydrated: false };
    try {
      const fetchJson = async (url) => {
        const r = await fetch(url, { headers: conn.headers, signal: AbortSignal.timeout(6000) });
        return r.ok ? r.json() : null;
      };

      // Execute all 3 Supabase reads IN PARALLEL for ultra-fast cold start!
      const [cfgRows, compRows, schedRows] = await Promise.all([
        fetchJson(`${conn.baseUrl}/rest/v1/api_integrations?key=eq.upload_config_master&select=config_json&limit=1`).catch(() => null),
        fetchJson(`${conn.baseUrl}/rest/v1/company_settings?id=eq.1&limit=1`).catch(() => null),
        fetchJson(`${conn.baseUrl}/rest/v1/auto_schedules?select=*&order=local_id.asc`).catch(() => null),
      ]);

      // 1. Hydrate Master Upload Config (ALL API Keys: Gemini, ChatGPT, Nano Banana, GDrive, Telegram, Upload-Post, Fonnte WA)
      if (cfgRows?.[0]?.config_json && typeof cfgRows[0].config_json === 'object') {
        saveUploadConfig(cfgRows[0].config_json);
        stats.configHydrated = true;
      }

      const db = getDb();
      if (db.setBatchMode) db.setBatchMode(true);

      // 2. Hydrate Company Settings
      const c = compRows?.[0];
      if (c && c.company_name) {
        db.prepare(`
          UPDATE company_settings
          SET company_name = ?, short_name = ?, ecosystem_name = ?, tagline = ?, address = ?,
              legal_info = ?, pic_name = ?, whatsapp = ?, website = ?, article_url = ?, logo_url = ?
          WHERE id = 1
        `).run(
          c.company_name,
          c.short_name || 'AKAPRO',
          c.ecosystem_name || 'PINTARKITA',
          c.tagline || '',
          c.address || '',
          c.legal_info || '',
          c.pic_name || 'Mukhsin Hadi',
          c.whatsapp || '085726112001',
          c.website || 'https://www.akapro.id',
          c.article_url || 'https://www.akapro.id/#artikel',
          c.logo_url || '/Logo PT Akademi Profesional Indonesia.jpeg'
        );
        stats.companyHydrated = true;
      }

      // 3. Hydrate Auto-Schedules
      if (Array.isArray(schedRows)) {
        stats.schedulesHydrated = applyAutoSchedulesToLocalDb(db, schedRows, false);
      }

      if (db.setBatchMode) db.setBatchMode(false);
      // Only cache hydration window if master API config was actually hydrated!
      if (stats.configHydrated) {
        lastHydratedAt = Date.now();
      }
      return { ok: true, ...stats };
    } catch (err) {
      console.warn('[SupabaseHydrate] Warning:', err.message);
      return { ok: false, error: err.message, ...stats };
    } finally {
      hydratingPromise = null;
    }
  })();

  return hydratingPromise;
}

export async function testSupabaseConnection() {
  const conn = getSupabaseHeaders();
  if (!conn) return { ok: false, message: 'URL atau Service Role Key Supabase belum dipasang.' };
  try {
    const res = await fetch(`${conn.baseUrl}/rest/v1/company_settings?select=id,company_name&limit=1`, {
      headers: conn.headers,
    });
    if (!res.ok) return { ok: false, message: `Supabase HTTP ${res.status}` };
    return { ok: true, message: 'Terhubung ke Supabase Cloud (wbwabxsnkgepqdknfxho) & tabel siap!' };
  } catch (err) {
    return { ok: false, message: `Gagal koneksi Supabase: ${err.message}` };
  }
}

