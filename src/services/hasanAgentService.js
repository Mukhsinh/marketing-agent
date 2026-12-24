import { getDb, logActivity } from '../db/database.js';
import { getUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';
import { COMPANY_PROFILE } from '../config/companyProfile.js';

/**
 * AGENT HASAN — AI CRM, Strategic Evaluation Analyst & Auto Follow-Up (WhatsApp, Chat & Email)
 * Kecerdasan AI: Google Gemini / OpenRouter / ChatGPT (OpenAI)
 * Integrasi Otomatis:
 * 1. WhatsApp Gateway (Fonnte, Wablas, WhatsApp Cloud API, atau Custom Webhook)
 * 2. Email Follow-Up (Resend API atau Custom Webhook)
 * 3. Evaluasi Strategis → Memberikan masukan ke Nabil & Anjani agar riset & konten makin tajam!
 */

async function callHasanLlm(prompt, expectJson = false) {
  const cfg = getUploadConfig();
  const hasan = cfg.hasanCrmAi || {};
  const provider = (hasan.provider || 'gemini').toLowerCase();

  try {
    if (provider === 'openrouter' && !isPlaceholderValue(hasan.openrouterApiKey)) {
      const model = hasan.model || 'google/gemini-2.0-flash-001';
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hasan.openrouterApiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://www.akapro.id',
          'X-Title': 'PT. Akademi Profesional Indonesia - Agent Hasan',
        },
        body: JSON.stringify({
          model,
          max_tokens: 550,
          temperature: 0.6,
          ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content || '';
        return { ok: true, provider: `OpenRouter (${model})`, text };
      }
    }

    if (provider === 'openai' && !isPlaceholderValue(hasan.openaiApiKey)) {
      const model = hasan.model || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hasan.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          max_tokens: 550,
          temperature: 0.6,
          ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content || '';
        return { ok: true, provider: `ChatGPT OpenAI (${model})`, text };
      }
    }

    const geminiKey = !isPlaceholderValue(hasan.geminiApiKey) ? hasan.geminiApiKey : cfg.aiAgent?.apiKey;
    if (!isPlaceholderValue(geminiKey)) {
      const model = hasan.model && !hasan.model.includes('/') && !hasan.model.startsWith('gpt')
        ? hasan.model
        : 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.6,
              maxOutputTokens: 550,
              ...(expectJson ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return { ok: true, provider: `Google Gemini (${model})`, text };
      }
    }
  } catch (err) {
    console.warn('[Hasan] LLM fallback:', err.message);
  }

  return { ok: false, provider: 'Hasan Built-in CRM Engine (0 Token)', text: '' };
}

function normalizeIndoPhone(raw = '') {
  const digits = String(raw).replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return digits;
}

/**
 * CS HOTLINE "KAKA" — Instant Zero-Delay Female CS Auto-Reply Engine
 * Ramah, sopan, hangat, menggunakan Bahasa Indonesia baku & profesional.
 * - Jika menanyakan BIAYA / HARGA / PENAWARAN / PROPOSAL / RAB / PAKET -> Langsung arahkan ke PIC (Bapak Mukhsin Hadi, SE, M.Si — https://wa.me/6285726112001)
 * - Jika pertanyaan umum / produk / demo / sapaan -> Jawab informatif + copywriting persuasif-provokatif elegan mengajak diskusi & demo gratis!
 */
