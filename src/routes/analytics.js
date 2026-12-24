import express from 'express';
import { UploadPost } from 'upload-post';
import { getDb, getCompanySettings, logActivity } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { PLATFORM_META } from '../constants.js';
import { getTelegramStatus } from '../services/telegramService.js';
import { getScheduledJobCount } from '../services/schedulerService.js';
import { getApiConnectionStatus, getUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';
import { COMPANY_PROFILE } from '../config/companyProfile.js';

const router = express.Router();

let cachedLiveSocial = {
  syncedAt: null,
  connectedAccounts: [],
  platforms: {},
  error: null,
};

async function fetchLiveSocialStatsFromUploadPost() {
  const cfg = getUploadConfig();
  if (isPlaceholderValue(cfg.apiKey) || isPlaceholderValue(cfg.profileUser)) {
    return {
      ok: false,
      error: 'Upload-Post API Key atau Profile User belum dikonfigurasi.',
      connectedAccounts: [],
      platforms: {},
    };
  }

  const client = new UploadPost(cfg.apiKey);
  const connectedAccounts = [];
  let targetPlatforms = ['instagram'];

  try {
    const prof = await client.getUserProfile(cfg.profileUser);
    const socials = prof?.profile?.social_accounts || prof?.social_accounts || {};
    const activePlats = [];
    for (const [plat, info] of Object.entries(socials)) {
      if (info && typeof info === 'object' && (info.username || info.handle || info.display_name || info.connected)) {
        activePlats.push(plat);
        connectedAccounts.push({
          platform: plat,
          username: info.username || info.handle || info.display_name || cfg.profileUser,
          displayName: info.display_name || info.username || plat,
          connected: true,
        });
      }
    }
    if (activePlats.length) targetPlatforms = activePlats;
  } catch {
    // fallback to instagram
  }

  const rawAnalytics = await client.getAnalytics(cfg.profileUser, { platforms: targetPlatforms });
  const platforms = {};
  const db = getDb();
  const today = new Date().toISOString().slice(0, 10);

  for (const plat of targetPlatforms) {
    const pData = rawAnalytics?.[plat] || rawAnalytics?.analytics?.[plat];
    if (!pData || typeof pData !== 'object') continue;

    const followers = Number(pData.followers || 0);
    const reach = Number(pData.reach || 0);
    const views = Number(pData.views || pData.impressions || 0);
    const impressions = Math.max(reach, views, Number(pData.impressions || 0));
    const likes = Number(pData.likes || 0);
    const comments = Number(pData.comments || 0);
    const shares = Number(pData.shares || 0);
    const saves = Number(pData.saves || 0);
    const engagements = Number(pData.total_interactions || likes + comments + shares + saves);
    const profileLinksTaps = Number(pData.profile_links_taps || 0);
    const profileViews = Number(pData.profileViews || pData.accounts_engaged || 0);

    platforms[plat] = {
      platform: plat,
      followers,
      reach,
      views,
      impressions,
      likes,
      comments,
      shares,
      saves,
      engagements,
      profileViews,
      profileLinksTaps,
      asOf: pData.as_of || new Date().toISOString(),
      nextRefreshAt: pData.next_refresh_at || null,
    };

    // Sync real live social metrics into platform_analytics (today) without overwriting real posts_count
    db.prepare(`
      INSERT INTO platform_analytics (platform, metric_date, posts_count, impressions, engagements, cta_clicks, leads_generated, conversions)
      VALUES (?, ?, 0, ?, ?, ?, 0, 0)
      ON CONFLICT(platform, metric_date)
      DO UPDATE SET
        impressions = MAX(impressions, excluded.impressions),
        engagements = MAX(engagements, excluded.engagements),
        cta_clicks = MAX(cta_clicks, excluded.cta_clicks)
    `).run(plat, today, impressions, engagements, profileLinksTaps);
  }

  cachedLiveSocial = {
    syncedAt: new Date().toISOString(),
    connectedAccounts,
    platforms,
    error: null,
  };

  logActivity(
    db,
    'analytics',
    'Sinkronisasi Statistik Live Medsos Berhasil',
    `Platform tersinkron: ${Object.keys(platforms).map((p) => p.toUpperCase()).join(', ') || 'Instagram'}`
  );

  return { ok: true, ...cachedLiveSocial };
}

router.get('/overview', requireAuth, (req, res) => {
  const db = getDb();

  const totals = db
    .prepare(`
      SELECT
        COALESCE(SUM(posts_count), 0) AS total_posts,
        COALESCE(SUM(impressions), 0) AS total_impressions,
        COALESCE(SUM(engagements), 0) AS total_engagements,
        COALESCE(SUM(cta_clicks), 0) AS total_cta_clicks,
        COALESCE(SUM(leads_generated), 0) AS total_leads_metric,
        COALESCE(SUM(conversions), 0) AS total_conversions
      FROM platform_analytics
    `)
    .get();

  const realPublishedPosts = db
    .prepare(`SELECT COUNT(*) AS c FROM platform_jobs WHERE status = 'published'`)
    .get().c;
  const leadsTotal = db.prepare('SELECT COUNT(*) AS c FROM leads').get().c;
  const leadsNew = db.prepare(`SELECT COUNT(*) AS c FROM leads WHERE status = 'New'`).get().c;
  const leadsClosed = db.prepare(`SELECT COUNT(*) AS c FROM leads WHERE status = 'Closed'`).get().c;

  const pendingApprovals = db
    .prepare(`SELECT COUNT(*) AS c FROM campaigns WHERE status = 'pending_approval'`)
    .get().c;
  const scheduledJobs = db
    .prepare(`SELECT COUNT(*) AS c FROM platform_jobs WHERE status = 'scheduled'`)
    .get().c;
  const publishedCampaigns = db
    .prepare(`SELECT COUNT(*) AS c FROM campaigns WHERE status IN ('published', 'partially_published')`)
    .get().c;

  const engagementRate =
    totals.total_impressions > 0
      ? Number(((totals.total_engagements / totals.total_impressions) * 100).toFixed(2))
      : 0;

  const conversionRate =
    leadsTotal > 0
      ? Number(((leadsClosed / leadsTotal) * 100).toFixed(2))
      : 0;

  const byPlatform = db
    .prepare(`
      SELECT
        p.platform,
        COALESCE(j.real_posts, p.posts_count, 0) AS posts,
        COALESCE(p.impressions, 0) AS impressions,
        COALESCE(p.engagements, 0) AS engagements,
        COALESCE(p.cta_clicks, 0) AS cta_clicks,
        COALESCE(l.real_leads, 0) AS leads,
        COALESCE(l.real_conversions, 0) AS conversions
      FROM (
        SELECT platform, SUM(posts_count) AS posts_count, SUM(impressions) AS impressions, SUM(engagements) AS engagements, SUM(cta_clicks) AS cta_clicks
        FROM platform_analytics GROUP BY platform
        UNION
        SELECT DISTINCT platform, 0, 0, 0, 0 FROM platform_jobs WHERE status = 'published' AND platform NOT IN (SELECT DISTINCT platform FROM platform_analytics)
        UNION
        SELECT DISTINCT platform, 0, 0, 0, 0 FROM leads WHERE platform NOT IN (SELECT DISTINCT platform FROM platform_analytics)
      ) p
      LEFT JOIN (
        SELECT platform, COUNT(*) AS real_posts FROM platform_jobs WHERE status = 'published' GROUP BY platform
      ) j ON j.platform = p.platform
      LEFT JOIN (
        SELECT platform, COUNT(*) AS real_leads, SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END) AS real_conversions FROM leads GROUP BY platform
      ) l ON l.platform = p.platform
      WHERE COALESCE(j.real_posts, p.posts_count, 0) > 0 OR COALESCE(l.real_leads, 0) > 0 OR COALESCE(p.impressions, 0) > 0
      ORDER BY posts DESC, leads DESC, impressions DESC
    `)
    .all()
    .map((row) => ({
      ...row,
      label: PLATFORM_META[row.platform]?.label || row.platform,
      color: PLATFORM_META[row.platform]?.color || '#3B82F6',
      engagementRate: row.impressions > 0 ? Number(((row.engagements / row.impressions) * 100).toFixed(2)) : 0,
    }));

  const dailyTrends = db
    .prepare(`
      SELECT
        metric_date AS date,
        SUM(posts_count) AS posts,
        SUM(impressions) AS impressions,
        SUM(engagements) AS engagements,
        SUM(cta_clicks) AS cta_clicks,
        SUM(leads_generated) AS leads
      FROM platform_analytics
      GROUP BY metric_date
      ORDER BY metric_date ASC
      LIMIT 30
    `)
    .all();

  const recentLogs = db
    .prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 12')
    .all();

  const company = getCompanySettings();
  return res.json({
    kpis: {
      totalPosts: realPublishedPosts,
      impressions: totals.total_impressions,
      engagements: totals.total_engagements,
      engagementRate,
      ctaClicks: totals.total_cta_clicks,
      newLeads: leadsNew,
      totalLeads: leadsTotal,
      closedLeads: leadsClosed,
      conversionRate,
      pendingApprovals,
      scheduledJobs,
      publishedCampaigns,
      activeMemoryJobs: getScheduledJobCount(),
    },
    isRealDataOnly: true,
    serverTimestamp: new Date().toISOString(),
    liveSocial: cachedLiveSocial,
    telegram: getTelegramStatus(),
    connectionStatus: getApiConnectionStatus(),
    companyProfile: company,
    byPlatform,
    dailyTrends,
    recentLogs,
  });
});

// Sinkronisasi Statistik Live dari Akun Media Sosial Terkoneksi (Upload-Post Analytics API)
router.post('/sync-social', requireAuth, async (req, res) => {
  try {
    const synced = await fetchLiveSocialStatsFromUploadPost();
    return res.json(synced);
  } catch (err) {
    cachedLiveSocial = { ...cachedLiveSocial, error: err.message };
    return res.status(500).json({ ok: false, error: `Gagal sinkronisasi statistik medsos: ${err.message}` });
  }
});

// Evaluasi Profesional Hasil Posting & Blueprint Optimasi Akun Instagram Bisnis
router.get('/post-evaluation', requireAuth, async (req, res) => {
  const db = getDb();
  const publishedJobs = db
    .prepare(`
      SELECT pj.id, pj.campaign_id, pj.platform, pj.title, pj.caption, pj.external_post_url, pj.published_at, c.topic
      FROM platform_jobs pj
      LEFT JOIN campaigns c ON c.id = pj.campaign_id
      WHERE pj.status = 'published'
      ORDER BY pj.id DESC
      LIMIT 20
    `)
    .all();

  const leadsCount = db.prepare('SELECT COUNT(*) AS c FROM leads').get().c;
  const cfg = getUploadConfig();
  const csNumber = cfg.hasanCrmAi?.csHotlineNumber || '085645331368';

  const totalPublished = publishedJobs.length;
  const hasPersuasiveCta = publishedJobs.filter((p) => (p.caption || '').includes('wa.me/62')).length;
  const hasSeoHashtags = publishedJobs.filter((p) => ((p.caption || '').match(/#[A-Za-z0-9_]+/g) || []).length >= 5).length;

  const scores = {
    consistency: totalPublished >= 5 ? 90 : totalPublished >= 2 ? 72 : 45,
    copywritingCta: totalPublished > 0 ? Math.round((hasPersuasiveCta / totalPublished) * 100) : 0,
    seoOptimization: totalPublished > 0 ? Math.round((hasSeoHashtags / totalPublished) * 100) : 0,
  };
  const overallScore = Math.round((scores.consistency + scores.copywritingCta + scores.seoOptimization) / 3);

  const recommendations = [
    totalPublished < 4
      ? 'Tingkatkan konsistensi publikasi minimal 3–5 kali/minggu menggunakan Jadwal Otomatis (misal 06:30 WIB atau 08:00 WIB) agar algoritma Instagram & LinkedIn mendorong jangkauan organik.'
      : 'Frekuensi publikasi sudah baik; pertahankan rotasi 6 pilar PINTARKITA agar feed tidak monoton.',
    'Lengkapi profil Instagram @akademiprofesional.id ke mode Akun Bisnis Profesional: pasang Kategori "Perusahaan Konsultasi", tombol aksi WhatsApp CS Hotline, serta Highlight Poster per pilar (PINTAR UC, JP, MR, PUAS, Bimtek).',
    'Sematkan (Pin) 3 postingan terkuat di baris teratas Grid Instagram: (1) Profil Ekosistem PINTARKITA, (2) Poster Unit Cost iDRG/KRIS, (3) Poster Remunerasi Jaspel KPI.',
    'Kombinasikan Poster Infografis (untuk simpanan/save & share direksi RS) dengan Video Reels 30 Detik (untuk jangkauan/reach akun baru non-follower).',
  ];

  return res.json({
    evaluatedAt: new Date().toISOString(),
    overallScore,
    scores,
    summary: {
      totalPublished,
      leadsCount,
      liveSocial: cachedLiveSocial,
    },
    recentPublished: publishedJobs.map((p) => ({
      id: p.id,
      campaignId: p.campaign_id,
      platform: p.platform,
      title: p.title,
      url: p.external_post_url,
      publishedAt: p.published_at,
      captionLength: (p.caption || '').length,
      hasClickableWa: (p.caption || '').includes('wa.me/62'),
      hashtagCount: ((p.caption || '').match(/#[A-Za-z0-9_]+/g) || []).length,
    })),
    recommendations,
    instagramProBlueprint: {
      handle: '@akademiprofesional.id',
      accountType: 'Akun Bisnis (Business Account) — Kategori: Perusahaan Konsultasi / Layanan Bisnis',
      recommendedBio: [
        'PT. Akademi Profesional Indonesia (AKAPRO)',
        '🏥 Solusi Digital & Bimtek Manajemen RS (Ekosistem PINTARKITA)',
        '📊 Unit Cost • Jaspel KPI • Manajemen Risiko • Renstra • IKM',
        `💬 CS Hotline: ${csNumber} | 👤 PIC: Mukhsin Hadi`,
        '👇 Katalog Aplikasi & Artikel RS:',
      ].join('\n'),
      bioLink: 'https://www.akapro.id',
      storyHighlights: [
        { name: 'PINTAR UC', desc: 'Poster Unit Cost, Clinical Pathway, Tarif JKN iDRG & KRIS' },
        { name: 'PINTAR JP', desc: 'Poster Remunerasi, Pembagian Jaspel KPI & BLUD' },
        { name: 'PINTAR MR', desc: 'Poster Manajemen Risiko, Heatmap & Renstra RS' },
        { name: 'PINTAR PUAS', desc: 'Poster Manajemen Komplain Digital & Survei IKM' },
        { name: 'Bimtek & RS', desc: 'Dokumentasi Pelatihan, Pendampingan & Testimoni RSUD/RS Swasta' },
        { name: 'Hubungi Kami', desc: 'Cara Demo Gratis, CS Hotline WA & Kontak PIC' },
      ],
      goldenHoursWib: ['06:30 WIB (Direksi/Manajemen RS mulai aktivitas)', '08:00 WIB (Jam kerja awal RS)', '12:00 WIB (Istirahat siang)', '19:30 WIB (Evaluasi santai malam hari)'],
    },
  });
});

export default router;

