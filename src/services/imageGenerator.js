import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ASSETS_DIR } from '../db/database.js';
import { getStyleReference } from '../config/markdownConfig.js';
import { COMPANY_PROFILE, detectHospitalPillar } from '../config/companyProfile.js';

/**
 * AKAPRO Comic/Editorial Infographic Poster Generator (Nano Banana Pro Pipeline)
 * Styled after the official PT. Akademi Profesional Indonesia infographic posters:
 * 1. Impact Comic Header Band (Starburst rays, bold red/yellow headline, warning dark strip)
 * 2. 4-Panel Problem Breakdown Grid (Red headers, illustrated icon badges, punchy descriptions)
 * 3. "FAKTA TAK TERBANTAH!" Checklist Band
 * 4. Solution Showcase Band (PINTAR UC / PINTAR JP / PINTAR MR / PINTAR PUAS + feature circles + dashboard card)
 * 5. Official Crisp White Footer with:
 *    - "JANGAN TUNDA LAGI!" CTA Callout
 *    - Green WhatsApp Badge: HUBUNGI 085726112001 (Mukhsin Hadi) & www.akapro.id
 *    - Real composited Logo from public/Logo PT Akademi Profesional Indonesia.jpeg + "PT. Akademi Profesional Indonesia"
 */

const DIMENSIONS = {
  '2:3': { width: 1080, height: 1560 },
  '1:1': { width: 1080, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1280, height: 720 },
};

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text, maxCharsPerLine, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (test.length <= maxCharsPerLine) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function renderLines(lines, x, startY, lineHeight, attrs = '') {
  return lines
    .map((line, i) => `<text x="${x}" y="${startY + i * lineHeight}" ${attrs}>${escapeXml(line)}</text>`)
    .join('\n');
}

