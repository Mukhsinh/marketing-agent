import { getUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';
import { COMPANY_PROFILE, detectHospitalPillar } from '../config/companyProfile.js';

/**
 * Official Indonesian Hospital & Governance Reference Sources
 * Used for grounded synthesis, market review, and mandatory source citations.
 */
export const OFFICIAL_HOSPITAL_SOURCES = {
  unit_cost: [
    { name: 'Kementerian Kesehatan RI (Tarif JKN, iDRG & KRIS)', url: 'https://www.kemkes.go.id' },
    { name: 'BPJS Kesehatan RI (Pembiayaan & Klaim JKN Rumah Sakit)', url: 'https://www.bpjs-kesehatan.go.id' },
    { name: 'PERSI — Perhimpunan Rumah Sakit Seluruh Indonesia', url: 'https://www.persi.or.id' },
    { name: 'PT. Akademi Profesional Indonesia (PINTAR UC — HAKI 000831709)', url: 'https://www.akapro.id' },
  ],
  remunerasi: [
    { name: 'Kemendagri RI — Permendagri No. 79 Tahun 2018 tentang BLUD', url: 'https://peraturan.bpk.go.id' },
    { name: 'Kementerian Kesehatan RI — Tata Kelola Jasa Pelayanan & SDM Kesehatan', url: 'https://www.kemkes.go.id' },
    { name: 'BPKP RI — Pengawasan & Akuntabilitas Keuangan BLUD', url: 'https://www.bpkp.go.id' },
    { name: 'PT. Akademi Profesional Indonesia (PINTAR JP — HAKI 001299375)', url: 'https://www.akapro.id' },
  ],
  manajemen_risiko: [
    { name: 'Kementerian Kesehatan RI — Standar Akreditasi RS (STARKES)', url: 'https://www.kemkes.go.id' },
    { name: 'BPKP RI — Penerapan Manajemen Risiko Sektor Publik & BLUD', url: 'https://www.bpkp.go.id' },
    { name: 'PERSI — Keselamatan Pasien & Tata Kelola Klinis RS', url: 'https://www.persi.or.id' },
    { name: 'PT. Akademi Profesional Indonesia (PINTAR MR — HAKI 001299405)', url: 'https://www.akapro.id' },
  ],
  renstra: [
    { name: 'Kemendagri RI — Permendagri 79/2018 (Renstra & RBA BLUD)', url: 'https://peraturan.bpk.go.id' },
    { name: 'BPKP RI — Pedoman Penguatan Tata Kelola & Renstra RSUD', url: 'https://www.bpkp.go.id' },
    { name: 'PT. Akademi Profesional Indonesia (PINTAR MR & Bimtek Renstra)', url: 'https://www.akapro.id' },
  ],
  komplain: [
    { name: 'Kementerian Kesehatan RI — Standar Mutu & Penanganan Pengaduan RS', url: 'https://www.kemkes.go.id' },
    { name: 'KemenPAN-RB — Pengelolaan Pengaduan Pelayanan Publik (SP4N-LAPOR)', url: 'https://www.menpan.go.id' },
    { name: 'PT. Akademi Profesional Indonesia (PINTAR PUAS)', url: 'https://www.akapro.id' },
  ],
  survei_kepuasan: [
    { name: 'KemenPAN-RB — PermenPAN-RB No. 14 Tahun 2017 (Pedoman Survei Kepuasan Masyarakat)', url: 'https://www.menpan.go.id' },
    { name: 'Kementerian Kesehatan RI — Indikator Nasional Mutu (INM) Rumah Sakit', url: 'https://www.kemkes.go.id' },
    { name: 'PT. Akademi Profesional Indonesia (PINTAR PUAS — IKM Digital)', url: 'https://www.akapro.id' },
  ],
};

const PILLAR_RSS_QUERIES = {
  unit_cost: 'rumah sakit tarif JKN KRIS iDRG unit cost BLUD Indonesia',
  remunerasi: 'rumah sakit remunerasi jasa pelayanan jaspel nakes BLUD Indonesia',
  manajemen_risiko: 'rumah sakit manajemen risiko akreditasi STARKES keselamatan pasien Indonesia',
  renstra: 'RSUD BLUD renstra rencana strategis kinerja rumah sakit Indonesia',
  komplain: 'rumah sakit keluhan pasien komplain layanan viral mutu RS Indonesia',
  survei_kepuasan: 'rumah sakit survei kepuasan masyarakat IKM SKM mutu pelayanan Indonesia',
};

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);

/**
 * Fetch live trending Indonesian hospital headlines from Google News RSS
 */
