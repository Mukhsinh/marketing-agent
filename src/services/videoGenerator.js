import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ASSETS_DIR } from '../db/database.js';
import { COMPANY_PROFILE, detectHospitalPillar } from '../config/companyProfile.js';
import { buildDefault30sScript } from './researchAgentService.js';

let _sharpMod = null;
async function getSharp() {
  if (!_sharpMod) {
    const m = await import('sharp');
    _sharpMod = m.default || m;
  }
  return _sharpMod;
}

let _ffmpegBin = null;
async function getFfmpegPath() {
  if (!_ffmpegBin) {
    const m = await import('ffmpeg-static');
    _ffmpegBin = m.default || m;
  }
  return _ffmpegBin;
}

const execFileAsync = promisify(execFile);
const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);

/**
 * 30-Second Professional Short Video Generator (9:16 Vertical 1080x1920 MP4)
 * Ready for automatic upload to YouTube Shorts, Instagram Reels, Facebook Reels, and TikTok.
 * Renders 4 crisp editorial frames + composites official PT. Akademi Profesional Indonesia logo
 * and encodes a real 30-second H.264 MP4 via ffmpeg-static.
 */

function escapeXml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text, maxChars, maxLines = 4) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (test.length <= maxChars) cur = test;
    else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function renderLines(lines, x, y, lh, attrs) {
  return lines.map((l, i) => `<text x="${x}" y="${y + i * lh}" ${attrs}>${escapeXml(l)}</text>`).join('\n');
}

function buildSceneSvg({ sceneNum, badge, headline, bodyLines, accentColor, bgTop, bgBottom, footerText, isOutro = false }) {
  const W = 1080;
  const H = 1920;
  const hLines = wrapText(headline, 20, 4);

  return `
  <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgTop}" />
        <stop offset="100%" stop-color="${bgBottom}" />
      </linearGradient>
    </defs>

    <rect width="${W}" height="${H}" fill="url(#bg)" />

    <!-- Subtle editorial grid -->
    <g stroke="#FFFFFF" stroke-opacity="0.06" stroke-width="1.5">
      <line x1="72" y1="0" x2="72" y2="${H}" />
      <line x1="${W - 72}" y1="0" x2="${W - 72}" y2="${H}" />
      <line x1="0" y1="240" x2="${W}" y2="240" />
      <line x1="0" y1="1620" x2="${W}" y2="1620" />
    </g>

    <!-- Progress bar top (4 segments for 30s short video) -->
    ${[1, 2, 3, 4]
      .map((n) => {
        const bx = 72 + (n - 1) * 238;
        const fill = n <= sceneNum ? accentColor : 'rgba(255,255,255,0.18)';
        return `<rect x="${bx}" y="76" width="222" height="10" rx="5" fill="${fill}" />`;
      })
      .join('\n')}

    <!-- Top Brand Pill -->
    <rect x="72" y="128" width="520" height="58" rx="29" fill="${accentColor}" />
    <text x="332" y="166" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="#0F172A" letter-spacing="1">${escapeXml(badge)}</text>

    <text x="${W - 72}" y="166" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#CBD5E1">SHORTS • 30 DETIK</text>

    <!-- Main Headline -->
    ${renderLines(hLines, 72, 370, 84, 'font-family="Segoe UI, Impact, Arial Black, sans-serif" font-size="68" font-weight="900" fill="#FFFFFF"')}

    <!-- Accent Divider -->
    <rect x="72" y="${370 + hLines.length * 84 + 20}" width="160" height="10" rx="5" fill="${accentColor}" />

    <!-- Content Cards -->
    ${bodyLines
      .map((item, idx) => {
        const cy = 780 + idx * 210;
        const wrapped = wrapText(item, 32, 3);
        return `
          <rect x="72" y="${cy}" width="${W - 144}" height="182" rx="24" fill="#FFFFFF" fill-opacity="0.10" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2" />
          <circle cx="136" cy="${cy + 91}" r="30" fill="${accentColor}" />
          <text x="136" y="${cy + 102}" text-anchor="middle" font-family="Segoe UI, Arial" font-size="28" font-weight="900" fill="#0F172A">${idx + 1}</text>
          ${renderLines(wrapped, 194, cy + 68, 40, 'font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="#F8FAFC"')}
        `;
      })
      .join('\n')}

    ${
      isOutro
        ? `
      <!-- Outro Big WhatsApp CTA Box -->
      <rect x="72" y="1140" width="${W - 144}" height="280" rx="28" fill="#22C55E" />
      <text x="${W / 2}" y="1216" text-anchor="middle" font-family="Segoe UI, Arial" font-size="30" font-weight="800" fill="#ECFDF5">HUBUNGI WHATSAPP KONSULTASI GRATIS:</text>
      <text x="${W / 2}" y="1298" text-anchor="middle" font-family="Segoe UI, Impact, Arial Black" font-size="74" font-weight="900" fill="#FFFFFF">085726112001</text>
      <text x="${W / 2}" y="1366" text-anchor="middle" font-family="Segoe UI, Arial" font-size="36" font-weight="800" fill="#052E16">Mukhsin Hadi • www.akapro.id</text>
    `
        : ''
    }

    <!-- Crisp White Brand Footer -->
    <rect x="0" y="1660" width="${W}" height="260" fill="#FFFFFF" />
    <rect x="0" y="1660" width="${W}" height="8" fill="${accentColor}" />
    <!-- Logo composited at left=72, top=1716 (140x140) -->
    <text x="242" y="1752" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="900" fill="#0F172A">PT. Akademi Profesional Indonesia</text>
    <text x="242" y="1802" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#0B3B8C">WA: 085726112001 (Mukhsin Hadi) • www.akapro.id</text>
    <text x="242" y="1848" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#64748B">${escapeXml(footerText)}</text>
  </svg>`;
}

