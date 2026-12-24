import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ASSETS_DIR, ROOT_DIR } from '../db/database.js';
import { getUploadConfig, getStyleReference, isPlaceholderValue } from '../config/markdownConfig.js';
import { COMPANY_PROFILE, detectHospitalPillar } from '../config/companyProfile.js';

/**
 * REAL NANO BANANA PRO — AKAPRO Comic Infographic Poster Generator
 * 1. Calls Google Nano Banana Pro (nano-banana-pro-preview / gemini-3.1-flash-image-preview / gemini-2.5-flash-image)
 *    with the official AKAPRO comic-book infographic reference style (public/style_reference_poster.jpg)
 *    to generate richly illustrated Indonesian hospital comic infographic posters!
 * 2. Composites the crisp, guaranteed-accurate white official footer bar via sharp:
 *    - Left: "JANGAN TUNDA LAGI!" CTA + www.akapro.id
 *    - Center: Green WhatsApp Icon + HUBUNGI: 085726112001 (Mukhsin Hadi)
 *    - Right: Official Logo (public/Logo PT Akademi Profesional Indonesia.jpeg) + "PT. Akademi Profesional Indonesia"
 * 3. Falls back cleanly to local rendering only if API key is missing or unreachable.
 */

const STYLE_REF_POSTER_PATH = path.join(ROOT_DIR, 'public', 'style_reference_poster.jpg');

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

function buildNanoBananaComicPrompt({ topic, title, product }) {
  const pains = product.painPoints
    .slice(0, 4)
    .map((p, i) => `Panel ${i + 1}: Red header "${p.title}" — expressive Indonesian hospital cartoon scene illustrating "${p.desc}" with crisp white bottom caption box`)
    .join('\n');

  const facts = product.facts.slice(0, 4).map((f) => `- ${f}`).join('\n');
  const features = product.features.slice(0, 5).join(', ');

  return `Create a super vibrant, professional Indonesian editorial COMIC-BOOK INFOGRAPHIC POSTER (vertical 2:3 aspect ratio) strictly matching the exact illustration style, dynamic comic art quality, expressive Indonesian doctor/hospital director/nurse characters, speech bubbles, bold outlined comic typography, and dense infographic layout of the attached reference poster!

ALL TEXT MUST BE IN CLEAN, ACCURATE, LEGIBLE BAHASA INDONESIA:

1. TOP IMPACT HEADER (top 20%):
   - Vibrant radial green/blue comic starburst background with a modern Indonesian hospital building ("RSUD / RUMAH SAKIT") on the right.
   - Expressive cartoon Indonesian hospital director/doctor in a white coat holding his head in shock with a comic speech bubble asking a dramatic question about "${topic}".
   - Huge bold 3D comic-outlined headline in RED, WHITE, and YELLOW: "${(title || topic).slice(0, 75).toUpperCase()}".
   - Dark black/navy horizontal warning strip below header with bright yellow bold text: "TANPA ${product.code} YANG BENAR, MANAJEMEN RS BERJALAN DALAM KEGELAPAN!"

2. MIDDLE 4-COLUMN ILLUSTRATED COMIC PANELS (next 28%):
   - 4 side-by-side comic-book panels with bold black borders, red top title bars, rich expressive cartoon scenes of Indonesian hospital staff & finance problems, and crisp white caption boxes at the bottom:
${pains}

3. "FAKTA TAK TERBANTAH!" BAND (next 14%):
   - Left comic yellow-orange starburst badge: "FAKTA TAK TERBANTAH!"
   - Center white box with green checkmarks listing these exact 4 points:
${facts}
   - Right expressive cartoon doctor/consultant pointing thoughtfully with speech bubble: "SAATNYA BERHENTI TEBAK-TEBAKAN, SAATNYA DIGITALISASI SECARA SISTEMATIS!"

4. SOLUTION SHOWCASE BAND (next 28%):
   - Bright fresh teal-green & sky-blue sunburst background.
   - Left: Confident smiling Indonesian superhero/batik professional mascot pointing upward proudly.
   - Center-top bold yellow banner: "SOLUSI CERDAS & TERINTEGRASI" and huge crisp logo text "${product.code}" with subtitle "${product.tagline}".
   - 5 colorful circular infographic icon badges in a row showing: ${features}.
   - Right: Sleek modern laptop and smartphone displaying a colorful real-time analytics dashboard labeled "${product.code}" + comic yellow starburst: "DATA AKURAT, KEPUTUSAN TEPAT, RS SEHAT & KUAT!"

5. BOTTOM 10% CLEAN WHITE FOOTER ZONE:
   - Leave the very bottom 10% of the poster as a clean solid pure white strip (do NOT put random gibberish phone numbers or distorted logos there, because our system will composite the exact official logo and contact footer on top).

Style requirements: ultra-crisp vector comic-book lineart, cel-shaded vibrant colors, expressive faces, zero blurry text, magazine-grade Indonesian healthcare marketing poster quality.`;
}