export async function generateVisualAsset({
  topic,
  title,
  cta,
  aspectRatio = '2:3',
  platforms = [],
  pillar = '',
}) {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const styleRef = getStyleReference();
  const resolvedPillar = detectHospitalPillar(topic || title, pillar);
  const product = COMPANY_PROFILE.products[resolvedPillar] || COMPANY_PROFILE.products.unit_cost;

  const resolvedRatio = DIMENSIONS[aspectRatio] ? aspectRatio : '2:3';
  const { width, height } = DIMENSIONS[resolvedRatio];

  // Canonical poster canvas is 1080 x 1560 (2:3), scaled cleanly to target aspect ratio if needed
  const W = 1080;
  const H = 1560;

  const rawHeadline = (title || topic).toUpperCase();
  const isLongHeadline = rawHeadline.length > 68;
  const headlineFontSize = isLongHeadline ? 38 : 46;
  const headlineLineHeight = isLongHeadline ? 48 : 58;
  const headlineLines = wrapText(rawHeadline, isLongHeadline ? 34 : 26, 4);
  const stripText = `TANPA ${product.code} YANG TEPAT, MANAJEMEN RUMAH SAKIT BERJALAN DALAM KEGELAPAN!`;

  // 4 Pain Point Cards
  const cardW = 242;
  const cardGap = 16;
  const cardStartX = 32;
  const cardY = 392;
  const cardH = 328;

  const panelIcons = ['⚠️', '📉', '🔥', '🛑'];
  const painCardsSvg = product.painPoints
    .slice(0, 4)
    .map((p, idx) => {
      const cx = cardStartX + idx * (cardW + cardGap);
      const tLines = wrapText(p.title, 22, 3);
      const dLines = wrapText(p.desc, 22, 5);
      return `
        <g>
          <rect x="${cx}" y="${cardY}" width="${cardW}" height="${cardH}" rx="14" fill="#F8FAFC" stroke="#0F172A" stroke-width="3.5" />
          <rect x="${cx}" y="${cardY}" width="${cardW}" height="74" rx="12" fill="#DC2626" stroke="#0F172A" stroke-width="3.5" />
          <rect x="${cx + 2}" y="${cardY + 58}" width="${cardW - 4}" height="18" fill="#DC2626" />
          ${renderLines(tLines, cx + cardW / 2, tLines.length === 3 ? cardY + 22 : cardY + 30, 19, 'text-anchor="middle" font-family="Segoe UI, Impact, Arial, sans-serif" font-size="14.5" font-weight="900" fill="#FFFFFF"')}

          <!-- Comic Panel Illustration Circle -->
          <circle cx="${cx + cardW / 2}" cy="${cardY + 138}" r="42" fill="#E0F2FE" stroke="#0F172A" stroke-width="3" />
          <text x="${cx + cardW / 2}" y="${cardY + 153}" text-anchor="middle" font-family="Segoe UI Emoji, Segoe UI, Arial" font-size="38">${panelIcons[idx]}</text>

          <!-- Panel Bottom Caption Box -->
          <rect x="${cx + 10}" y="${cardY + 194}" width="${cardW - 20}" height="122" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2" />
          ${renderLines(dLines, cx + cardW / 2, cardY + 219, 20, 'text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#0F172A"')}
        </g>
      `;
    })
    .join('\n');

  // Facts checklist
  const factsY = 744;
  const factsSvg = product.facts
    .slice(0, 4)
    .map((f, idx) => {
      const fy = factsY + 40 + idx * 34;
      const truncated = f.length > 74 ? `${f.slice(0, 71)}...` : f;
      return `
        <circle cx="292" cy="${fy - 5}" r="9" fill="#10B981" />
        <text x="292" y="${fy}" text-anchor="middle" font-family="Segoe UI, Arial" font-size="12" font-weight="900" fill="#FFFFFF">✓</text>
        <text x="312" y="${fy}" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="700" fill="#0F172A">${escapeXml(truncated)}</text>
      `;
    })
    .join('\n');

  // Solution Showcase Features (5 circular badges)
  const solY = 934;
  const featSpacing = 128;
  const featStartX = 86;
  const featuresSvg = product.features
    .slice(0, 5)
    .map((feat, idx) => {
      const fx = featStartX + idx * featSpacing;
      const fLines = wrapText(feat, 13, 3);
      return `
        <g>
          <circle cx="${fx}" cy="${solY + 225}" r="36" fill="#FFFFFF" stroke="#0F172A" stroke-width="3" />
          <circle cx="${fx}" cy="${solY + 225}" r="27" fill="${escapeXml(product.colorSolution)}" fill-opacity="0.18" />
          <text x="${fx}" y="${solY + 233}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="${escapeXml(product.colorPrimary)}">${idx + 1}</text>
          ${renderLines(fLines, fx, solY + 282, 16, 'text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12.5" font-weight="800" fill="#FFFFFF"')}
        </g>
      `;
    })
    .join('\n');

  const taglineLines = wrapText(product.tagline, 46, 2);

  const svg = `
  <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="hdrGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0284C7" />
        <stop offset="50%" stop-color="${escapeXml(product.colorPrimary)}" />
        <stop offset="100%" stop-color="#0F172A" />
      </linearGradient>
      <linearGradient id="solGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0EA5E9" />
        <stop offset="55%" stop-color="#059669" />
        <stop offset="100%" stop-color="#064E3B" />
      </linearGradient>
      <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FACC15" />
        <stop offset="100%" stop-color="#F59E0B" />
      </linearGradient>
    </defs>

    <!-- Base Canvas -->
    <rect width="${W}" height="${H}" fill="#0F172A" />

    <!-- 1. IMPACT COMIC HEADER BAND -->
    <rect x="0" y="0" width="${W}" height="328" fill="url(#hdrGrad)" />
    <!-- Dynamic comic starburst rays -->
    <g fill="#FFFFFF" fill-opacity="0.07">
      <polygon points="540,164 0,0 180,0" />
      <polygon points="540,164 360,0 540,0" />
      <polygon points="540,164 720,0 900,0" />
      <polygon points="540,164 1080,0 1080,140" />
      <polygon points="540,164 0,200 0,328" />
    </g>

    <!-- Top-left Comic Pill Badge -->
    <rect x="34" y="26" width="380" height="44" rx="22" fill="#DC2626" stroke="#FFFFFF" stroke-width="3" />
    <text x="224" y="55" text-anchor="middle" font-family="Segoe UI, Impact, Arial, sans-serif" font-size="20" font-weight="900" fill="#FFFFFF" letter-spacing="1.2">STOP! WAJIB TAHU UNTUK RS</text>

    <!-- Top-right AKAPRO Ecosystem Tag -->
    <rect x="756" y="26" width="290" height="44" rx="22" fill="#0F172A" fill-opacity="0.75" stroke="#FACC15" stroke-width="2.5" />
    <text x="901" y="54" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#FACC15">EKOSISTEM PINTARKITA • AKAPRO</text>

    <!-- Bold Impact Headline -->
    ${renderLines(headlineLines, 38, isLongHeadline ? 124 : 134, headlineLineHeight, `font-family="Segoe UI, Impact, Arial Black, sans-serif" font-size="${headlineFontSize}" font-weight="900" fill="#FACC15" stroke="#0F172A" stroke-width="2" paint-order="stroke"`)}

    <!-- Sub-banner Warning Strip -->
    <rect x="0" y="328" width="${W}" height="48" fill="#020617" />
    <rect x="0" y="328" width="${W}" height="4" fill="#FACC15" />
    <rect x="0" y="372" width="${W}" height="4" fill="#FACC15" />
    <text x="${W / 2}" y="359" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18.5" font-weight="900" fill="#FDE047" letter-spacing="0.8">${escapeXml(stripText)}</text>

    <!-- 2. 4-PANEL PAIN POINT GRID -->
    <rect x="0" y="376" width="${W}" height="356" fill="#E2E8F0" />
    ${painCardsSvg}

    <!-- 3. FAKTA TAK TERBANTAH BAND -->
    <rect x="0" y="732" width="${W}" height="196" fill="#DBEAFE" />
    <rect x="0" y="732" width="${W}" height="4" fill="#0F172A" />
    <rect x="0" y="924" width="${W}" height="4" fill="#0F172A" />

    <!-- Starburst Badge Left -->
    <rect x="32" y="758" width="224" height="142" rx="18" fill="url(#goldGrad)" stroke="#0F172A" stroke-width="4" />
    <text x="144" y="806" text-anchor="middle" font-family="Segoe UI, Impact, Arial, sans-serif" font-size="30" font-weight="900" fill="#DC2626">FAKTA</text>
    <text x="144" y="842" text-anchor="middle" font-family="Segoe UI, Impact, Arial, sans-serif" font-size="26" font-weight="900" fill="#0F172A">TAK</text>
    <text x="144" y="878" text-anchor="middle" font-family="Segoe UI, Impact, Arial, sans-serif" font-size="25" font-weight="900" fill="#0F172A">TERBANTAH!</text>

    <!-- Facts White Card -->
    <rect x="272" y="754" width="776" height="150" rx="16" fill="#FFFFFF" stroke="#0F172A" stroke-width="3" />
    ${factsSvg}

    <!-- 4. SOLUTION SHOWCASE BAND (PINTARKITA) -->
    <rect x="0" y="928" width="${W}" height="446" fill="url(#solGrad)" />
    <rect x="32" y="952" width="380" height="38" rx="19" fill="#0F172A" stroke="#FACC15" stroke-width="2" />
    <text x="222" y="977" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="900" fill="#FACC15" letter-spacing="1">SOLUSI CERDAS &amp; TERINTEGRASI</text>

    <text x="36" y="1054" font-family="Segoe UI, Impact, Arial Black, sans-serif" font-size="66" font-weight="900" fill="#FFFFFF" stroke="#0F172A" stroke-width="3" paint-order="stroke">${escapeXml(product.code)}</text>
    <rect x="420" y="1012" width="230" height="34" rx="17" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="1.5" />
    <text x="535" y="1034" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="800" fill="#FFFFFF">${escapeXml(product.haki)}</text>

    ${renderLines(taglineLines, 36, 1094, 26, 'font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#ECFDF5"')}

    <!-- 5 Feature Circles -->
    ${featuresSvg}

    <!-- Mini Dashboard Preview Mockup on Right -->
    <g transform="translate(716, 960)">
      <rect x="0" y="0" width="332" height="320" rx="18" fill="#0F172A" stroke="#FFFFFF" stroke-width="3.5" />
      <rect x="0" y="0" width="332" height="42" rx="16" fill="#1E293B" />
      <circle cx="24" cy="21" r="6" fill="#EF4444" />
      <circle cx="44" cy="21" r="6" fill="#F59E0B" />
      <circle cx="64" cy="21" r="6" fill="#10B981" />
      <text x="90" y="26" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" fill="#E2E8F0">DASHBOARD ${escapeXml(product.code)}</text>

      <!-- Bar Chart Graphic -->
      <rect x="24" y="64" width="284" height="132" rx="10" fill="#020617" stroke="#334155" stroke-width="1.5" />
      <rect x="46" y="138" width="28" height="42" rx="4" fill="#38BDF8" />
      <rect x="92" y="114" width="28" height="66" rx="4" fill="#3B82F6" />
      <rect x="138" y="96" width="28" height="84" rx="4" fill="#10B981" />
      <rect x="184" y="84" width="28" height="96" rx="4" fill="#F59E0B" />
      <rect x="230" y="74" width="28" height="106" rx="4" fill="#22C55E" />

      <!-- KPI Pills inside Dashboard -->
      <rect x="24" y="210" width="136" height="44" rx="8" fill="#10B981" fill-opacity="0.2" stroke="#10B981" />
      <text x="92" y="230" text-anchor="middle" font-family="Segoe UI, Arial" font-size="11" fill="#A7F3D0">TRANSPARANSI</text>
      <text x="92" y="246" text-anchor="middle" font-family="Segoe UI, Arial" font-size="15" font-weight="900" fill="#FFFFFF">100% AUDITABEL</text>

      <rect x="172" y="210" width="136" height="44" rx="8" fill="#3B82F6" fill-opacity="0.2" stroke="#3B82F6" />
      <text x="240" y="230" text-anchor="middle" font-family="Segoe UI, Arial" font-size="11" fill="#BFDBFE">EFISIENSI RS</text>
      <text x="240" y="246" text-anchor="middle" font-family="Segoe UI, Arial" font-size="15" font-weight="900" fill="#FFFFFF">REAL-TIME DATA</text>

      <rect x="24" y="266" width="284" height="36" rx="8" fill="#FACC15" />
      <text x="166" y="290" text-anchor="middle" font-family="Segoe UI, Arial" font-size="14" font-weight="900" fill="#0F172A">DATA AKURAT • RS SEHAT &amp; KUAT!</text>
    </g>

    <!-- Bottom Highlight Ribbon inside Solution Band -->
    <rect x="32" y="1316" width="1016" height="40" rx="20" fill="#0F172A" fill-opacity="0.82" stroke="#FACC15" stroke-width="2" />
    <text x="${W / 2}" y="1342" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="800" fill="#FFFFFF">BIAYA TERKENDALI • TATA KELOLA AKUNTABEL • LAYANAN BERMUTU • RS BERDAYA SAING!</text>

    <!-- 5. OFFICIAL CRISP WHITE FOOTER (CTA MUKHSIN HADI + WA + WWW.AKAPRO.ID + LOGO PT AKAPRO) -->
    <rect x="0" y="1374" width="${W}" height="186" fill="#FFFFFF" />
    <rect x="0" y="1374" width="${W}" height="5" fill="#0F172A" />

    <!-- Left CTA Urgent Box -->
    <rect x="24" y="1394" width="320" height="148" rx="14" fill="#FEF3C7" stroke="#0F172A" stroke-width="3" />
    <text x="184" y="1426" text-anchor="middle" font-family="Segoe UI, Impact, Arial, sans-serif" font-size="25" font-weight="900" fill="#DC2626">JANGAN TUNDA LAGI!</text>
    <text x="184" y="1456" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="14.5" font-weight="800" fill="#0F172A">TRANSFORMASI MANAJEMEN RS</text>
    <text x="184" y="1478" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="14.5" font-weight="800" fill="#0F172A">BERSAMA TIM PAKAR AKAPRO</text>
    <rect x="52" y="1494" width="264" height="32" rx="16" fill="#0B3B8C" />
    <text x="184" y="1515" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="800" fill="#FFFFFF">🌐 www.akapro.id</text>

    <!-- Center WhatsApp Contact (Mukhsin Hadi 085726112001) -->
    <line x1="364" y1="1396" x2="364" y2="1542" stroke="#CBD5E1" stroke-width="2.5" />
    <circle cx="404" cy="1434" r="24" fill="#22C55E" />
    <text x="404" y="1443" text-anchor="middle" font-family="Segoe UI Emoji, Arial" font-size="24" fill="#FFFFFF">📞</text>
    <text x="440" y="1428" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#475569">HUBUNGI WHATSAPP:</text>
    <text x="440" y="1464" font-family="Segoe UI, Impact, Arial Black, sans-serif" font-size="31" font-weight="900" fill="#0F172A">085726112001</text>
    <text x="440" y="1496" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#0B3B8C">(Mukhsin Hadi)</text>
    <text x="440" y="1526" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#059669">Konsultasi &amp; Demo Gratis • www.akapro.id</text>

    <!-- Right Official Company Logo Slot + Name -->
    <line x1="726" y1="1396" x2="726" y2="1542" stroke="#CBD5E1" stroke-width="2.5" />
    <!-- Logo image will be composited cleanly at x=742, y=1408 (size 108x108) -->
    <text x="862" y="1450" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" fill="#0F172A">PT. Akademi</text>
    <text x="862" y="1478" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" fill="#0F172A">Profesional</text>
    <text x="862" y="1506" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" fill="#0B3B8C">Indonesia</text>
    <text x="862" y="1530" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#64748B">AKAPRO • PINTARKITA</text>
  </svg>`;

  const safeSlug = String(topic || 'akapro-poster')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
  const fileName = `akapro-infografis-${resolvedPillar}-${safeSlug || 'poster'}-${Date.now()}.png`;
  const outputPath = path.join(ASSETS_DIR, fileName);

  // Render base infographic SVG
  let pipeline = sharp(Buffer.from(svg));

  // Composite the real official PT. Akademi Profesional Indonesia logo from public folder
  if (fs.existsSync(COMPANY_PROFILE.logoPath)) {
    const logoBuffer = await sharp(COMPANY_PROFILE.logoPath)
      .resize(108, 108, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();

    pipeline = pipeline.composite([
      {
        input: logoBuffer,
        left: 742,
        top: 1412,
      },
    ]);
  }

  // Resize if user selected an aspect ratio other than 2:3 while preserving the full infographic cleanly
  let renderedBuffer = await pipeline.png({ quality: 92 }).toBuffer();
  if (resolvedRatio !== '2:3') {
    renderedBuffer = await sharp(renderedBuffer)
      .resize(width, height, {
        fit: 'contain',
        background: { r: 15, g: 23, b: 42, alpha: 1 },
      })
      .png({ quality: 92 })
      .toBuffer();
  }

  await fs.promises.writeFile(outputPath, renderedBuffer);

  return {
    engine: 'Nano Banana Pro — AKAPRO Official Infographic Poster Template',
    pillar: resolvedPillar,
    productCode: product.code,
    fileName,
    localPath: outputPath,
    publicUrl: `/assets/${fileName}`,
    aspectRatio: resolvedRatio,
    width,
    height,
    styleReferenceUsed: {
      template: styleRef.data?.poster_template || 'akapro_infographic_comic',
      companyName: COMPANY_PROFILE.name,
      logoComposited: fs.existsSync(COMPANY_PROFILE.logoPath),
      footerContact: `${COMPANY_PROFILE.cta.picName} (WA: ${COMPANY_PROFILE.cta.whatsappDisplay})`,
      website: COMPANY_PROFILE.websiteDisplay,
    },
  };
}
