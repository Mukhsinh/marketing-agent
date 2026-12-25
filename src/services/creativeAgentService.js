import { getUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';
import { generateCampaignContent } from './contentGenerator.js';

/**
 * AGENT ANJANI — AI Creative Strategist & Copywriter
 * Kecerdasan teks dapat bersumber dari:
 * 1. Google Gemini API
 * 2. OpenRouter API (Claude, Llama, DeepSeek, GPT, Gemini via openrouter.ai)
 * 3. OpenAI / ChatGPT API
 * Menerima hasil riset dari Nabil + catatan revisi dari Direktur Mukhsin,
 * lalu meramu judul, caption, artikel majalah, dan naskah video 30 detik.
 */

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);

async function callAnjaniLlm(prompt, timeoutMs = IS_SERVERLESS ? 2800 : 12000) {
  const cfg = getUploadConfig();
  const anjani = cfg.anjaniCreative || {};
  const provider = (anjani.provider || 'gemini').toLowerCase();
  const reqTimeout = Math.max(1200, timeoutMs);

  // 1. OpenRouter
  if (provider === 'openrouter' && !isPlaceholderValue(anjani.openrouterApiKey)) {
    const model = anjani.model || 'google/gemini-2.0-flash-001';
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${anjani.openrouterApiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://www.akapro.id',
        'X-Title': 'PT. Akademi Profesional Indonesia - Agent Anjani',
      },
      signal: AbortSignal.timeout(reqTimeout),
      body: JSON.stringify({
        model,
        max_tokens: 650,
        temperature: 0.7,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || '';
      return { ok: true, provider: `OpenRouter (${model})`, parsed: JSON.parse(text) };
    }
  }

  // 2. OpenAI / ChatGPT
  if (provider === 'openai' && !isPlaceholderValue(anjani.openaiApiKey)) {
    const model = anjani.model || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${anjani.openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(reqTimeout),
      body: JSON.stringify({
        model,
        max_tokens: 650,
        temperature: 0.7,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || '';
      return { ok: true, provider: `ChatGPT OpenAI (${model})`, parsed: JSON.parse(text) };
    }
  }

  // 3. Google Gemini (dedicated Anjani key or shared Nabil Gemini key — ALSO acts as automatic fallback if OpenAI/ChatGPT quota is exhausted!)
  const geminiKey = !isPlaceholderValue(anjani.geminiApiKey) ? anjani.geminiApiKey : cfg.aiAgent?.apiKey;
  if (!isPlaceholderValue(geminiKey)) {
    const model = anjani.model && !anjani.model.includes('/') && !anjani.model.startsWith('gpt')
      ? anjani.model
      : 'gemini-2.5-flash';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(reqTimeout),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1024, responseMimeType: 'application/json' },
        }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return {
        ok: true,
        provider: provider === 'openai' ? `Google Gemini (${model}) [Auto-Fallback dari ChatGPT]` : `Google Gemini (${model})`,
        parsed: JSON.parse(text),
      };
    }
  }

  return { ok: false, provider: 'Anjani Built-in Creative Engine (0 Token)' };
}

export async function craftCreativeWithAnjani({
  topic,
  platforms,
  ctaGoal,
  ctaUrl,
  pillar,
  directorFeedback = '',
  variantSeed = 0,
  timeoutMs = IS_SERVERLESS ? 2800 : 12000,
}) {
  // Base structured generation (zero LLM token cost, 100% AKAPRO magazine & social rules compliant)
  const base = generateCampaignContent({
    topic,
    platforms,
    ctaGoal,
    ctaUrl,
    pillar,
    variantSeed,
  });

  let engineUsed = 'Anjani Built-in Creative Engine (0 Token)';

  // If LLM API key is configured OR Director Mukhsin gave explicit revision feedback, enrich via Anjani LLM
  try {
    const feedbackBlock = directorFeedback
      ? `INSTRUKSI REVISI WAJIB DARI DIREKTUR MUKHSIN: "${directorFeedback}". Terapkan revisi ini secara nyata pada judul, hook, dan caption!`
      : 'Buat judul & hook super menarik bergaya majalah eksekutif perumahsakitan Indonesia.';

    const prompt = `Anda adalah Anjani, Creative Copywriter AI di PT. Akademi Profesional Indonesia (AKAPRO, www.akapro.id, WA Mukhsin Hadi 085726112001).
Topik riset dari Nabil: "${topic}" | Produk: ${base.productCode}
${feedbackBlock}
Balas JSON padat (Bahasa Indonesia):
{"headline":"judul headline poster & artikel yang tajam","shortHook":"hook 1 kalimat untuk medsos","highlightNote":"poin penekanan revisi/copywriting 1-2 kalimat"}`;

    const llm = await callAnjaniLlm(prompt, timeoutMs);
    if (llm.ok && llm.parsed?.headline) {
      engineUsed = `Anjani via ${llm.provider}`;
      base.aiGeneratedTitle = llm.parsed.headline;
      for (const p of Object.keys(base.platformContents)) {
        base.platformContents[p].title = llm.parsed.headline;
        if (llm.parsed.shortHook && p !== 'website') {
          base.platformContents[p].caption = `${llm.parsed.shortHook}\n\n${base.platformContents[p].caption}`;
        }
      }
    } else if (directorFeedback) {
      // Deterministic feedback application even when running in 0-token local mode
      const cleanFb = String(directorFeedback).trim();
      base.aiGeneratedTitle = `${base.aiGeneratedTitle} — ${cleanFb.slice(0, 56)}`;
      base.aiGeneratedSummary = `[Revisi Anjani atas arahan Direktur Mukhsin: "${cleanFb}"] ${base.aiGeneratedSummary}`;
      for (const p of Object.keys(base.platformContents)) {
        base.platformContents[p].title = base.aiGeneratedTitle;
        if (p !== 'website') {
          base.platformContents[p].caption = `📌 ${cleanFb}\n\n${base.platformContents[p].caption}`;
        }
      }
      base.websiteArticle.html = `<div style="padding:12px 18px;margin-bottom:14px;background:#eef2ff;border-left:4px solid #4f46e5;border-radius:8px;font-size:13px;color:#1e1b4b;"><strong>✨ Fokus Revisi Editorial (Arahan Direktur Mukhsin):</strong> ${cleanFb.replace(/</g, '&lt;')}</div>` + base.websiteArticle.html;
    }
  } catch (err) {
    console.warn('[Anjani] Creative LLM fallback:', err.message);
  }

  return {
    ...base,
    anjaniEngine: engineUsed,
  };
}