export async function generateShortVideo30s({ topic, title, pillar = '', customScript = null, timeoutMs = IS_SERVERLESS ? 4500 : 60000 }) {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const resolvedPillar = detectHospitalPillar(topic || title, pillar);
  const product = COMPANY_PROFILE.products[resolvedPillar] || COMPANY_PROFILE.products.unit_cost;
  const script = Array.isArray(customScript) && customScript.length >= 4
    ? customScript
    : buildDefault30sScript(title || topic, product);

  const stamp = Date.now();
  const safeSlug = String(topic || 'akapro-short')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  const tmpDir = path.join(ASSETS_DIR, `_tmp_vid_${stamp}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  const sharp = await getSharp();
  const ffmpegPath = await getFfmpegPath();

  // Prepare logo overlay buffer once
  let logoBuffer = null;
  if (fs.existsSync(COMPANY_PROFILE.logoPath)) {
    logoBuffer = await sharp(COMPANY_PROFILE.logoPath)
      .resize(140, 140, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
  }

  const sceneDefs = [
    {
      sceneNum: 1,
      duration: 6,
      badge: '01 • ISU VIRAL PERUMAHSAKITAN',
      headline: (title || topic).slice(0, 76),
      bodyLines: [script[0]?.voiceover || product.painPoints[0].desc],
      accentColor: '#FACC15',
      bgTop: '#0B3B8C',
      bgBottom: '#0F172A',
      footerText: 'Ekosistem PINTARKITA • Solusi Terpadu Manajemen Rumah Sakit',
    },
    {
      sceneNum: 2,
      duration: 9,
      badge: '02 • FAKTA & ANALISIS LAPANGAN',
      headline: 'MENGAPA RS SERING TERANCAM KRISIS?',
      bodyLines: product.painPoints.slice(0, 3).map((p) => `${p.title}: ${p.desc}`),
      accentColor: '#F87171',
      bgTop: '#7F1D1D',
      bgBottom: '#0F172A',
      footerText: 'Berdasarkan kajian regulasi Kemenkes RI, BPJS Kesehatan & Kemendagri BLUD',
    },
    {
      sceneNum: 3,
      duration: 9,
      badge: `03 • SOLUSI ${product.code}`,
      headline: `${product.code} — Solusi Digital RS`,
      bodyLines: product.features.slice(0, 3).map((f) => `${f} — Terintegrasi & Siap Audit`),
      accentColor: '#34D399',
      bgTop: '#065F46',
      bgBottom: '#0F172A',
      footerText: `${product.tagline}`,
    },
    {
      sceneNum: 4,
      duration: 6,
      badge: '04 • KONSULTASI & DEMO GRATIS',
      headline: 'TRANSFORMASI RS ANDA HARI INI!',
      bodyLines: [script[3]?.voiceover || 'Jadwalkan demo gratis aplikasi PINTARKITA & Bimtek RS bersama tim pakar AKAPRO.'],
      accentColor: '#38BDF8',
      bgTop: '#0F172A',
      bgBottom: '#1E3A8A',
      footerText: 'YouTube Shorts • Instagram Reels • Facebook Reels • TikTok',
      isOutro: true,
    },
  ];

  const concatLines = [];
  for (let i = 0; i < sceneDefs.length; i++) {
    const def = sceneDefs[i];
    const framePath = path.join(tmpDir, `scene_${i + 1}.png`);
    const svg = buildSceneSvg(def);
    let img = sharp(Buffer.from(svg));
    if (logoBuffer) {
      img = img.composite([{ input: logoBuffer, left: 72, top: 1716 }]);
    }
    await img.png({ quality: 90 }).toFile(framePath);
    const normalizedPath = framePath.replace(/\\/g, '/');
    concatLines.push(`file '${normalizedPath}'`);
    concatLines.push(`duration ${def.duration}`);
  }
  // ffmpeg concat demuxer requires repeating the last file
  const lastFramePath = path.join(tmpDir, `scene_${sceneDefs.length}.png`).replace(/\\/g, '/');
  concatLines.push(`file '${lastFramePath}'`);

  const listPath = path.join(tmpDir, 'concat.txt');
  fs.writeFileSync(listPath, concatLines.join('\n'), 'utf8');

  const fileName = `akapro-short-30s-${resolvedPillar}-${safeSlug || 'video'}-${stamp}.mp4`;
  const outputPath = path.join(ASSETS_DIR, fileName);

  try {
    const vf = IS_SERVERLESS
      ? 'fps=10,scale=720:1280:flags=fast_bilinear,format=yuv420p'
      : 'fps=24,scale=1080:1920:flags=lanczos,format=yuv420p';
    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', listPath,
        '-vf', vf,
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', IS_SERVERLESS ? '28' : '24',
        '-movflags', '+faststart',
        '-t', '30',
        outputPath,
      ],
      { timeout: Math.max(2500, timeoutMs) }
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return {
    engine: 'AKAPRO 30s Short Video Pipeline (1080x1920 MP4)',
    durationSeconds: 30,
    aspectRatio: '9:16',
    fileName,
    localPath: outputPath,
    publicUrl: `/assets/${fileName}`,
    script,
  };
}