async function callChatGptImageApi({ prompt, aspectRatio = '2:3' }) {
  const cfg = getUploadConfig();
  const openaiKey = !isPlaceholderValue(cfg.nanoBanana?.openaiImageApiKey)
    ? cfg.nanoBanana.openaiImageApiKey
    : !isPlaceholderValue(cfg.anjaniCreative?.openaiApiKey)
      ? cfg.anjaniCreative.openaiApiKey
      : '';

  if (!openaiKey) return { ok: false, reason: 'ChatGPT Image API Key belum dipasang' };

  const model = cfg.nanoBanana?.openaiImageModel || 'gpt-image-1';
  const size = aspectRatio === '16:9' ? '1536x1024' : aspectRatio === '1:1' ? '1024x1024' : '1024x1536';

  try {
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        prompt,
        n: 1,
        size,
        quality: 'high',
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        reason: `ChatGPT (${model}) HTTP ${res.status}: ${data.error?.message || 'Quota habis / gagal'}`,
      };
    }

    const item = (data.data || [])[0];
    if (item?.b64_json) {
      return { ok: true, model, buffer: Buffer.from(item.b64_json, 'base64') };
    }
    if (item?.url) {
      const imgRes = await fetch(item.url);
      if (imgRes.ok) {
        return { ok: true, model, buffer: Buffer.from(await imgRes.arrayBuffer()) };
      }
    }
    return { ok: false, reason: `ChatGPT (${model}) tidak mengembalikan gambar` };
  } catch (err) {
    return { ok: false, reason: `ChatGPT (${model}): ${err.message}` };
  }
}

async function callNanoBananaApi({ prompt, aspectRatio = '2:3' }) {
  const cfg = getUploadConfig();
  const apiKey = !isPlaceholderValue(cfg.nanoBanana?.apiKey)
    ? cfg.nanoBanana.apiKey
    : !isPlaceholderValue(cfg.aiAgent?.apiKey)
      ? cfg.aiAgent.apiKey
      : '';

  if (!apiKey) return { ok: false, reason: 'Nano Banana API Key belum dipasang' };

  const parts = [{ text: prompt }];

  // Attach the official AKAPRO comic infographic poster as visual style reference!
  if (fs.existsSync(STYLE_REF_POSTER_PATH)) {
    const refBase64 = fs.readFileSync(STYLE_REF_POSTER_PATH).toString('base64');
    parts.push({
      inline_data: {
        mime_type: 'image/jpeg',
        data: refBase64,
      },
    });
  }

  const candidateModels = [
    'nano-banana-pro-preview',
    'gemini-3.1-flash-image-preview',
    'gemini-2.5-flash-image',
  ];

  let lastError = '';
  for (const model of candidateModels) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseModalities: ['IMAGE', 'TEXT'],
              imageConfig: { aspectRatio: aspectRatio === '16:9' ? '16:9' : aspectRatio === '1:1' ? '1:1' : aspectRatio === '9:16' ? '9:16' : '2:3' },
            },
          }),
        }
      );

      if (!res.ok) {
        const errTxt = await res.text();
        lastError = `${model} HTTP ${res.status}: ${errTxt.slice(0, 140)}`;
        continue;
      }

      const data = await res.json();
      const candParts = data?.candidates?.[0]?.content?.parts || [];
      const imgPart = candParts.find((p) => p.inlineData?.data || p.inline_data?.data);
      const b64 = imgPart?.inlineData?.data || imgPart?.inline_data?.data;
      if (b64) {
        return {
          ok: true,
          model,
          buffer: Buffer.from(b64, 'base64'),
        };
      }
      lastError = `${model} tidak mengembalikan gambar`;
    } catch (err) {
      lastError = `${model}: ${err.message}`;
    }
  }

  return { ok: false, reason: lastError || 'Nano Banana API gagal' };
}

/**
 * Composites our guaranteed-accurate crisp white official AKAPRO footer
 * (Logo PT. Akademi Profesional Indonesia + Mukhsin Hadi 085726112001 + www.akapro.id)
 * onto the bottom of any Nano Banana generated poster!
 */