export async function fetchLiveHospitalHeadlines(pillar = 'unit_cost', timeoutMs = IS_SERVERLESS ? 2200 : 5000) {
  const query = PILLAR_RSS_QUERIES[pillar] || PILLAR_RSS_QUERIES.unit_cost;
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=id&gl=ID&ceid=ID:id`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(800, timeoutMs));
    const res = await fetch(rssUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Antigravity-AKAPRO-ResearchAgent/1.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const xml = await res.text();
    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let match;
    while ((match = itemRegex.exec(xml)) !== null && items.length < 5) {
      const block = match[1];
      const title = (block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1] || '').trim();
      const link = (block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '').trim();
      const source = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || 'Portal Berita Nasional').trim();
      const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '').trim();
      if (title && link) {
        items.push({ title: decodeXml(title), url: link, source: decodeXml(source), pubDate });
      }
    }
    return items;
  } catch {
    return [];
  }
}

function decodeXml(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

const researchCache = new Map();
const CACHE_TTL_MS = 30 * 60 * 1000; // 30-minute cache to keep LLM token usage ultra-efficient (free-tier friendly)

/**
 * Full AI Research, Market Review & Creative Strategy Synthesis
 * Uses live Google Gemini API when API Key is configured in upload_config.md,
 * otherwise uses structured multi-source synthesis with live RSS + Official Sources.
 */
export async function runAiMarketResearch({ pillar = '', focusTopic = '', directorFeedback = '', bypassCache = false, timeoutMs = IS_SERVERLESS ? 3200 : 12000 }) {
  const resolvedPillar = detectHospitalPillar(focusTopic, pillar);
  const cacheKey = `${resolvedPillar}::${String(focusTopic || '').trim().toLowerCase()}::${String(directorFeedback || '').trim().toLowerCase()}`;
  const cached = researchCache.get(cacheKey);
  if (!bypassCache && !directorFeedback && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { ...cached.data, cached: true };
  }

  const product = COMPANY_PROFILE.products[resolvedPillar] || COMPANY_PROFILE.products.unit_cost;
  const officialSources = OFFICIAL_HOSPITAL_SOURCES[resolvedPillar] || OFFICIAL_HOSPITAL_SOURCES.unit_cost;

  // 1. Fetch live trending Indonesian hospital news (bounded by budget)
  const liveNews = await fetchLiveHospitalHeadlines(resolvedPillar, Math.min(2000, Math.floor(timeoutMs * 0.45)));

  const combinedSources = [
    ...liveNews.slice(0, 3).map((n) => ({ name: `${n.source}: ${n.title}`, url: n.url, type: 'Berita Terkini' })),
    ...officialSources.map((s) => ({ ...s, type: 'Sumber Resmi & Regulasi' })),
  ];

  // 2. Check if Gemini AI Agent API Key is configured (token-efficient compact prompt)
  const cfg = getUploadConfig();
  const aiCfg = cfg.aiAgent || {};
  const hasAiKey = !isPlaceholderValue(aiCfg.apiKey);

  if (hasAiKey) {
    try {
      const model = aiCfg.model || 'gemini-2.5-flash';
      const prompt = `Anda adalah Nabil, Analis Riset & Regulasi Perumahsakitan AI di PT. Akademi Profesional Indonesia (AKAPRO, www.akapro.id, WA Mukhsin Hadi 085726112001).
Pilar: ${resolvedPillar} | Produk: ${product.code} (${product.haki}) + Bimtek RS.
Fokus: "${focusTopic || 'Isu paling viral RS Indonesia saat ini'}"
${directorFeedback ? `INSTRUKSI REVISI DARI DIREKTUR MUKHSIN: "${directorFeedback}"` : ''}
Sumber: ${combinedSources.slice(0, 4).map((s) => s.name).join(' | ')}
Jawab JSON singkat & padat (Bahasa Indonesia):
{"recommendedTopic":"...","marketAnalysis":"2 paragraf padat + sebut sumber","contentStrategy":"strategi singkat poster/video 30s/artikel","productBridge":"kaitan natural ke ${product.code} & pelatihan AKAPRO","videoScript30s":[{"time":"00:00-00:06","label":"HOOK","visual":"...","voiceover":"..."},{"time":"00:06-00:15","label":"MASALAH","visual":"...","voiceover":"..."},{"time":"00:15-00:24","label":"SOLUSI","visual":"...","voiceover":"..."},{"time":"00:24-00:30","label":"CTA","visual":"...","voiceover":"..."}]}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(aiCfg.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(Math.max(1500, timeoutMs)),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.65, maxOutputTokens: 2048, responseMimeType: 'application/json' },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = JSON.parse(rawText);
        const result = {
          mode: 'ai_connected',
          provider: `Google Gemini (${model}) • Hemat Token`,
          pillar: resolvedPillar,
          productCode: product.code,
          sources: combinedSources,
          liveNewsCount: liveNews.length,
          ...parsed,
          cta: `Konsultasi & Demo Gratis ${product.code} bersama Mukhsin Hadi (WA: 085726112001) | www.akapro.id`,
        };
        researchCache.set(cacheKey, { ts: Date.now(), data: result });
        return result;
      }
    } catch (err) {
      console.warn('[ResearchAgent] Gemini API fallback triggered:', err.message);
    }
  }

  // 3. Structured Multi-Source Synthesis Fallback (0 LLM tokens used!)
  const leadNews = liveNews[0];
  const recommendedTopic =
    focusTopic?.trim() ||
    (leadNews
      ? `Analisis Manajemen RS: ${leadNews.title.split(' - ')[0]} — Strategi Penguatan ${product.code} & Tata Kelola Rumah Sakit`
      : `Isu Viral Perumahsakitan 2026: Mengapa Direksi RS Wajib Menguasai ${product.fullName}`);

  const fallbackResult = {
    mode: hasAiKey ? 'fallback_after_error' : 'built_in_synthesis',
    provider: 'AKAPRO Multi-Source Engine (0 Token • Live RSS + Regulasi Resmi)',
    pillar: resolvedPillar,
    productCode: product.code,
    recommendedTopic,
    marketAnalysis: `Berdasarkan pantauan berita perumahsakitan nasional (${leadNews ? leadNews.source : 'Kemenkes RI & PERSI'}) serta regulasi resmi (Permendagri 79/2018, kebijakan tarif JKN/iDRG & KRIS, serta akreditasi STARKES), manajemen rumah sakit di Indonesia saat ini menghadapi tekanan ganda: menjaga mutu pelayanan pasien sekaligus mempertahankan kesehatan cashflow dan akuntabilitas audit. ${product.painPoints[0].desc} ${product.painPoints[1].desc}`,
    contentStrategy: `Distribusi omni-channel serentak setelah approval Telegram: (1) Poster Infografis Komik AKAPRO untuk Instagram, LinkedIn, Facebook & X; (2) Video Short Profesional 30 detik (9:16) untuk YouTube Shorts, Reels IG/FB & TikTok; serta (3) Artikel Majalah Eksekutif lengkap dengan sitasi sumber resmi untuk https://www.akapro.id/#artikel.`,
    productBridge: `Isu ini berhubungan langsung dengan solusi unggulan PT. Akademi Profesional Indonesia (AKAPRO): aplikasi ${product.fullName} (${product.haki}) serta program Bimbingan Teknis / In-House Training Manajemen Rumah Sakit yang didampingi langsung oleh tim praktisi medis, keuangan BLUD, dan manajemen risiko bersertifikasi.`,
    sources: combinedSources,
    liveNewsCount: liveNews.length,
    videoScript30s: buildDefault30sScript(recommendedTopic, product),
    cta: `Konsultasi & Demo Gratis ${product.code} bersama Mukhsin Hadi (WA: 085726112001) | www.akapro.id`,
  };
  researchCache.set(cacheKey, { ts: Date.now(), data: fallbackResult });
  return fallbackResult;
}

