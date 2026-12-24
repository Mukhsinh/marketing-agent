import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import yaml from 'js-yaml';
import { ROOT_DIR } from '../db/database.js';

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
const SERVERLESS_CFG_DIR = '/tmp/akapro_config';
let inMemoryUploadConfig = null;

export const CONFIG_PATHS = {
  styleReference: path.join(ROOT_DIR, 'style_reference.md'),
  uploadConfig: path.join(ROOT_DIR, 'upload_config.md'),
  titleRequirement: path.join(ROOT_DIR, 'title_requirement.md'),
  mcpConfig: path.join(ROOT_DIR, 'mcp_config.json'),
};

function resolveReadablePath(filePath) {
  if (IS_SERVERLESS) {
    const tmpPath = path.join(SERVERLESS_CFG_DIR, path.basename(filePath));
    if (fs.existsSync(tmpPath)) return tmpPath;
  }
  return filePath;
}

function resolveWritablePath(filePath) {
  if (IS_SERVERLESS) {
    fs.mkdirSync(SERVERLESS_CFG_DIR, { recursive: true });
    return path.join(SERVERLESS_CFG_DIR, path.basename(filePath));
  }
  return filePath;
}

function readMarkdownFile(filePath, fallbackData = {}, fallbackBody = '') {
  const target = resolveReadablePath(filePath);
  if (!fs.existsSync(target)) {
    return { data: fallbackData, content: fallbackBody, raw: '' };
  }
  const raw = fs.readFileSync(target, 'utf8');
  const parsed = matter(raw);
  return {
    data: parsed.data || fallbackData,
    content: (parsed.content || '').trim(),
    raw,
  };
}

function writeMarkdownFile(filePath, data, bodyContent = '') {
  const yamlStr = yaml.dump(data, {
    lineWidth: 120,
    noRefs: true,
    quotingType: '"',
    forceQuotes: false,
  });
  const finalBody = bodyContent ? `\n${bodyContent.trim()}\n` : '\n';
  const markdown = `---\n${yamlStr}---\n${finalBody}`;
  const target = resolveWritablePath(filePath);
  fs.writeFileSync(target, markdown, 'utf8');
  return readMarkdownFile(filePath);
}

export function getStyleReference() {
  return readMarkdownFile(CONFIG_PATHS.styleReference, {
    style_image_url: '',
    brand_colors: { primary: '#0F172A', accent: '#3B82F6' },
    visual_mood: 'Modern, bersih, profesional',
    aspect_ratios: { default: '1:1', story_reels: '9:16', linkedin_website: '16:9' },
  });
}

export function saveStyleReference(data, bodyContent) {
  const current = getStyleReference();
  const nextBody = bodyContent !== undefined ? bodyContent : current.content;
  return writeMarkdownFile(CONFIG_PATHS.styleReference, data, nextBody);
}

