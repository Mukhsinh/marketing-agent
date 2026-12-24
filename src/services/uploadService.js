import { UploadPost } from 'upload-post';
import { getUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';

/**
 * Upload Execution Logic (`upload-post`) + Website CMS Publisher
 * API key & profileUser are ALWAYS parsed from upload_config.md, NEVER from process.env.
 */

export async function uploadMyPhotos(imagePaths, platformsList, aiGeneratedTitle, aiGeneratedCaption) {
  const configFromMd = getUploadConfig();

  // API key WAJIB di-parse dari upload_config.md, BUKAN dari process.env
  if (isPlaceholderValue(configFromMd.apiKey) || isPlaceholderValue(configFromMd.profileUser)) {
    return {
      simulated: true,
      mode: 'sandbox_preview',
      message:
        'API Key upload-post atau profile_user di upload_config.md masih placeholder. Postingan dicatat sebagai simulasi berhasil. Isi API Key asli di menu Pengaturan untuk publikasi live.',
      platforms: platformsList,
      title: aiGeneratedTitle,
      caption: aiGeneratedCaption,
      imagePaths,
      postId: `sim_up_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };
  }

  const uploader = new UploadPost(configFromMd.apiKey);

  // NOTE: In upload-post SDK, Instagram/Facebook/LinkedIn/TikTok/X read the full post caption from `title` & `<platform>Title`!
  const fullCaption = aiGeneratedCaption && aiGeneratedCaption.length > (aiGeneratedTitle || '').length
    ? aiGeneratedCaption
    : (aiGeneratedTitle || aiGeneratedCaption || '');

  try {
    const result = await uploader.uploadPhotos(
      imagePaths, // Array path file lokal hasil Nano Banana / ChatGPT
      {
        user: configFromMd.profileUser, // Di-parse dari upload_config.md
        title: fullCaption,
        instagramTitle: fullCaption,
        facebookTitle: fullCaption,
        linkedinTitle: fullCaption,
        tiktokTitle: fullCaption,
        platforms: platformsList,
      }
    );
    console.log('[UploadPost] Photo upload successful:', result);
    return {
      simulated: false,
      mode: 'live',
      mediaType: 'photo',
      result,
      postId: result?.id || result?.jobId || `up_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('[UploadPost] Photo upload failed:', error.message);
    throw error;
  }
}

export async function uploadShortVideo(videoPath, platformsList, aiGeneratedTitle, aiGeneratedCaption) {
  const configFromMd = getUploadConfig();

  if (isPlaceholderValue(configFromMd.apiKey) || isPlaceholderValue(configFromMd.profileUser)) {
    return {
      simulated: true,
      mode: 'sandbox_preview',
      mediaType: 'video_30s',
      message:
        'API Key upload-post masih placeholder (MERAH). Video Short 30 detik (YouTube Shorts / Reels / TikTok) dicatat sebagai simulasi berhasil. Pasang API Key asli di Pengaturan untuk upload live otomatis.',
      platforms: platformsList,
      title: aiGeneratedTitle,
      caption: aiGeneratedCaption,
      videoPath,
      postId: `sim_vid_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };
  }

  const uploader = new UploadPost(configFromMd.apiKey);
  try {
    const result = await uploader.uploadVideo(videoPath, {
      user: configFromMd.profileUser,
      title: aiGeneratedTitle,
      caption: aiGeneratedCaption,
      platforms: platformsList,
    });
    console.log('[UploadPost] 30s Short Video upload successful:', result);
    return {
      simulated: false,
      mode: 'live',
      mediaType: 'video_30s',
      result,
      postId: result?.id || result?.jobId || `up_vid_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('[UploadPost] Video upload failed:', error.message);
    throw error;
  }
}

export async function publishToWebsiteCms({ title, articleHtml, articleMarkdown, excerpt, imageUrl, ctaText }) {
  const configFromMd = getUploadConfig();
  const cms = configFromMd.websiteCms;
  const targetSection = cms.targetSectionUrl || 'https://www.akapro.id/#artikel';

  if (isPlaceholderValue(cms.endpointUrl) || isPlaceholderValue(cms.apiToken)) {
    return {
      simulated: true,
      mode: 'sandbox_preview',
      cmsType: cms.type,
      targetSectionUrl: targetSection,
      message:
        'API Token Website CMS (www.akapro.id/#artikel) di upload_config.md masih placeholder (MERAH). Artikel sudah tersedia di feed /api/public/akapro-articles dan tercatat sebagai simulasi terpublikasi. Pasang API Token di menu Pengaturan untuk push live.',
      postId: `akapro_art_${Date.now()}`,
      url: `${targetSection}?slug=${slugify(title)}`,
      timestamp: new Date().toISOString(),
    };
  }

  const headers = { 'Content-Type': 'application/json' };
  let payload = {};

  if (cms.type === 'akapro_cms') {
    headers.Authorization = `Bearer ${cms.apiToken}`;
    payload = {
      source: 'antigravity-marketing-agent',
      targetSection: '#artikel',
      targetUrl: targetSection,
      company: 'PT. Akademi Profesional Indonesia',
      author: 'Tim Kajian PT. Akademi Profesional Indonesia (AKAPRO)',
      title,
      slug: slugify(title),
      excerpt: excerpt || '',
      html: articleHtml,
      markdown: articleMarkdown,
      posterImageUrl: imageUrl || '',
      cta: {
        text: ctaText || 'Konsultasi Gratis bersama Mukhsin Hadi (WA: 085726112001)',
        picName: 'Mukhsin Hadi',
        whatsapp: '085726112001',
        website: 'https://www.akapro.id',
      },
      publishedAt: new Date().toISOString(),
    };
  } else if (cms.type === 'wordpress') {
    // Supports either "username:app_password" (Basic) or Bearer token
    if (cms.apiToken.includes(':')) {
      const encoded = Buffer.from(cms.apiToken).toString('base64');
      headers.Authorization = `Basic ${encoded}`;
    } else {
      headers.Authorization = `Bearer ${cms.apiToken}`;
    }
    payload = {
      title,
      content: articleHtml || articleMarkdown,
      excerpt: excerpt || ctaText || '',
      status: 'publish',
    };
  } else if (cms.type === 'webflow') {
    headers.Authorization = `Bearer ${cms.apiToken}`;
    payload = {
      fieldData: {
        name: title,
        slug: slugify(title),
        'post-body': articleHtml || articleMarkdown,
        'post-summary': excerpt || ctaText || '',
      },
    };
  } else {
    // nextjs_webhook or custom REST API
    headers.Authorization = `Bearer ${cms.apiToken}`;
    payload = {
      title,
      slug: slugify(title),
      markdown: articleMarkdown,
      html: articleHtml,
      excerpt: excerpt || '',
      cta: ctaText || '',
      featuredImage: imageUrl || '',
      publishedAt: new Date().toISOString(),
    };
  }

  const response = await fetch(cms.endpointUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let parsed = {};
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text };
  }

  if (!response.ok) {
    throw new Error(`Website CMS error (${response.status}): ${parsed.message || text.slice(0, 200)}`);
  }

  return {
    simulated: false,
    mode: 'live',
    cmsType: cms.type,
    postId: String(parsed.id || parsed.postId || `cms_${Date.now()}`),
    url: parsed.link || parsed.url || cms.endpointUrl,
    result: parsed,
    timestamp: new Date().toISOString(),
  };
}

export async function testWebsiteCmsConnection() {
  const configFromMd = getUploadConfig();
  const cms = configFromMd.websiteCms;

  if (isPlaceholderValue(cms.endpointUrl)) {
    return { ok: false, configured: false, message: 'Endpoint URL Website CMS belum diisi (masih placeholder).' };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(cms.endpointUrl, { method: 'HEAD', signal: controller.signal }).catch(() =>
      fetch(cms.endpointUrl, { method: 'GET', signal: controller.signal })
    );
    clearTimeout(timer);
    return {
      ok: res.status < 500,
      configured: true,
      status: res.status,
      message: `Endpoint merespons dengan HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      message: `Gagal terhubung ke endpoint: ${err.message}`,
    };
  }
}

function slugify(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