export function buildDefault30sScript(topic, product) {
  return [
    {
      time: '00:00-00:06',
      label: 'HOOK VIRAL (6 DETIK)',
      visual: `Headline merah-kuning impact: "${topic.slice(0, 75)}"`,
      voiceover: `Tahukah Anda? Banyak rumah sakit terlihat sibuk dan surplus di laporan, tapi justru terancam krisis tanpa sistem ${product.code} yang akurat!`,
    },
    {
      time: '00:06-00:15',
      label: 'ANALISIS MASALAH RS (9 DETIK)',
      visual: `3 Kartu Masalah Utama: ${product.painPoints.slice(0, 3).map((p) => p.title).join(' • ')}`,
      voiceover: `Di lapangan, ${product.painPoints[0].desc} Ditambah tuntutan regulasi Kemenkes, BPJS & audit yang semakin ketat.`,
    },
    {
      time: '00:15-00:24',
      label: 'SOLUSI PINTARKITA AKAPRO (9 DETIK)',
      visual: `Showcase ${product.code} (${product.haki}) + Dashboard Real-Time`,
      voiceover: `Kini hadir ${product.code} dari PT. Akademi Profesional Indonesia — ${product.tagline}. Akurat, transparan, dan siap audit!`,
    },
    {
      time: '00:24-00:30',
      label: 'CTA RESMI AKAPRO (6 DETIK)',
      visual: `Logo PT. Akademi Profesional Indonesia + WA Mukhsin Hadi 085726112001 + www.akapro.id`,
      voiceover: `Jangan tunda lagi! Konsultasi gratis bersama Mukhsin Hadi di WhatsApp 085726112001 atau kunjungi www.akapro.id sekarang!`,
    },
  ];
}