function cleanEnvVal(v) {
  return String(v || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

export function getUploadConfig() {
  const parsed =
    IS_SERVERLESS && inMemoryUploadConfig
      ? inMemoryUploadConfig
      : readMarkdownFile(CONFIG_PATHS.uploadConfig, {
          upload_post: { api_key: '', profile_user: '', default_platforms: ['x', 'linkedin', 'facebook', 'instagram'] },
          telegram: { bot_token: '', admin_chat_id: '', require_approval: true },
          website_cms: { type: 'wordpress', endpoint_url: '', api_token: '' },
        });

  // Helper convenience fields matching master prompt spec
  const supabase = parsed.data.supabase || {};
  const googleDrive = parsed.data.google_drive || {};
  const aiAgent = parsed.data.ai_agent || {};
  const anjaniCreative = parsed.data.anjani_creative || {};
  const nanoBanana = parsed.data.nano_banana || {};
  const hasanCrmAi = parsed.data.hasan_crm_ai || {};
  const uploadPost = parsed.data.upload_post || {};
  const telegram = parsed.data.telegram || {};
  const websiteCms = parsed.data.website_cms || {};

  return {
    ...parsed,
    supabase: (() => {
      const envRef = cleanEnvVal(process.env.SUPABASE_PROJECT_REF || process.env.project_ref);
      const envUrl = cleanEnvVal(process.env.SUPABASE_URL || process.env.url);
      const envAnon = cleanEnvVal(process.env.SUPABASE_ANON_KEY || process.env.anon_key);
      const envSrk = cleanEnvVal(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.service_role_key);
      const envToken = cleanEnvVal(process.env.SUPABASE_ACCESS_TOKEN || process.env.access_token);
      const envMcp = cleanEnvVal(process.env.mcp_url);
      return {
        projectRef: supabase.project_ref || envRef || '',
        url: supabase.url || envUrl || (envRef ? `https://${envRef}.supabase.co` : ''),
        anonKey: supabase.anon_key || envAnon || '',
        serviceRoleKey: supabase.service_role_key || envSrk || '',
        accessToken: supabase.access_token || envToken || '',
        mcpUrl: supabase.mcp_url || envMcp || '',
      };
    })(),
    googleDrive: {
      enabled: Boolean(googleDrive.enabled),
      folderId: googleDrive.folder_id || '',
      webhookUrl: googleDrive.webhook_url || '',
      accessToken: googleDrive.access_token || '',
    },
    aiAgent: {
      provider: aiAgent.provider || 'gemini',
      apiKey: aiAgent.api_key || '',
      model: aiAgent.model || 'gemini-2.5-flash',
    },
    anjaniCreative: {
      provider: anjaniCreative.provider || 'gemini',
      geminiApiKey: anjaniCreative.gemini_api_key || '',
      openrouterApiKey: anjaniCreative.openrouter_api_key || '',
      openaiApiKey: anjaniCreative.openai_api_key || '',
      model: anjaniCreative.model || 'gemini-2.5-flash',
    },
    nanoBanana: {
      primaryProvider: nanoBanana.primary_provider || 'chatgpt_first',
      openaiImageApiKey: nanoBanana.openai_image_api_key || '',
      openaiImageModel: nanoBanana.openai_image_model || 'gpt-image-1',
      apiKey: nanoBanana.api_key || '',
      model: nanoBanana.model || 'nano-banana-pro',
      endpointUrl: nanoBanana.endpoint_url || '',
    },
    hasanCrmAi: {
      provider: hasanCrmAi.provider || 'gemini',
      geminiApiKey: hasanCrmAi.gemini_api_key || '',
      openrouterApiKey: hasanCrmAi.openrouter_api_key || '',
      openaiApiKey: hasanCrmAi.openai_api_key || '',
      model: hasanCrmAi.model || 'gemini-2.5-flash',
      csHotlineNumber: String(hasanCrmAi.cs_hotline_number || hasanCrmAi.whatsapp_number || '085645331368'),
      csHotlineMode: String(hasanCrmAi.cs_hotline_mode || 'auto').toLowerCase() === 'manual' ? 'manual' : 'auto',
      whatsappEnabled: Boolean(hasanCrmAi.whatsapp_enabled),
      whatsappProvider: hasanCrmAi.whatsapp_provider || 'fonnte',
      whatsappNumber: String(hasanCrmAi.whatsapp_number || hasanCrmAi.cs_hotline_number || '085645331368'),
      whatsappApiToken: hasanCrmAi.whatsapp_api_token || '',
      whatsappEndpoint: hasanCrmAi.whatsapp_endpoint || 'https://api.fonnte.com/send',
      emailEnabled: Boolean(hasanCrmAi.email_enabled),
      emailFrom: hasanCrmAi.email_from || 'hasan@akapro.id',
      emailApiKey: hasanCrmAi.email_api_key || '',
    },
    apiKey: uploadPost.api_key || '',
    profileUser: uploadPost.profile_user || '',
    defaultPlatforms: Array.isArray(uploadPost.default_platforms) ? uploadPost.default_platforms : [],
    telegram: {
      botToken: telegram.bot_token || '',
      adminChatId: String(telegram.admin_chat_id || ''),
      requireApproval: telegram.require_approval !== false,
    },
    websiteCms: {
      type: websiteCms.type || 'akapro_cms',
      endpointUrl: websiteCms.endpoint_url || 'https://www.akapro.id/api/articles',
      targetSectionUrl: websiteCms.target_section_url || 'https://www.akapro.id/#artikel',
      apiToken: websiteCms.api_token || '',
    },
  };
}

export function getApiConnectionStatus() {
  const cfg = getUploadConfig();

  const supabaseConnected = !isPlaceholderValue(cfg.supabase.url) && !isPlaceholderValue(cfg.supabase.serviceRoleKey);
  const gdriveConnected =
    Boolean(cfg.googleDrive.enabled) &&
    (!isPlaceholderValue(cfg.googleDrive.webhookUrl) || !isPlaceholderValue(cfg.googleDrive.accessToken));
  const nabilConnected = !isPlaceholderValue(cfg.aiAgent.apiKey);

  const anjaniProv = cfg.anjaniCreative.provider || 'gemini';
  const anjaniConnected =
    (anjaniProv === 'gemini' && (!isPlaceholderValue(cfg.anjaniCreative.geminiApiKey) || nabilConnected)) ||
    (anjaniProv === 'openrouter' && !isPlaceholderValue(cfg.anjaniCreative.openrouterApiKey)) ||
    (anjaniProv === 'openai' && !isPlaceholderValue(cfg.anjaniCreative.openaiApiKey));

  const nanoBananaConnected = !isPlaceholderValue(cfg.nanoBanana.apiKey);
  const hasanProv = cfg.hasanCrmAi.provider || 'gemini';
  const hasanAiConnected =
    (hasanProv === 'gemini' && (!isPlaceholderValue(cfg.hasanCrmAi.geminiApiKey) || nabilConnected)) ||
    (hasanProv === 'openrouter' && !isPlaceholderValue(cfg.hasanCrmAi.openrouterApiKey)) ||
    (hasanProv === 'openai' && !isPlaceholderValue(cfg.hasanCrmAi.openaiApiKey));
  const hasanWaConnected =
    Boolean(cfg.hasanCrmAi.whatsappEnabled) && !isPlaceholderValue(cfg.hasanCrmAi.whatsappApiToken);
  const uploadPostConnected = !isPlaceholderValue(cfg.apiKey) && !isPlaceholderValue(cfg.profileUser);
  const telegramTokenReady = !isPlaceholderValue(cfg.telegram.botToken);
  const telegramChatReady = !isPlaceholderValue(cfg.telegram.adminChatId);
  const telegramConnected = telegramTokenReady && telegramChatReady;
  const websiteEndpointReady = !isPlaceholderValue(cfg.websiteCms.endpointUrl);
  const websiteTokenReady = !isPlaceholderValue(cfg.websiteCms.apiToken);
  const websiteConnected = websiteEndpointReady && websiteTokenReady;

  const list = [
    supabaseConnected,
    gdriveConnected,
    nabilConnected,
    anjaniConnected,
    nanoBananaConnected,
    hasanAiConnected,
    hasanWaConnected,
    uploadPostConnected,
    telegramConnected,
    websiteConnected,
  ];
  const connectedCount = list.filter(Boolean).length;

  return {
    supabase: {
      connected: supabaseConnected,
      color: supabaseConnected ? 'green' : 'red',
      label: supabaseConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: supabaseConnected
        ? `Project ${cfg.supabase.projectRef} aktif (Analytics, CRM & Integrasi)`
        : 'URL / Service Role Key Supabase belum dipasang',
    },
    google_drive: {
      connected: gdriveConnected,
      color: gdriveConnected ? 'green' : 'red',
      label: gdriveConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: gdriveConnected
        ? `Penyimpanan Poster & Video 30s aktif (Folder: ${cfg.googleDrive.folderId || 'Root'})`
        : 'Google Drive Storage (Poster & Video) belum dihubungkan',
    },
    ai_agent: {
      connected: nabilConnected,
      color: nabilConnected ? 'green' : 'red',
      label: nabilConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: nabilConnected
        ? `Nabil aktif — Google Gemini (${cfg.aiAgent.model})`
        : 'Nabil (Riset AI — Gemini API Key) belum dipasang',
    },
    anjani_creative: {
      connected: anjaniConnected,
      color: anjaniConnected ? 'green' : 'red',
      label: anjaniConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: anjaniConnected
        ? `Anjani aktif — ${anjaniProv.toUpperCase()} (${cfg.anjaniCreative.model})`
        : `Anjani (Kreatif — ${anjaniProv.toUpperCase()} API Key) belum dipasang`,
    },
    nano_banana: {
      connected: nanoBananaConnected,
      color: nanoBananaConnected ? 'green' : 'red',
      label: nanoBananaConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: nanoBananaConnected
        ? `Nano Banana (${cfg.nanoBanana.model}) aktif untuk Poster & Video 30s`
        : 'Nano Banana API Key belum dipasang (menggunakan mode render lokal)',
    },
    hasan_crm: {
      connected: hasanAiConnected,
      color: hasanAiConnected ? 'green' : 'red',
      label: hasanAiConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: hasanAiConnected
        ? `Kaka aktif — ${hasanProv.toUpperCase()} (${cfg.hasanCrmAi.model})`
        : `Kaka (CRM & Evaluasi — ${hasanProv.toUpperCase()} API Key) belum dipasang`,
    },
    hasan_whatsapp: {
      connected: hasanWaConnected,
      color: hasanWaConnected ? 'green' : 'red',
      label: hasanWaConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: hasanWaConnected
        ? `WhatsApp Otomatis Kaka aktif (${cfg.hasanCrmAi.whatsappProvider} • ${cfg.hasanCrmAi.whatsappNumber})`
        : 'WhatsApp Gateway Kaka belum diaktifkan / token belum dipasang',
    },
    upload_post: {
      connected: uploadPostConnected,
      color: uploadPostConnected ? 'green' : 'red',
      label: uploadPostConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: uploadPostConnected
        ? `Sarah aktif — Profile Upload-Post: ${cfg.profileUser}`
        : 'Sarah (Upload-Post API Key / Profile) belum dipasang',
    },
    telegram: {
      connected: telegramConnected,
      color: telegramConnected ? 'green' : 'red',
      label: telegramConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: telegramConnected
        ? `Direktur Mukhsin Telegram ID: ${cfg.telegram.adminChatId}`
        : !telegramTokenReady
          ? 'Bot Token Telegram Direktur Mukhsin belum dipasang'
          : 'Admin Chat ID Telegram Direktur Mukhsin belum dipasang',
    },
    website_cms: {
      connected: websiteConnected,
      color: websiteConnected ? 'green' : 'red',
      label: websiteConnected ? 'TERKONEKSI' : 'BELUM TERPASANG',
      detail: websiteConnected
        ? `Sarah terhubung ke ${cfg.websiteCms.targetSectionUrl}`
        : 'API Token Website CMS (www.akapro.id/#artikel) belum dipasang',
    },
    summary: {
      total: list.length,
      connectedCount,
      allConnected: connectedCount === list.length,
    },
  };
}

export function saveUploadConfig(data, bodyContent) {
  const current = getUploadConfig();
  const nextBody = bodyContent !== undefined ? bodyContent : current.content;
  const written = writeMarkdownFile(CONFIG_PATHS.uploadConfig, data, nextBody);
  inMemoryUploadConfig = written;
  return getUploadConfig();
}

export function getTitleRequirement() {
  return readMarkdownFile(CONFIG_PATHS.titleRequirement, {
    global_rules: {
      language: 'Bahasa Indonesia',
      brand_voice: 'Profesional, ramah, persuasif, dan berorientasi solusi',
      require_cta: true,
      default_cta: 'Pelajari selengkapnya & konsultasi gratis melalui link di bio / website kami!',
    },
    platforms: {},
  });
}

export function saveTitleRequirement(data, bodyContent) {
  const current = getTitleRequirement();
  const nextBody = bodyContent !== undefined ? bodyContent : current.content;
  return writeMarkdownFile(CONFIG_PATHS.titleRequirement, data, nextBody);
}

export function isPlaceholderValue(val) {
  if (!val || typeof val !== 'string') return true;
  const trimmed = val.trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith('MASUKKAN_') ||
    trimmed.startsWith('NAMA_PROFILE_') ||
    trimmed.includes('websiteanda.com') ||
    trimmed.includes('example.com')
  );
}

