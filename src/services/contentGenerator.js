import { getTitleRequirement, getUploadConfig } from '../config/markdownConfig.js';
import { SUPPORTED_PLATFORMS } from '../constants.js';
import { COMPANY_PROFILE, detectHospitalPillar } from '../config/companyProfile.js';

/**
 * Built-in AI Text, Magazine/Newspaper Editorial Article & CTA Generator
 * 100% On-Context for PT. Akademi Profesional Indonesia (AKAPRO) & Ekosistem PINTARKITA
 * Domain: Perumahsakitan Indonesia (Unit Cost, Remunerasi/Jaspel, Manajemen Risiko, Renstra, Komplain, Survei Kepuasan Masyarakat)
 */

const PILLAR_HASHTAGS = {
  unit_cost: [
    '#ManajemenRumahSakit', '#UnitCostRS', '#TarifJKN', '#iDRG', '#KRIS2026',
    '#ClinicalPathway', '#BLUD', '#KeuanganRumahSakit', '#DigitalisasiRS', '#PINTARUC', '#PINTARKITA', '#AKAPRO',
  ],
  remunerasi: [
    '#ManajemenRumahSakit', '#RemunerasiRS', '#JasaPelayanan', '#JaspelRS', '#KPIRumahSakit',
    '#BLUD', '#TataKelolaRS', '#SDMkesehatan', '#DigitalisasiRS', '#PINTARJP', '#PINTARKITA', '#AKAPRO',
  ],
  manajemen_risiko: [
    '#ManajemenRumahSakit', '#ManajemenRisikoRS', '#AkreditasiRS', '#STARKES', '#KeselamatanPasien',
    '#PatientSafety', '#TataKelolaRS', '#BLUD', '#DigitalisasiRS', '#PINTARMR', '#PINTARKITA', '#AKAPRO',
  ],
  renstra: [
    '#ManajemenRumahSakit', '#RenstraRS', '#StrategicMapRS', '#BLUD', '#TataKelolaRS',
    '#DireksiRumahSakit', '#KinerjaRS', '#DigitalisasiRS', '#PINTARMR', '#PINTARKITA', '#AKAPRO',
  ],
  komplain: [
    '#ManajemenRumahSakit', '#ManajemenKomplainRS', '#MutuLayananRS', '#PatientExperience', '#LayananPublikRS',
    '#AkreditasiRS', '#STARKES', '#DigitalisasiRS', '#PINTARPUAS', '#PINTARKITA', '#AKAPRO',
  ],
  survei_kepuasan: [
    '#ManajemenRumahSakit', '#SurveiKepuasanMasyarakat', '#IKMRumahSakit', '#SKM', '#MutuPelayananRS',
    '#AkreditasiRS', '#BLUD', '#DigitalisasiRS', '#PINTARPUAS', '#PINTARKITA', '#AKAPRO',
  ],
};