export function generateKakaCsReply({ senderName = '', message = '' }) {
  const sapaan = senderName && !/^\d+$/.test(senderName) ? `Bapak/Ibu ${senderName}` : 'Bapak/Ibu';
  const lower = String(message || '').toLowerCase();

  // 1. Deteksi pertanyaan BIAYA / HARGA / PENAWARAN -> Arahkan langsung ke PIC Mukhsin Hadi, SE, M.Si
  // (Pastikan frasa "unit cost" tidak salah terdeteksi sebagai pertanyaan harga!)
  const sanitizedForPrice = lower.replace(/unit\s*cost/g, '');
  const pricingKeywords = ['biaya', 'harga', 'tarif', 'penawaran', 'proposal', 'rab', 'paket', 'diskon', 'berapa', 'investasi', 'bayar', 'budget', 'anggaran', 'price'];
  if (pricingKeywords.some((kw) => sanitizedForPrice.includes(kw))) {
    return {
      intent: 'pricing_escalation_to_pic',
      routedToPic: true,
      reply: [
        `Halo ${sapaan}, salam hangat! 😊`,
        `Perkenalkan saya *Kaka*, Customer Service dari *PT. Akademi Profesional Indonesia (AKAPRO)*.`,
        ``,
        `Terima kasih atas ketertarikan ${sapaan} terhadap solusi digital ekosistem *PINTARKITA* & layanan pendampingan manajemen rumah sakit kami.`,
        ``,
        `Untuk informasi detail *biaya, skema investasi, serta surat penawaran resmi* yang disesuaikan secara presisi dengan kebutuhan dan skala rumah sakit/fasyankes ${sapaan}, perkenankan saya menghubungkan ${sapaan} secara langsung dengan PIC kami:`,
        ``,
        `👤 *PIC: Bapak Mukhsin Hadi, SE, M.Si* (Direktur PT. Akademi Profesional Indonesia)`,
        `📱 *WhatsApp Langsung PIC:* 085726112001`,
        `👉 *Klik untuk langsung chat PIC:* https://wa.me/6285726112001?text=Halo%20Bapak%20Mukhsin%20Hadi,%20saya%20diarahkan%20oleh%20CS%20Kaka%20untuk%20berdiskusi%20mengenai%20biaya%20dan%20penawaran%20solusi%20PINTARKITA.`,
        ``,
        `🌐 Profil & Katalog Lengkap: https://www.akapro.id`,
        ``,
        `Semoga diskusi dengan Bapak Mukhsin berjalan lancar ya, ${sapaan}. Jika ada informasi awal lain yang ingin ditanyakan, Kaka siap membantu kapan saja! 🙏`,
      ].join('\n'),
    };
  }

  // 2. Deteksi produk spesifik untuk jawaban super relevan + copywriting persuasif-provokatif
  let productHighlight = `Ekosistem *PINTARKITA* (*PINTAR UC* Unit Cost & Clinical Pathway, *PINTAR JP* Remunerasi Jasa Pelayanan, *PINTAR MR* Manajemen Risiko & Renstra, *PINTAR PUAS* Komplain & IKM, *PINTAR MMPI2*, *PINTAR KLINIK*, serta Bimtek/Pelatihan RS)`;
  let hookProvokatif = `Banyak rumah sakit tampak sibuk setiap hari, namun diam-diam kehilangan efisiensi biaya dan menghadapi risiko temuan audit karena sistem masih berjalan terpisah dan manual.`;

  if (lower.includes('unit cost') || lower.includes('uc') || lower.includes('idrg') || lower.includes('kris')) {
    productHighlight = `*PINTAR UC (HAKI No. 000831709)* — Sistem penyusunan Unit Cost berbasis ABC Modifikasi yang terintegrasi dengan Clinical Pathway dan siap menghadapi tarif JKN berbasis iDRG & KRIS`;
    hookProvokatif = `Tahukah ${sapaan}? Tanpa perhitungan Unit Cost yang akurat, rumah sakit bisa terlihat surplus di atas kertas padahal sedang mengalami defisit cashflow tersembunyi.`;
  } else if (lower.includes('jaspel') || lower.includes('remunerasi') || lower.includes('jp') || lower.includes('insentif')) {
    productHighlight = `*PINTAR JP (HAKI No. 001299375)* — Sistem pembagian Insentif Jasa Pelayanan berbasis KPI (P1, P2, P3) yang adil, transparan, cepat, dan siap audit BPKP/SPI`;
    hookProvokatif = `Pembagian jasa pelayanan yang masih manual dengan Excel sering kali memicu kecemburuan antar profesi dan menurunkan mutu layanan pasien—padahal bisa selesai transparan dalam hitungan menit.`;
  } else if (lower.includes('risiko') || lower.includes('renstra') || lower.includes('mr') || lower.includes('starkes')) {
    productHighlight = `*PINTAR MR (HAKI No. 001299405)* — Sistem Manajemen Risiko klinis & non-klinis berbasis Heatmap Diagram yang terintegrasi dengan Renstra & Strategic Map BLUD`;
    hookProvokatif = `Jangan biarkan Renstra dan Register Risiko rumah sakit hanya menjadi dokumen pajangan jelang akreditasi STARKES!`;
  } else if (lower.includes('komplain') || lower.includes('ikm') || lower.includes('survei') || lower.includes('puas')) {
    productHighlight = `*PINTAR PUAS* — Sistem Manajemen Komplain Digital (Ticket Tracking) & Survei Kepuasan Masyarakat (IKM/SKM) real-time sesuai PermenPAN-RB`;
    hookProvokatif = `Di era digital saat ini, satu keluhan pasien yang lambat ditangani dapat viral dalam hitungan jam dan memengaruhi reputasi rumah sakit.`;
  }

  return {
    intent: 'general_inquiry_persuasive_demo',
    routedToPic: false,
    reply: [
      `Halo ${sapaan}, salam hangat dan terima kasih telah menghubungi *PT. Akademi Profesional Indonesia (AKAPRO)*! 😊`,
      `Perkenalkan saya *Kaka*, Customer Service Hotline yang siap membantu ${sapaan}.`,
      ``,
      `📌 ${hookProvokatif}`,
      ``,
      `✅ Melalui ${productHighlight}, kami telah mendampingi berbagai RSUD BLUD maupun RS Swasta di Indonesia untuk mencapai tata kelola yang *akurat, transparan, efisien, dan siap audit*.`,
      ``,
      `💡 *Bolehkah Kaka mengajak ${sapaan} untuk menjadwalkan sesi Diskusi & Demo Gratis selama 15 menit* agar ${sapaan} dapat melihat langsung bagaimana sistem ini bekerja memecahkan tantangan di instansi ${sapaan}?`,
      ``,
      `Silakan balas pesan ini dengan *Nama Instansi & Jadwal yang diinginkan*, atau hubungi langsung:`,
      `🌐 Website Resmi: https://www.akapro.id`,
      `👤 PIC (Diskusi Strategis & Penawaran): *Bapak Mukhsin Hadi, SE, M.Si* — https://wa.me/6285726112001`,
      ``,
      `Kaka tunggu kabar baiknya ya, ${sapaan}! 🙏✨`,
    ].join('\n'),
  };
}

