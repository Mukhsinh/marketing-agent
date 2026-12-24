import { getUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';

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

async function upsertRow(table, payload, onConflict = '') {
  const conn = getSupabaseHeaders();
  if (!conn) return { ok: false, skipped: true };
  try {
    const url = `${conn.baseUrl}/rest/v1/${table}${onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : ''}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: conn.headers,
      body: JSON.stringify(payload),
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    console.warn(`[SupabaseSync] ${table} sync warning:`, err.message);
    return { ok: false, error: err.message };
  }
}

export function syncCampaignToSupabase(campaign) {
  if (!campaign) return;
  upsertRow(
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
  upsertRow(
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