function toWaInternational(raw = '') {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

const PILLAR_RUBRIK = {
  unit_cost: 'LAPORAN UTAMA • MANAJEMEN UNIT COST & TARIF RS',
  remunerasi: 'ANALISIS EKSEKUTIF • REMUNERASI & JASA PELAYANAN RS',
  manajemen_risiko: 'KAJIAN TATA KELOLA • MANAJEMEN RISIKO & AKREDITASI RS',
  renstra: 'STRATEGI DIREKSI • RENSTRA & KINERJA BLUD',
  komplain: 'MUTU & REPUTASI • MANAJEMEN KOMPLAIN DIGITAL RS',
  survei_kepuasan: 'TRANSFORMASI LAYANAN • SURVEI KEPUASAN MASYARAKAT (IKM)',
};

function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCatchyTitle(topic, platform = 'default', productCode = 'PINTAR UC', variantSeed = 0) {
  const cleanTopic = String(topic || '').trim();
  const templates = {
    x: [
      `${cleanTopic} — Solusi ${productCode} AKAPRO`,
      `Isu Viral RS: ${cleanTopic}`,
      `Wajib Tahu Direksi RS! ${cleanTopic}`,
    ],
    linkedin: [
      `Analisis Eksekutif: ${cleanTopic} | Solusi ${productCode} PT. Akademi Profesional Indonesia`,
      `Mengurai Tantangan Perumahsakitan Indonesia: ${cleanTopic}`,
      `Strategi Tata Kelola RS Modern: ${cleanTopic}`,
    ],
    instagram: [
      `🔥 ${cleanTopic} | Solusi ${productCode}`,
      `STOP Kelola RS dengan Cara Lama! ${cleanTopic} 👇`,
      `Fakta Tak Terbantah Manajemen RS: ${cleanTopic}`,
    ],
    facebook: [
      `${cleanTopic} — Panduan Praktis untuk Direksi & Manajemen RS`,
      `Kupas Tuntas: ${cleanTopic} bersama PT. Akademi Profesional Indonesia`,
      `Solusi Terukur Manajemen RS: ${cleanTopic}`,
    ],
    website: [
      `${cleanTopic}`,
      `Bedah Tuntas Manajemen Rumah Sakit: ${cleanTopic}`,
      `Laporan Khusus Perumahsakitan Indonesia: ${cleanTopic}`,
    ],
    default: [
      `${cleanTopic} (${productCode} — AKAPRO)`,
      `Solusi Manajemen RS: ${cleanTopic}`,
    ],
  };

  const list = templates[platform] || templates.default;
  return list[variantSeed % list.length];
}

/**
 * Generates a stylish, colorful, magazine/newspaper-grade editorial article
 * strictly on-context for PT. Akademi Profesional Indonesia (www.akapro.id/#artikel)
 */
function buildMagazineArticle({ topic, title, pillar, product, ctaText, ctaUrl }) {
  const rubrik = PILLAR_RUBRIK[pillar] || PILLAR_RUBRIK.unit_cost;
  const dateStr = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const waUrl = COMPANY_PROFILE.cta.whatsappUrl;
  const webUrl = ctaUrl || COMPANY_PROFILE.website;

  const painListMd = product.painPoints
    .map((p, i) => `${i + 1}. **${p.title}:** ${p.desc}`)
    .join('\n');

  const factsMd = product.facts.map((f) => `- ${f}`).join('\n');
  const featuresMd = product.features.map((f) => `- **${f}**`).join('\n');

  const markdown = `# ${title}

> **${rubrik}** | *${dateStr}* | Oleh: **Tim Kajian Manajemen Rumah Sakit — ${COMPANY_PROFILE.name} (AKAPRO)**

Di tengah dinamika regulasi perumahsakitan Indonesia yang kian ketat—mulai dari transisi tarif JKN berbasis iDRG, implementasi Kelas Rawat Inap Standar (KRIS), tuntutan transparansi BLUD sesuai Permendagri 79/2018, hingga standar akreditasi STARKES Kemenkes—isu **${topic}** kini menjadi perbincangan paling hangat di kalangan direksi, dewan pengawas, komite medik, dan tim manajemen rumah sakit di seluruh Indonesia.

## Potret Realita Lapangan: Mengapa Isu Ini Viral di Kalangan Manajemen RS?

Banyak rumah sakit (baik RSUD BLUD maupun RS Swasta) tampak sibuk dengan tingkat kunjungan pasien yang tinggi, namun di balik layar menghadapi tekanan operasional yang serius. Berdasarkan pengalaman pendampingan tim ahli **${COMPANY_PROFILE.name}** di berbagai rumah sakit daerah maupun swasta di Indonesia, terdapat empat titik kritis yang paling sering memicu krisis tata kelola:

${painListMd}

> *"Rumah sakit modern tidak bisa lagi dikelola dengan intuisi atau spreadsheet manual yang terpisah-pisah. Data yang akurat, sistem yang terintegrasi, dan tata kelola yang transparan adalah satu-satunya kunci agar rumah sakit tetap sehat secara finansial sekaligus unggul dalam mutu pelayanan."* — **Mukhsin Hadi, SE, M.Si** (Direktur ${COMPANY_PROFILE.name})

## Fakta & Analisis Regulasi yang Tak Terbantahkan

Perubahan kebijakan kesehatan nasional menuntut rumah sakit bertransformasi dari pola kerja administratif konvensional menuju manajemen berbasis data (*data-driven hospital governance*):

${factsMd}

## Kerangka Solusi Terintegrasi: ${product.fullName}

Sebagai mitra strategis *one-stop solution* bagi sektor kesehatan Indonesia, **${COMPANY_PROFILE.name} (${COMPANY_PROFILE.shortName})** melalui ekosistem **${COMPANY_PROFILE.brandEcosystem}** menghadirkan **${product.code}** — ${product.tagline}.

Keunggulan strategis yang langsung dirasakan manajemen rumah sakit:

${featuresMd}

## Langkah Implementasi Cepat di Rumah Sakit Anda

1. **Audit & Pemetaan Kondisi Awal:** Tim konsultan dan praktisi medis/keuangan AKAPRO memetakan struktur data, regulasi internal, dan alur kerja eksisting rumah sakit.
2. **Digitalisasi & Integrasi Sistem (${product.code}):** Penerapan aplikasi web-based yang mudah digunakan lintas unit tanpa mengganggu operasional pelayanan harian.
3. **Bimbingan Teknis & Transfer Knowledge:** Pendampingan langsung oleh tim trainer-praktisi bersertifikasi (dokter spesialis, perawat ners, akuntan, dan pakar manajemen risiko) hingga tim internal mandiri.
4. **Monitoring Berkelanjutan & Siap Audit:** Dashboard eksekutif real-time untuk Direksi, SPI, Dewan Pengawas, serta kesiapan menghadapi audit BPKP/BPK maupun survei akreditasi.

---

### Konsultasi & Demo Gratis Bersama PT. Akademi Profesional Indonesia

Siap membawa tata kelola rumah sakit Anda menuju era digital yang transparan, akurat, dan berdaya saing?

- **Narahubung (PIC):** ${COMPANY_PROFILE.cta.picName}
- **WhatsApp:** [${COMPANY_PROFILE.cta.whatsappDisplay}](${waUrl})
- **Website Resmi:** [${COMPANY_PROFILE.websiteDisplay}](${webUrl})
- **Alamat Kantor:** ${COMPANY_PROFILE.address}
`;

  // Rich Magazine / Newspaper Stylish Colorful HTML ready for https://www.akapro.id/#artikel
  const html = `
<article class="akapro-magazine-article" style="font-family:'Segoe UI',Inter,system-ui,sans-serif;color:#0f172a;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 12px 32px rgba(15,23,42,0.08);">
  <!-- Editorial Top Masthead -->
  <div style="background:linear-gradient(135deg,${product.colorPrimary} 0%,#0f172a 100%);padding:28px 32px;color:#ffffff;position:relative;">
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;">
      <span style="display:inline-block;background:${product.colorAccent};color:#0f172a;font-size:11px;font-weight:900;letter-spacing:1.2px;padding:5px 12px;border-radius:999px;text-transform:uppercase;">${escapeHtml(rubrik)}</span>
      <span style="font-size:12px;color:#cbd5e1;">📅 ${escapeHtml(dateStr)} • ⏱️ 5 Menit Baca</span>
    </div>
    <h1 style="font-size:28px;line-height:1.25;font-weight:900;margin:0 0 12px 0;color:#ffffff;letter-spacing:-0.4px;">${escapeHtml(title)}</h1>
    <p style="font-size:15px;line-height:1.6;color:#e2e8f0;margin:0 0 16px 0;font-weight:400;">Kupas tuntas isu terhangat perumahsakitan Indonesia bersama tim pakar <strong>${escapeHtml(COMPANY_PROFILE.name)} (AKAPRO)</strong> — menggabungkan analisis regulasi, tata kelola keuangan, dan solusi teknologi <strong>${escapeHtml(product.code)}</strong>.</p>
    <div style="display:flex;align-items:center;gap:12px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.16);font-size:12px;color:#93c5fd;">
      <span>✍️ <strong>Redaksi Kajian AKAPRO</strong></span>
      <span>•</span>
      <span>🏥 Ekosistem <strong>PINTARKITA</strong> • Solusi Digital Rumah Sakit</span>
    </div>
  </div>

  <!-- Editorial Body -->
  <div style="padding:30px 32px;">
    <!-- Drop-Cap Lead Paragraph -->
    <p style="font-size:15.5px;line-height:1.8;color:#1e293b;margin-bottom:22px;">
      <span style="float:left;font-size:48px;line-height:0.85;font-weight:900;color:${product.colorPrimary};padding-right:10px;padding-top:4px;">D</span>i tengah dinamika regulasi perumahsakitan Indonesia yang kian ketat—mulai dari penyesuaian tarif JKN berbasis <strong>iDRG</strong>, implementasi <strong>Kelas Rawat Inap Standar (KRIS)</strong>, tata kelola BLUD sesuai <strong>Permendagri 79/2018</strong>, hingga standar akreditasi <strong>STARKES Kemenkes</strong>—pembahasan mengenai <strong>${escapeHtml(topic)}</strong> kini menjadi sorotan utama direksi, dewan pengawas, komite medik, dan tim manajemen rumah sakit di seluruh tanah air.
    </p>

    <!-- Section 1: 4 Pain Points Grid (Newspaper Infographic Box) -->
    <h2 style="font-size:20px;font-weight:800;color:${product.colorPrimary};margin:26px 0 14px 0;border-left:5px solid ${product.colorAccent};padding-left:12px;">Potret Lapangan: 4 Akar Masalah yang Sering Memicu Krisis di Rumah Sakit</h2>
    <p style="font-size:14.5px;line-height:1.75;color:#334155;margin-bottom:16px;">Berdasarkan hasil asesmen dan pendampingan tim praktisi <strong>PT. Akademi Profesional Indonesia</strong> di berbagai RSUD BLUD maupun RS Swasta, ketidaksiapan sistem informasi dan tata kelola kerap memicu empat persoalan krusial berikut:</p>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-bottom:24px;">
      ${product.painPoints
        .map(
          (p, i) => `
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-top:4px solid #dc2626;border-radius:12px;padding:16px;">
          <div style="font-size:11px;font-weight:900;color:#dc2626;letter-spacing:0.6px;margin-bottom:6px;">TITIK KRITIS #${i + 1}</div>
          <div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:6px;">${escapeHtml(p.title)}</div>
          <p style="font-size:13px;line-height:1.55;color:#475569;margin:0;">${escapeHtml(p.desc)}</p>
        </div>
      `
        )
        .join('')}
    </div>

    <!-- Magazine Pull-Quote -->
    <blockquote style="margin:26px 0;padding:22px 26px;background:linear-gradient(90deg,#eff6ff 0%,#f0fdf4 100%);border-left:6px solid ${product.colorPrimary};border-radius:0 14px 14px 0;">
      <p style="font-size:16px;font-style:italic;font-weight:700;color:#0f172a;line-height:1.65;margin:0 0 8px 0;">“Rumah sakit modern tidak bisa lagi berjalan dengan tebak-tebakan atau spreadsheet manual yang terpisah-pisah. Data yang akurat, sistem terintegrasi, dan tata kelola yang transparan adalah kunci agar rumah sakit sehat secara finansial sekaligus unggul dalam mutu pelayanan.”</p>
      <footer style="font-size:12.5px;font-weight:700;color:${product.colorPrimary};">— Mukhsin Hadi, SE, M.Si • Direktur PT. Akademi Profesional Indonesia (AKAPRO)</footer>
    </blockquote>

    <!-- Section 2: Facts & Regulatory Analysis -->
    <h2 style="font-size:20px;font-weight:800;color:${product.colorPrimary};margin:26px 0 14px 0;border-left:5px solid #10b981;padding-left:12px;">Fakta &amp; Analisis Regulasi yang Tak Terbantahkan</h2>
    <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:14px;padding:18px 22px;margin-bottom:24px;">
      <ul style="margin:0;padding-left:18px;color:#064e3b;font-size:14px;line-height:1.75;">
        ${product.facts.map((f) => `<li style="margin-bottom:6px;"><strong>${escapeHtml(f)}</strong></li>`).join('')}
      </ul>
    </div>

    <!-- Section 3: Solution Showcase Box -->
    <h2 style="font-size:20px;font-weight:800;color:${product.colorPrimary};margin:26px 0 14px 0;border-left:5px solid ${product.colorAccent};padding-left:12px;">Solusi Cerdas &amp; Terintegrasi: ${escapeHtml(product.fullName)}</h2>
    <p style="font-size:14.5px;line-height:1.75;color:#334155;margin-bottom:16px;">Menjawab tantangan nyata tersebut, <strong>PT. Akademi Profesional Indonesia (AKAPRO)</strong> menghadirkan <strong>${escapeHtml(product.code)}</strong> dalam ekosistem <strong>PINTARKITA</strong>. Dirancang oleh kolaborasi praktisi medis, perawat ners, akuntan, pakar manajemen risiko, dan software engineer berpengalaman, solusi ini menawarkan keunggulan langsung:</p>

    <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:24px;">
      ${product.features
        .map(
          (feat, idx) => `
        <div style="background:#0f172a;color:#ffffff;padding:10px 16px;border-radius:10px;font-size:13px;font-weight:700;display:flex;align-items:center;gap:8px;">
          <span style="background:${product.colorAccent};color:#0f172a;width:22px;height:22px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;">${idx + 1}</span>
          <span>${escapeHtml(feat)}</span>
        </div>
      `
        )
        .join('')}
    </div>

    <!-- Executive Roadmap Table -->
    <div style="overflow-x:auto;margin-bottom:26px;">
      <table style="width:100%;border-collapse:collapse;font-size:13.5px;border-radius:12px;overflow:hidden;border:1px solid #cbd5e1;">
        <thead>
          <tr style="background:${product.colorPrimary};color:#ffffff;text-align:left;">
            <th style="padding:12px 14px;">Tahap Transformasi</th>
            <th style="padding:12px 14px;">Fokus Pendampingan AKAPRO</th>
            <th style="padding:12px 14px;">Dampak Terukur bagi RS</th>
          </tr>
        </thead>
        <tbody>
          <tr style="background:#ffffff;border-bottom:1px solid #e2e8f0;">
            <td style="padding:11px 14px;font-weight:800;color:#0f172a;">1. Asesmen &amp; Pemetaan</td>
            <td style="padding:11px 14px;color:#334155;">Audit data keuangan, layanan, regulasi internal &amp; profil risiko</td>
            <td style="padding:11px 14px;color:#059669;font-weight:700;">Peta masalah &amp; prioritas perbaikan teridentifikasi</td>
          </tr>
          <tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;">
            <td style="padding:11px 14px;font-weight:800;color:#0f172a;">2. Implementasi ${escapeHtml(product.code)}</td>
            <td style="padding:11px 14px;color:#334155;">Digitalisasi sistem web-based terintegrasi lintas instalasi</td>
            <td style="padding:11px 14px;color:#059669;font-weight:700;">Proses cepat, transparan &amp; bebas human-error Excel</td>
          </tr>
          <tr style="background:#ffffff;">
            <td style="padding:11px 14px;font-weight:800;color:#0f172a;">3. Bimtek &amp; Pendampingan</td>
            <td style="padding:11px 14px;color:#334155;">Transfer knowledge langsung oleh trainer-praktisi bersertifikasi</td>
            <td style="padding:11px 14px;color:#059669;font-weight:700;">SDM RS mandiri, siap audit BPKP &amp; akreditasi STARKES</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Official Branded CTA Banner -->
    <div style="background:linear-gradient(135deg,#0b3b8c 0%,#059669 100%);border-radius:16px;padding:24px 28px;color:#ffffff;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
      <div style="max-width:560px;">
        <div style="font-size:11px;font-weight:900;letter-spacing:1.2px;color:#fde047;text-transform:uppercase;margin-bottom:6px;">PT. AKADEMI PROFESIONAL INDONESIA (AKAPRO)</div>
        <h3 style="font-size:20px;font-weight:900;margin:0 0 8px 0;color:#ffffff;">Jadwalkan Konsultasi &amp; Demo Gratis ${escapeHtml(product.code)} Sekarang!</h3>
        <p style="font-size:13.5px;color:#e0f2fe;margin:0;line-height:1.55;">${escapeHtml(ctaText)}<br/>Narahubung Resmi: <strong>${escapeHtml(COMPANY_PROFILE.cta.picName)}</strong> • Website: <strong>www.akapro.id</strong></p>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;min-width:220px;">
        <a href="${escapeHtml(webUrl)}" target="_blank" style="display:inline-block;text-align:center;background:#ffffff;color:#2563eb;font-weight:800;font-size:13.5px;padding:10px 18px;border-radius:10px;text-decoration:underline;">🌐 www.akapro.id</a>
        <a href="${escapeHtml(waUrl)}" target="_blank" style="display:inline-block;text-align:center;background:#22c55e;color:#ffffff;font-weight:800;font-size:13.5px;padding:11px 20px;border-radius:12px;text-decoration:none;box-shadow:0 4px 14px rgba(34,197,94,0.35);">👤 Narahubung: Mukhsin Hadi (WA)</a>
      </div>
    </div>
  </div>
</article>
`.trim();

  return {
    markdown: markdown.trim(),
    html,
    wordCount: markdown.trim().split(/\s+/).length,
    rubrik,
  };
}

function trimToMaxLength(text, maxLength) {
  if (!maxLength || text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(20, maxLength - 3)).trim()}...`;
}

export function generateCampaignContent({
  topic,
  platforms = ['x', 'linkedin', 'facebook', 'instagram', 'website'],
  ctaGoal = '',
  ctaUrl = '',
  pillar = '',
  variantSeed = 0,
}) {
  const req = getTitleRequirement();
  const globalRules = req.data?.global_rules || {};
  const platformRules = req.data?.platforms || {};

  const resolvedPillar = detectHospitalPillar(topic, pillar);
  const product = COMPANY_PROFILE.products[resolvedPillar] || COMPANY_PROFILE.products.unit_cost;

  const officialContactFooter = `Hubungi Mukhsin Hadi (WA: ${COMPANY_PROFILE.cta.whatsappDisplay}) | ${COMPANY_PROFILE.websiteDisplay}`;
  const resolvedCta = (ctaGoal || COMPANY_PROFILE.cta.defaultCtaText).trim();
  const ctaFinal = resolvedCta.includes('085726112001')
    ? resolvedCta
    : `${resolvedCta} — ${officialContactFooter}`;
  const resolvedUrl = (ctaUrl || COMPANY_PROFILE.website).trim();

  const validPlatforms = platforms.filter((p) => SUPPORTED_PLATFORMS.includes(p));
  const activePlatforms = validPlatforms.length ? validPlatforms : ['x', 'linkedin', 'instagram', 'website'];

  const masterTitle = buildCatchyTitle(topic, activePlatforms[0], product.code, variantSeed);
  const platformContents = {};

  const baseHashtags = PILLAR_HASHTAGS[resolvedPillar] || PILLAR_HASHTAGS.unit_cost;
  const uploadCfg = getUploadConfig();
  const csHotlineDisplay = String(uploadCfg.hasanCrmAi?.csHotlineNumber || '085645331368').trim();
  const csHotlineWa = toWaInternational(csHotlineDisplay) || '6285645331368';

  for (const platform of activePlatforms) {
    const rule = platformRules[platform] || {};
    const maxLen = Number(rule.max_length) || (platform === 'x' ? 280 : 2100);
    const maxHashtags = rule.max_hashtags !== undefined ? Math.max(Number(rule.max_hashtags), 8) : 10;
    const hashtags = platform === 'x' || platform === 'bluesky'
      ? baseHashtags.slice(0, 3)
      : baseHashtags.slice(0, maxHashtags);
    const hashtagStr = hashtags.join(' ');
    const title = buildCatchyTitle(topic, platform, product.code, variantSeed);

    let caption = '';
    const compactContactBlock = [
      `━━━━━━━━━━━━━━━━━━━━`,
      `🌐 Website: https://www.akapro.id`,
      `👤 Narahubung: Mukhsin Hadi — https://wa.me/6285726112001`,
      `💬 CS Hotline (${csHotlineDisplay}): https://wa.me/${csHotlineWa}`,
    ].join('\n');

    if (platform === 'x' || platform === 'bluesky') {
      const body = `${title}. Kelola RS berbasis data akurat, bukan asumsi! Solusi ${product.code} — 🌐 https://www.akapro.id | 👤 Mukhsin Hadi: https://wa.me/6285726112001 ${hashtagStr}`.trim();
      caption = trimToMaxLength(body, maxLen);
    } else if (platform === 'instagram' || platform === 'tiktok') {
      const body = [
        `${title.toUpperCase()}`,
        ``,
        `📌 REALITA & URGENSI MANAJEMEN RS HARI INI:`,
        `Di tengah transisi tarif JKN berbasis iDRG, kewajiban standar KRIS, akuntabilitas BLUD (Permendagri 79/2018), serta ketatnya akreditasi STARKES Kemenkes—mengelola "${topic}" dengan cara manual bukan lagi sekadar lambat, melainkan celah risiko finansial dan tata kelola yang nyata.`,
        ``,
        `⚠️ KONSEKUENSI LOGIS JIKA TERUS DIBIARKAN:`,
        `• ${product.painPoints[0].title}: ${product.painPoints[0].desc}`,
        `• ${product.painPoints[1].title}: ${product.painPoints[1].desc}`,
        `• ${product.painPoints[2].title}: ${product.painPoints[2].desc}`,
        ``,
        `✅ SOLUSI RASIONAL & TERUKUR — ${product.code} (${COMPANY_PROFILE.shortName}):`,
        `PT. Akademi Profesional Indonesia menghadirkan ${product.fullName} dalam ekosistem PINTARKITA—dirancang secara presisi bersama praktisi medis, akuntan rumah sakit, dan pakar tata kelola BLUD agar setiap keputusan direksi berdiri di atas data riil yang valid.`,
        ``,
        `📈 DAMPAK KONKRET BAGI RUMAH SAKIT ANDA:`,
        ...product.features.slice(0, 4).map((f) => `✔ ${f}`),
        ``,
        `🔥 PERTANYAAN REFLEKTIF UNTUK DIREKSI & MANAJEMEN RS:`,
        `Berapa besar potensi efisiensi dan keamanan audit yang hilang setiap bulan selama rumah sakit Anda masih mengandalkan asumsi manual—padahal sistem digital yang presisi, transparan, dan terukur sudah siap diterapkan hari ini?`,
        ``,
        compactContactBlock,
        ``,
        hashtagStr,
      ].join('\n');
      caption = trimToMaxLength(body, maxLen);
    } else if (platform === 'linkedin') {
      const body = [
        `${title}`,
        ``,
        `URGENSI TATA KELOLA RUMAH SAKIT MODERN:`,
        `Dinamika regulasi Kemenkes RI, tarif JKN berbasis iDRG, implementasi KRIS, dan standar audit BLUD menuntut manajemen rumah sakit meninggalkan pengambilan keputusan berbasis estimasi. Tanpa sistem yang terukur dalam "${topic}", rumah sakit rentan menghadapi:`,
        `• ${product.painPoints[0].title}: ${product.painPoints[0].desc}`,
        `• ${product.painPoints[1].title}: ${product.painPoints[1].desc}`,
        ``,
        `PENDEKATAN SOLUSI RASIONAL (${product.code} — Ekosistem PINTARKITA):`,
        `${COMPANY_PROFILE.name} menghadirkan ${product.fullName} untuk memastikan efisiensi biaya, akurasi keputusan direksi, serta kesiapan audit lintas unit:`,
        ...product.features.slice(0, 4).map((f) => `✔ ${f}`),
        ``,
        `Apakah manajemen rumah sakit Anda siap bergerak lebih cepat sebelum tekanan biaya dan tuntutan audit memaksa perubahan secara mendadak?`,
        ``,
        compactContactBlock,
        ``,
        hashtagStr,
      ].join('\n');
      caption = trimToMaxLength(body, maxLen);
    } else if (platform === 'website') {
      caption = `Artikel Majalah Eksekutif PT. Akademi Profesional Indonesia (${product.code}) untuk ${COMPANY_PROFILE.articleSectionUrl} — ${ctaFinal}`;
    } else {
      const body = [
        `${title}`,
        ``,
        `📌 Urgensi: Mengelola "${topic}" secara manual di era tarif JKN (iDRG), KRIS, dan akreditasi STARKES membuka celah kebocoran biaya serta temuan audit.`,
        `⚠️ Dampak Jika Dibiarkan: ${product.painPoints[0].desc} ${product.painPoints[1].desc}`,
        ``,
        `✅ Solusi Rasional & Terukur — ${product.code}:`,
        ...product.features.slice(0, 3).map((f) => `✔ ${f}`),
        ``,
        `🔥 Jangan tunggu krisis cashflow atau temuan audit datang lebih dulu. Saatnya beralih ke sistem manajemen rumah sakit yang presisi dan siap audit!`,
        ``,
        compactContactBlock,
        hashtagStr ? `\n${hashtagStr}` : '',
      ].join('\n');
      caption = trimToMaxLength(body, maxLen);
    }

    platformContents[platform] = {
      platform,
      title,
      caption,
      hashtags,
      cta: ctaFinal,
      tone: rule.tone || globalRules.brand_voice || 'Profesional & analitis',
      maxLength: maxLen,
      charCount: caption.length,
    };
  }

  const websiteArticle = buildMagazineArticle({
    topic,
    title: buildCatchyTitle(topic, 'website', product.code, variantSeed),
    pillar: resolvedPillar,
    product,
    ctaText: ctaFinal,
    ctaUrl: resolvedUrl,
  });

  return {
    pillar: resolvedPillar,
    productCode: product.code,
    aiGeneratedTitle: masterTitle,
    aiGeneratedSummary: `Kampanye ${product.code} (${COMPANY_PROFILE.name}) — Topik: "${topic}" | CTA: Mukhsin Hadi (WA 085726112001) • www.akapro.id`,
    aiGeneratedCTA: ctaFinal,
    platformContents,
    websiteArticle,
    rulesApplied: {
      company: COMPANY_PROFILE.name,
      pillar: resolvedPillar,
      language: globalRules.language || 'Bahasa Indonesia',
      brandVoice: globalRules.brand_voice || '',
      requireCta: globalRules.require_cta !== false,
    },
  };
}