export async function dispatchHasanWhatsApp({ toNumber, message }) {
  const cfg = getUploadConfig();
  const hasan = cfg.hasanCrmAi || {};
  const target = normalizeIndoPhone(toNumber);

  if (!target) return { sent: false, skipped: true, reason: 'Kontak tidak memiliki nomor WhatsApp valid.' };
  if (!hasan.whatsappEnabled || isPlaceholderValue(hasan.whatsappApiToken)) {
    return {
      sent: false,
      simulated: true,
      reason: 'WhatsApp Gateway Hasan belum diaktifkan / Token belum dipasang di Pengaturan.',
      target,
    };
  }

  try {
    const prov = (hasan.whatsappProvider || 'fonnte').toLowerCase();
    let res;
    if (prov === 'fonnte') {
      res = await fetch(hasan.whatsappEndpoint || 'https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: hasan.whatsappApiToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ target, message, countryCode: '62' }),
      });
    } else if (prov === 'wa_cloud_api') {
      res = await fetch(hasan.whatsappEndpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hasan.whatsappApiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: target,
          type: 'text',
          text: { body: message },
        }),
      });
    } else {
      // Wablas or custom webhook
      res = await fetch(hasan.whatsappEndpoint, {
        method: 'POST',
        headers: {
          Authorization: hasan.whatsappApiToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phone: target, from: hasan.whatsappNumber, message }),
      });
    }

    const bodyText = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${bodyText.slice(0, 140)}`);
    logActivity(null, 'whatsapp', `Kaka Mengirim WhatsApp ke ${target}`, message.slice(0, 120));
    return { sent: true, provider: prov, target, response: bodyText.slice(0, 200) };
  } catch (err) {
    return { sent: false, error: err.message, target };
  }
}

export async function dispatchHasanEmail({ toEmail, subject, body }) {
  const cfg = getUploadConfig();
  const hasan = cfg.hasanCrmAi || {};
  const emailMatch = String(toEmail || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (!emailMatch) return { sent: false, skipped: true, reason: 'Kontak tidak memiliki alamat email.' };

  const recipient = emailMatch[0];
  if (!hasan.emailEnabled || isPlaceholderValue(hasan.emailApiKey)) {
    return {
      sent: false,
      simulated: true,
      reason: 'Email Follow-Up Hasan belum diaktifkan / API Key belum dipasang di Pengaturan.',
      recipient,
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${hasan.emailApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: hasan.emailFrom || 'hasan@akapro.id',
        to: [recipient],
        subject: subject || 'Tindak Lanjut Konsultasi — PT. Akademi Profesional Indonesia (AKAPRO)',
        text: body,
      }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 140)}`);
    logActivity(null, 'email', `Hasan Mengirim Email ke ${recipient}`, subject || 'Auto Follow-Up');
    return { sent: true, recipient, response: text.slice(0, 200) };
  } catch (err) {
    return { sent: false, error: err.message, recipient };
  }
}

/**
 * Hasan Strategic Evaluation:
 * Analyzes real CRM leads, campaign results, and engagement metrics to produce
 * actionable strategic feedback for Nabil (Research) & Anjani (Creative)!
 */