export async function applyOfficialAkaproFooter(imageBuffer, targetWidth, targetHeight) {
  const footerH = Math.round(targetHeight * 0.118);
  const artH = targetHeight - footerH;

  // Resize the Nano Banana artwork cleanly into the upper area
  const artResized = await sharp(imageBuffer)
    .resize(targetWidth, artH, { fit: 'cover', position: 'top' })
    .png()
    .toBuffer();

  const W = targetWidth;
  const H = footerH;
  const scale = W / 1080;
  const s = (n) => Math.round(n * scale);

  const footerSvg = `
  <svg width="${W}" height="${H}" viewBox="0 0 1080 184" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="184" fill="#FFFFFF" />
    <rect width="1080" height="5" fill="#0F172A" />

    <!-- Left CTA Urgent Box -->
    <rect x="22" y="18" width="322" height="148" rx="14" fill="#FEF3C7" stroke="#0F172A" stroke-width="3" />
    <text x="183" y="50" text-anchor="middle" font-family="Segoe UI, Impact, Arial, sans-serif" font-size="25" font-weight="900" fill="#DC2626">JANGAN TUNDA LAGI!</text>
    <text x="183" y="80" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="14.5" font-weight="800" fill="#0F172A">TRANSFORMASI MANAJEMEN RS</text>
    <text x="183" y="102" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="14.5" font-weight="800" fill="#0F172A">BERSAMA TIM PAKAR AKAPRO</text>
    <rect x="52" y="118" width="262" height="32" rx="16" fill="#0B3B8C" />
    <text x="183" y="139" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="800" fill="#FFFFFF">www.akapro.id</text>

    <!-- Center WhatsApp Contact -->
    <line x1="364" y1="20" x2="364" y2="164" stroke="#CBD5E1" stroke-width="2.5" />
    <circle cx="404" cy="60" r="24" fill="#22C55E" />
    <text x="404" y="69" text-anchor="middle" font-family="Segoe UI, Arial" font-size="22" font-weight="900" fill="#FFFFFF">WA</text>
    <text x="440" y="54" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#475569">HUBUNGI WHATSAPP:</text>
    <text x="440" y="90" font-family="Segoe UI, Impact, Arial Black, sans-serif" font-size="32" font-weight="900" fill="#0F172A">085726112001</text>
    <text x="440" y="122" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#0B3B8C">(Mukhsin Hadi)</text>
    <text x="440" y="152" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#059669">Konsultasi &amp; Demo Gratis • www.akapro.id</text>

    <!-- Right Official Company Logo Slot + Name -->
    <line x1="726" y1="20" x2="726" y2="164" stroke="#CBD5E1" stroke-width="2.5" />
    <text x="862" y="72" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" fill="#0F172A">PT. Akademi</text>
    <text x="862" y="100" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" fill="#0F172A">Profesional</text>
    <text x="862" y="128" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" fill="#0B3B8C">Indonesia</text>
    <text x="862" y="152" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#64748B">AKAPRO • PINTARKITA</text>
  </svg>`;

  const footerBase = await sharp(Buffer.from(footerSvg)).resize(W, H).png().toBuffer();

  const composites = [
    { input: artResized, left: 0, top: 0 },
    { input: footerBase, left: 0, top: artH },
  ];

  if (fs.existsSync(COMPANY_PROFILE.logoPath)) {
    const logoSize = Math.max(64, s(108));
    const logoBuffer = await sharp(COMPANY_PROFILE.logoPath)
      .resize(logoSize, logoSize, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();

    composites.push({
      input: logoBuffer,
      left: s(742),
      top: artH + Math.round((H - logoSize) / 2),
    });
  }

  return sharp({
    create: {
      width: targetWidth,
      height: targetHeight,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite(composites)
    .png({ quality: 92 })
    .toBuffer();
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

  const safeSlug = String(topic || 'akapro-poster')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
  const fileName = `akapro-nanobanana-${resolvedPillar}-${safeSlug || 'poster'}-${Date.now()}.png`;
  const outputPath = path.join(ASSETS_DIR, fileName);

  // 1. PRIORITY 1: ChatGPT Ultra HD Image API (gpt-image-1) -> AUTO-FALLBACK to Nano Banana Pro when free plan/credits run out!
  const cfg = getUploadConfig();
  const primaryProvider = cfg.nanoBanana?.primaryProvider || 'chatgpt_first';
  const prompt = buildNanoBananaComicPrompt({ topic, title, product });

  let cgResult = null;
  if (primaryProvider === 'chatgpt_first') {
    cgResult = await callChatGptImageApi({ prompt, aspectRatio: resolvedRatio });
    if (cgResult.ok && cgResult.buffer) {
      // Ultra HD output (1440x2080 for 2:3)
      const hdW = resolvedRatio === '2:3' ? 1440 : width;
      const hdH = resolvedRatio === '2:3' ? 2080 : height;
      const finalBuffer = await applyOfficialAkaproFooter(cgResult.buffer, hdW, hdH);
      await fs.promises.writeFile(outputPath, finalBuffer);

      return {
        engine: `ChatGPT Ultra HD LIVE (${cgResult.model}) + Official AKAPRO Footer`,
        pillar: resolvedPillar,
        productCode: product.code,
        fileName,
        localPath: outputPath,
        publicUrl: `/assets/${fileName}`,
        aspectRatio: resolvedRatio,
        width: hdW,
        height: hdH,
        styleReferenceUsed: {
          template: 'akapro_comic_infographic_chatgpt_ultrahd',
          companyName: COMPANY_PROFILE.name,
          logoComposited: fs.existsSync(COMPANY_PROFILE.logoPath),
          footerContact: `${COMPANY_PROFILE.cta.picName} (WA: ${COMPANY_PROFILE.cta.whatsappDisplay})`,
          website: COMPANY_PROFILE.websiteDisplay,
        },
      };
    }
    console.warn('[ImageGenerator] ChatGPT quota/error -> Auto-switching to Nano Banana Pro:', cgResult.reason);
  }

  // 2. PRIORITY 2 (Auto-Fallback): REAL Nano Banana Pro AI Comic Infographic Generation!
  const nb = await callNanoBananaApi({ prompt, aspectRatio: resolvedRatio });

  if (nb.ok && nb.buffer) {
    const finalBuffer = await applyOfficialAkaproFooter(nb.buffer, width, height);
    await fs.promises.writeFile(outputPath, finalBuffer);

    return {
      engine: `Nano Banana Pro LIVE (${nb.model})${cgResult ? ' [Auto-Fallback dari ChatGPT]' : ''}`,
      pillar: resolvedPillar,
      productCode: product.code,
      fileName,
      localPath: outputPath,
      publicUrl: `/assets/${fileName}`,
      aspectRatio: resolvedRatio,
      width,
      height,
      styleReferenceUsed: {
        template: 'akapro_comic_infographic_nanobanana_pro',
        companyName: COMPANY_PROFILE.name,
        logoComposited: fs.existsSync(COMPANY_PROFILE.logoPath),
        footerContact: `${COMPANY_PROFILE.cta.picName} (WA: ${COMPANY_PROFILE.cta.whatsappDisplay})`,
        website: COMPANY_PROFILE.websiteDisplay,
      },
    };
  }

  // 2. Fallback to Official Illustrated AKAPRO Comic Master Template when Nano Banana key is on Free Tier (429)
  console.warn('[ImageGenerator] Nano Banana API fallback:', nb.reason);
  const pillarTemplateMap = {
    unit_cost: path.join(ROOT_DIR, 'public', 'templates', 'poster_unit_cost.jpg'),
    remunerasi: path.join(ROOT_DIR, 'public', 'templates', 'poster_remunerasi.jpg'),
  };
  const chosenTemplate =
    (pillarTemplateMap[resolvedPillar] && fs.existsSync(pillarTemplateMap[resolvedPillar]))
      ? pillarTemplateMap[resolvedPillar]
      : STYLE_REF_POSTER_PATH;

  const fallbackBg = fs.existsSync(chosenTemplate)
    ? fs.readFileSync(chosenTemplate)
    : await sharp({
        create: { width, height, channels: 4, background: { r: 11, g: 59, b: 140, alpha: 1 } },
      })
        .png()
        .toBuffer();

  const finalBuffer = await applyOfficialAkaproFooter(fallbackBg, width, height);
  await fs.promises.writeFile(outputPath, finalBuffer);

  return {
    engine: `AKAPRO Master Comic Template (Nano Banana API: ${String(nb.reason || '').slice(0, 80)})`,
    pillar: resolvedPillar,
    productCode: product.code,
    fileName,
    localPath: outputPath,
    publicUrl: `/assets/${fileName}`,
    aspectRatio: resolvedRatio,
    width,
    height,
    styleReferenceUsed: {
      template: path.basename(chosenTemplate),
      companyName: COMPANY_PROFILE.name,
      logoComposited: fs.existsSync(COMPANY_PROFILE.logoPath),
    },
  };
}