export async function runHasanStrategicEvaluation() {
  const db = getDb();
  const leads = db.prepare('SELECT platform, interest, status FROM leads ORDER BY id DESC LIMIT 30').all();
  const campaigns = db.prepare('SELECT ai_title, content_format, status, revision_count FROM campaigns ORDER BY id DESC LIMIT 15').all();
  const analytics = db
    .prepare(`
      SELECT platform, SUM(posts_count) as posts, SUM(impressions) as impressions,
             SUM(cta_clicks) as cta_clicks, SUM(leads_generated) as leads, SUM(conversions) as conversions
      FROM platform_analytics GROUP BY platform ORDER BY cta_clicks DESC
    `)
    .all();

  const summaryContext = {
    totalLeads: leads.length,
    leadTopics: leads.slice(0, 8).map((l) => `[${l.platform}/${l.status}] ${l.interest}`),
    totalCampaigns: campaigns.length,
    topPlatforms: analytics.slice(0, 5),
  };

  const prompt = `Anda adalah Kaka, AI CRM & Analis Evaluasi Strategis di ${COMPANY_PROFILE.name} (AKAPRO, www.akapro.id).
Data Riil Saat Ini:
- Total Prospek: ${summaryContext.totalLeads}
- Pertanyaan Prospek Terbaru: ${summaryContext.leadTopics.join(' | ') || 'Belum ada prospek masuk'}
- Total Kampanye: ${summaryContext.totalCampaigns}
- Performa Platform: ${JSON.stringify(summaryContext.topPlatforms)}

Tugas: Berikan laporan evaluasi singkat dan masukan strategis konkret untuk Nabil (AI Riset) dan Anjani (AI Kreatif) agar riset, ide konten, poster & video 30 detik berikutnya lebih tajam & berkonversi tinggi!
Jawab JSON valid (Bahasa Indonesia):
{"executiveSummary":"ringkasan evaluasi 2 kalimat","feedbackForNabil":"masukan spesifik topik & regulasi RS yang wajib diriset Nabil berikutnya","feedbackForAnjani":"masukan format poster/video 30s & angle copywriting untuk Anjani","recommendedNextPillar":"unit_cost|remunerasi|manajemen_risiko|renstra|komplain|survei_kepuasan","recommendedNextTopic":"usulan topik spesifik paling potensial mendatangkan prospek RS"}`;

  const llm = await callHasanLlm(prompt, true);
  if (llm.ok && llm.text) {
    try {
      const parsed = JSON.parse(llm.text);
      logActivity(db, 'evaluation', 'Evaluasi Strategis Kaka → Nabil & Anjani', parsed.executiveSummary || '');
      return { ok: true, engine: `Kaka via ${llm.provider}`, metrics: summaryContext, ...parsed };
    } catch {
      // fall through to structured evaluation
    }
  }

  // Deterministic real-data evaluation fallback (0 tokens)
  const leadTextAll = leads.map((l) => l.interest.toLowerCase()).join(' ');
  let nextPillar = 'unit_cost';
  if (leadTextAll.includes('jaspel') || leadTextAll.includes('remunerasi')) nextPillar = 'remunerasi';
  else if (leadTextAll.includes('risiko') || leadTextAll.includes('starkes')) nextPillar = 'manajemen_risiko';
  else if (leadTextAll.includes('renstra')) nextPillar = 'renstra';
  else if (leadTextAll.includes('komplain')) nextPillar = 'komplain';
  else if (leadTextAll.includes('ikm') || leadTextAll.includes('survei')) nextPillar = 'survei_kepuasan';

  const product = COMPANY_PROFILE.products[nextPillar];
  const fallback = {
    ok: true,
    engine: 'Kaka Built-in Strategic Evaluator (0 Token • Data Riil)',
    metrics: summaryContext,
    executiveSummary:
      leads.length > 0
        ? `Dari ${leads.length} prospek tercatat dan ${campaigns.length} kampanye, minat audiens rumah sakit paling kuat mengarah ke solusi ${product.code} (${product.fullName}). Fokuskan konten berikutnya pada studi kasus dampak finansial & kesiapan audit.`
        : `Saat ini tercatat ${campaigns.length} kampanye dan belum ada prospek masuk di CRM. Disarankan meningkatkan frekuensi Video Short 30 detik (Reels/Shorts/TikTok) dengan hook masalah cashflow RS & CTA konsultasi gratis WhatsApp Mukhsin Hadi (085726112001).`,
    feedbackForNabil: `Prioritaskan riset berita terbaru Kemenkes RI, BPJS Kesehatan & Kemendagri BLUD terkait ${product.code} (terutama kendala implementasi iDRG, KRIS, akreditasi STARKES, dan kesiapan audit BPKP) untuk konten minggu ini.`,
    feedbackForAnjani: `Gunakan hook angka/fakta krisis pada 3 detik pertama Video Short 30 detik & judul Poster Infografis, serta perkuat CTA langsung ke WhatsApp 085726112001 (Mukhsin Hadi) dan link artikel www.akapro.id/#artikel.`,
    recommendedNextPillar: nextPillar,
    recommendedNextTopic: `Evaluasi Manajemen RS 2026: Cara ${product.code} Menyelamatkan Efisiensi, Transparansi & Akreditasi Rumah Sakit Anda`,
  };

  logActivity(db, 'evaluation', 'Evaluasi Strategis Kaka → Nabil & Anjani', fallback.executiveSummary);
  return fallback;
}

