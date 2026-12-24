import { apiRequest, escapeHtml } from '../api.js';
import { showToast, refreshSidebarIndicators } from '../app.js';

const ALL_PLATFORM_IDS = ['x', 'linkedin', 'facebook', 'instagram', 'tiktok', 'youtube', 'pinterest', 'reddit', 'threads', 'bluesky', 'website'];
let activeSettingsTab = 'upload_config';
let cachedSettings = null;

export async function renderSettings(container) {
  cachedSettings = await apiRequest('/api/settings/all');

  container.innerHTML = `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center gap-2 bg-slate-900/90 p-1.5 rounded-xl border border-slate-800 w-fit">
        <button data-stab="upload_config" class="stab-btn px-4 py-2 rounded-lg text-xs font-semibold transition">API & Telegram (upload_config.md)</button>
        <button data-stab="style_reference" class="stab-btn px-4 py-2 rounded-lg text-xs font-semibold transition">Gaya Visual (style_reference.md)</button>
        <button data-stab="title_requirement" class="stab-btn px-4 py-2 rounded-lg text-xs font-semibold transition">Aturan Konten & CTA (title_requirement.md)</button>
        <button data-stab="mcp" class="stab-btn px-4 py-2 rounded-lg text-xs font-semibold transition">Integrasi MCP (mcp_config.json)</button>
      </div>

      <div id="settings-panel"></div>
    </div>
  `;

  function syncTabs() {
    container.querySelectorAll('.stab-btn').forEach((btn) => {
      const active = btn.dataset.stab === activeSettingsTab;
      btn.className = `stab-btn px-4 py-2 rounded-lg text-xs font-semibold transition ${
        active ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
      }`;
    });
  }

  container.querySelectorAll('.stab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSettingsTab = btn.dataset.stab;
      syncTabs();
      renderSettingsPanel();
    });
  });

  syncTabs();
  renderSettingsPanel();
}

function renderSettingsPanel() {
  const panel = document.getElementById('settings-panel');
  if (!panel || !cachedSettings) return;

  if (activeSettingsTab === 'upload_config') renderUploadConfigPanel(panel);
  else if (activeSettingsTab === 'style_reference') renderStyleReferencePanel(panel);
  else if (activeSettingsTab === 'title_requirement') renderTitleRequirementPanel(panel);
  else renderMcpPanel(panel);

  if (window.lucide) window.lucide.createIcons();
}

function renderUploadConfigPanel(panel) {
  const d = cachedSettings.uploadConfig.data || {};
  const sb = d.supabase || {};
  const gd = d.google_drive || {};
  const ai = d.ai_agent || {};
  const anjani = d.anjani_creative || {};
  const nb = d.nano_banana || {};
  const hasan = d.hasan_crm_ai || {};
  const up = d.upload_post || {};
  const tg = d.telegram || {};
  const cms = d.website_cms || {};
  const cs = cachedSettings.connectionStatus || {};
  const defPlats = Array.isArray(up.default_platforms) ? up.default_platforms : [];

  const sbOk = Boolean(cs.supabase?.connected);
  const gdOk = Boolean(cs.google_drive?.connected);
  const aiOk = Boolean(cs.ai_agent?.connected);
  const anjaniOk = Boolean(cs.anjani_creative?.connected);
  const nbOk = Boolean(cs.nano_banana?.connected);
  const hasanAiOk = Boolean(cs.hasan_crm?.connected);
  const hasanWaOk = Boolean(cs.hasan_whatsapp?.connected);
  const upOk = Boolean(cs.upload_post?.connected);
  const tgOk = Boolean(cs.telegram?.connected);
  const webOk = Boolean(cs.website_cms?.connected);

  const badgeHtml = (ok) =>
    ok
      ? `<span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-emerald-400"></span> TERKONEKSI</span>`
      : `<span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-500/25 text-rose-200 border border-rose-500 flex items-center gap-1.5 animate-pulse"><span class="w-2 h-2 rounded-full bg-rose-500"></span> BELUM TERPASANG (MERAH)</span>`;

  const cardBorder = (ok) => (ok ? 'border-emerald-500/50 bg-emerald-950/15' : 'border-rose-500/70 bg-rose-950/20');
  const inputBorder = (ok) => (ok ? 'border-emerald-500/60 focus:border-emerald-400' : 'border-rose-500/80 focus:border-rose-400');

  const feedUrl = `${window.location.origin}/api/public/akapro-articles`;

  panel.innerHTML = `
    <form id="upload-config-form" class="space-y-6">
      <div class="p-4 rounded-2xl border ${
        cs.summary?.allConnected ? 'bg-emerald-950/35 border-emerald-500/50 text-emerald-200' : 'bg-rose-950/40 border-rose-500/60 text-rose-200'
      } text-xs flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>Indikator Status API Key:</strong>
          ${
            cs.summary?.allConnected
              ? 'Semua 4 API Key telah terpasang dan berstatus HIJAU (Terkoneksi).'
              : `Terdapat ${(cs.summary?.total || 4) - (cs.summary?.connectedCount || 0)} API Key yang masih berwarna MERAH (belum terpasang). Klik link resmi di tiap kartu untuk mengambil API Key Anda.`
          }
        </div>
        <span class="font-mono font-bold">${cs.summary?.connectedCount || 0} / ${cs.summary?.total || 4} Terkoneksi</span>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- 0A. Supabase Cloud (Analytics, API Keys, CRM — Tanpa Media Biner) -->
        <div class="glass-card p-5 space-y-4 border-2 ${cardBorder(sbOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-white">Supabase Cloud (Analytics, CRM &amp; Integrasi)</h3>
            <div class="flex items-center gap-2">
              ${badgeHtml(sbOk)}
              <button type="button" id="test-sb-btn" class="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">Uji Koneksi</button>
            </div>
          </div>
          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Menyimpan analitik riil, prospek CRM, jadwal, dan metadata integrasi (file gambar &amp; video disimpan di Google Drive, bukan Supabase).</div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://supabase.com/dashboard/project/${escapeHtml(sb.project_ref || 'wbwabxsnkgepqdknfxho')}/settings/api" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:text-indigo-300 font-semibold underline">🔗 Buka API Settings Supabase ↗</a>
              <a href="https://supabase.com/dashboard/project/${escapeHtml(sb.project_ref || 'wbwabxsnkgepqdknfxho')}/editor" target="_blank" rel="noopener noreferrer" class="text-emerald-400 hover:text-emerald-300 underline">🔗 Buka Table Editor ↗</a>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Project Ref</label>
              <input id="cfg-sb-ref" type="text" value="${escapeHtml(sb.project_ref || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(sbOk)} text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Supabase URL</label>
              <input id="cfg-sb-url" type="url" value="${escapeHtml(sb.url || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(sbOk)} text-xs text-white font-mono" />
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Service Role Key (Secret)</label>
            <input id="cfg-sb-srk" type="password" value="${escapeHtml(sb.service_role_key || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(sbOk)} text-xs text-white font-mono" />
          </div>
        </div>

        <!-- 0B. Google Drive Storage (Penyimpanan Hasil Generate Poster & Video 30 Detik) -->
        <div class="glass-card p-5 space-y-4 border-2 ${cardBorder(gdOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-white">Google Drive Storage (Poster PNG &amp; Video 30s)</h3>
            ${badgeHtml(gdOk)}
          </div>
          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Seluruh hasil generate Poster Infografis &amp; Video Short 30 detik diunggah otomatis ke folder Google Drive Anda sehingga Supabase tetap ringan &amp; cepat.</div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:text-indigo-300 font-semibold underline">🔗 Buka Google Drive (Salin Folder ID) ↗</a>
              <a href="https://script.google.com/home" target="_blank" rel="noopener noreferrer" class="text-sky-400 hover:text-sky-300 underline">🔗 Google Apps Script Webhook ↗</a>
            </div>
          </div>
          <label class="flex items-center gap-2 text-xs text-slate-200">
            <input id="cfg-gd-enabled" type="checkbox" class="accent-indigo-500 w-4 h-4" ${gd.enabled ? 'checked' : ''} />
            Aktifkan Auto-Upload hasil Poster &amp; Video ke Google Drive
          </label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Google Drive Folder ID</label>
              <input id="cfg-gd-folder" type="text" value="${escapeHtml(gd.folder_id || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(gdOk)} text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">OAuth Access Token (Opsional)</label>
              <input id="cfg-gd-token" type="password" value="${escapeHtml(gd.access_token || '')}" placeholder="Jika pakai Drive API v3" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Apps Script Webhook URL (Cara Termudah No-Code)</label>
            <input id="cfg-gd-webhook" type="url" value="${escapeHtml(gd.webhook_url || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(gdOk)} text-xs text-white font-mono" />
          </div>
        </div>

        <!-- 1. Agent Nabil (Riset & Regulasi — Google Gemini) -->
        <div class="glass-card p-5 space-y-4 border-2 ${cardBorder(aiOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-white">1. Nabil — AI Riset &amp; Regulasi (Google Gemini)</h3>
            ${badgeHtml(aiOk)}
          </div>
          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Tugas Nabil: Riset permasalahan, update regulasi Kemenkes/BPJS/BLUD &amp; isu viral perumahsakitan Indonesia.</div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:text-indigo-300 font-semibold underline">🔗 Ambil Gemini API Key (Google AI Studio) ↗</a>
              <a href="https://ai.google.dev/gemini-api/docs" target="_blank" rel="noopener noreferrer" class="text-slate-400 hover:text-slate-200 underline">Dokumentasi ↗</a>
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Gemini API Key (Nabil)</label>
            <input id="cfg-ai-key" type="password" value="${escapeHtml(ai.api_key || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(aiOk)} text-xs text-white font-mono" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Model Gemini Nabil</label>
            <select id="cfg-ai-model" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
              ${['gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-2.5-pro']
                .map((m) => `<option value="${m}" ${(ai.model || 'gemini-3-flash-preview') === m ? 'selected' : ''}>${m}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <!-- 2. Agent Anjani (Kreatif & Artikel — Gemini / OpenRouter / ChatGPT) -->
        <div class="glass-card p-5 space-y-4 border-2 ${cardBorder(anjaniOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-white">2. Anjani — AI Kreatif &amp; Artikel (Multi-LLM)</h3>
            ${badgeHtml(anjaniOk)}
          </div>
          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Tugas Anjani: Meramu ide konten kreatif &amp; artikel majalah dari riset Nabil menggunakan <strong>Gemini, OpenRouter, atau ChatGPT</strong>.</div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:underline font-semibold">🔗 Gemini ↗</a>
              <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" class="text-sky-400 hover:underline font-semibold">🔗 OpenRouter Keys ↗</a>
              <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" class="text-emerald-400 hover:underline font-semibold">🔗 ChatGPT / OpenAI Keys ↗</a>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Provider Kecerdasan Anjani</label>
              <select id="cfg-anjani-prov" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
                <option value="gemini" ${(anjani.provider || 'gemini') === 'gemini' ? 'selected' : ''}>Google Gemini (Hemat / Free Tier)</option>
                <option value="openrouter" ${anjani.provider === 'openrouter' ? 'selected' : ''}>OpenRouter (Multi-Model)</option>
                <option value="openai" ${anjani.provider === 'openai' ? 'selected' : ''}>ChatGPT (OpenAI)</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Model Anjani</label>
              <input id="cfg-anjani-model" type="text" value="${escapeHtml(anjani.model || 'gemini-2.5-flash')}" placeholder="gemini-2.5-flash / gpt-4o-mini" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label class="block text-[11px] text-slate-400 mb-1">Gemini Key (Opsional)</label>
              <input id="cfg-anjani-gemini" type="password" value="${escapeHtml(anjani.gemini_api_key || '')}" class="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-400 mb-1">OpenRouter API Key</label>
              <input id="cfg-anjani-or" type="password" value="${escapeHtml(anjani.openrouter_api_key || '')}" class="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-400 mb-1">ChatGPT / OpenAI Key</label>
              <input id="cfg-anjani-oai" type="password" value="${escapeHtml(anjani.openai_api_key || '')}" class="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
            </div>
          </div>
        </div>

        <!-- 3. Media Generator: ChatGPT Ultra HD -> Auto-Fallback Nano Banana API -->
        <div class="glass-card p-5 space-y-4 border-2 ${cardBorder(nbOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-white">3. Poster Infografis &amp; Video 30s (ChatGPT → Nano Banana)</h3>
            ${badgeHtml(nbOk)}
          </div>
          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Digunakan Anjani untuk menghasilkan Poster Infografis Ultra HD &amp; Video Short 30 detik. Urutan prioritas: <strong>ChatGPT (gpt-image-1) terlebih dahulu</strong> — jika kuota/free plan habis, otomatis berpindah ke <strong>Nano Banana Pro</strong>.</div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" class="text-emerald-400 hover:underline font-semibold">🔗 ChatGPT / OpenAI API Key ↗</a>
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:underline font-semibold">🔗 Nano Banana / Gemini API Key ↗</a>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Urutan Prioritas Generate</label>
              <select id="cfg-nb-primary" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
                <option value="chatgpt_first" ${(nb.primary_provider || 'chatgpt_first') === 'chatgpt_first' ? 'selected' : ''}>1. ChatGPT Ultra HD → 2. Auto-Fallback Nano Banana</option>
                <option value="nano_banana_first" ${nb.primary_provider === 'nano_banana_first' ? 'selected' : ''}>1. Nano Banana Pro Langsung</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Model Gambar ChatGPT</label>
              <select id="cfg-nb-oai-model" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
                <option value="gpt-image-1" ${(nb.openai_image_model || 'gpt-image-1') === 'gpt-image-1' ? 'selected' : ''}>gpt-image-1 (Ultra HD)</option>
                <option value="gpt-image-1-mini" ${nb.openai_image_model === 'gpt-image-1-mini' ? 'selected' : ''}>gpt-image-1-mini (Hemat)</option>
              </select>
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">ChatGPT Image API Key (Prioritas Utama)</label>
            <input id="cfg-nb-oai-key" type="password" value="${escapeHtml(nb.openai_image_api_key || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Nano Banana API Key (Auto-Fallback)</label>
              <input id="cfg-nb-key" type="password" value="${escapeHtml(nb.api_key || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(nbOk)} text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Model Nano Banana</label>
              <select id="cfg-nb-model" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
                <option value="nano-banana-pro" ${(nb.model || 'nano-banana-pro') === 'nano-banana-pro' ? 'selected' : ''}>nano-banana-pro</option>
                <option value="nano-banana" ${nb.model === 'nano-banana' ? 'selected' : ''}>nano-banana</option>
              </select>
            </div>
          </div>
        </div>

        <!-- 4. Agent Kaka (CRM, Evaluasi & Auto Follow-Up WhatsApp / Email) -->
        <div class="glass-card p-5 space-y-4 lg:col-span-2 border-2 ${cardBorder(hasanAiOk && hasanWaOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-white">4. Kaka — AI CRM, Evaluasi Strategis &amp; WhatsApp / Email Otomatis</h3>
              <p class="text-[11px] text-slate-400">Mencatat prospek, follow-up otomatis via Nomor WhatsApp &amp; Email, serta mengirim masukan evaluasi ke Nabil &amp; Anjani</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${hasanAiOk ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-rose-500/20 text-rose-200 border-rose-500'}">AI: ${hasanAiOk ? 'HIJAU' : 'MERAH'}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${hasanWaOk ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-rose-500/20 text-rose-200 border-rose-500'}">WA: ${hasanWaOk ? 'HIJAU' : 'MERAH'}</span>
              <button type="button" id="test-hasan-wa-btn" class="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">Uji Kirim WA</button>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Pilih kecerdasan AI Kaka (Gemini / OpenRouter / ChatGPT) dan hubungkan nomor WhatsApp otomatis via Gateway (Fonnte / Wablas / WA Cloud API).</div>
            <div class="text-[10.5px] text-emerald-300 pt-0.5">
              <strong>Webhook Masuk Fonnte (Auto-Reply CS Hotline Kaka Tanpa Delay):</strong>
              <code class="ml-1 text-sky-300">${escapeHtml(window.location.origin)}/api/crm/webhook/fonnte</code>
            </div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:underline font-semibold">🔗 Gemini Key ↗</a>
              <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" class="text-sky-400 hover:underline font-semibold">🔗 OpenRouter Key ↗</a>
              <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" class="text-emerald-400 hover:underline font-semibold">🔗 ChatGPT Key ↗</a>
              <a href="https://fonnte.com" target="_blank" rel="noopener noreferrer" class="text-emerald-300 hover:underline font-semibold">🔗 Fonnte WhatsApp Gateway ↗</a>
              <a href="https://developers.facebook.com/docs/whatsapp" target="_blank" rel="noopener noreferrer" class="text-slate-400 hover:underline">🔗 Meta WA Cloud API ↗</a>
              <a href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer" class="text-amber-300 hover:underline">🔗 Resend Email API ↗</a>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Provider AI Kaka</label>
              <select id="cfg-hasan-prov" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
                <option value="gemini" ${(hasan.provider || 'gemini') === 'gemini' ? 'selected' : ''}>Google Gemini</option>
                <option value="openrouter" ${hasan.provider === 'openrouter' ? 'selected' : ''}>OpenRouter</option>
                <option value="openai" ${hasan.provider === 'openai' ? 'selected' : ''}>ChatGPT (OpenAI)</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Model AI Kaka</label>
              <input id="cfg-hasan-model" value="${escapeHtml(hasan.model || 'gemini-2.5-flash')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Gemini / OpenRouter / OpenAI Key</label>
              <input id="cfg-hasan-key" type="password" value="${escapeHtml(hasan.provider === 'openrouter' ? (hasan.openrouter_api_key || '') : hasan.provider === 'openai' ? (hasan.openai_api_key || '') : (hasan.gemini_api_key || ''))}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(hasanAiOk)} text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Nomor CS Hotline (Ubah jika berganti)</label>
              <input id="cfg-hasan-wa-num" value="${escapeHtml(hasan.cs_hotline_number || hasan.whatsapp_number || '085645331368')}" placeholder="085645331368" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(hasanWaOk)} text-xs text-white font-mono" />
              <p class="text-[10px] text-slate-400 mt-1">Otomatis dipakai pada Poster, Caption Medsos &amp; Webhook WA.</p>
            </div>
          </div>

          <!-- Pengaturan Mode CS Hotline: Otomatis vs Manual -->
          <div class="p-3.5 rounded-xl bg-slate-950/90 border border-indigo-500/35 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-xs font-bold text-white">Mode Operasional CS Hotline (Auto-Reply vs Manual)</div>
                <p class="text-[11px] text-slate-400">Narahubung PIC <strong>Mukhsin Hadi (085726112001)</strong> selalu berjalan <strong>manual oleh manusia</strong> (tanpa auto-reply).</p>
              </div>
              <select id="cfg-hasan-cs-mode" class="px-3 py-2 rounded-xl bg-slate-900 border border-indigo-500/50 text-xs font-semibold text-white">
                <option value="auto" ${(hasan.cs_hotline_mode || 'auto') === 'auto' ? 'selected' : ''}>🤖 Otomatis (Auto-Reply AI Kaka)</option>
                <option value="manual" ${hasan.cs_hotline_mode === 'manual' ? 'selected' : ''}>🖐️ Manual (Ditangani Manusia / Non-Otomatis)</option>
              </select>
            </div>
            <p class="text-[10px] text-slate-400">Pada mode <strong>Manual</strong>, chat masuk tidak dibalas otomatis oleh AI tetapi langsung dicatat di <code>/crm</code> dan diinfokan ke <strong>Telegram Direktur</strong>.</p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Provider WhatsApp Gateway</label>
              <select id="cfg-hasan-wa-prov" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
                <option value="fonnte" ${(hasan.whatsapp_provider || 'fonnte') === 'fonnte' ? 'selected' : ''}>Fonnte (Scan QR Mudah)</option>
                <option value="wablas" ${hasan.whatsapp_provider === 'wablas' ? 'selected' : ''}>Wablas</option>
                <option value="wa_cloud_api" ${hasan.whatsapp_provider === 'wa_cloud_api' ? 'selected' : ''}>Meta WhatsApp Cloud API</option>
                <option value="custom_webhook" ${hasan.whatsapp_provider === 'custom_webhook' ? 'selected' : ''}>Custom WA Webhook</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Token API WhatsApp</label>
              <input id="cfg-hasan-wa-token" type="password" value="${escapeHtml(hasan.whatsapp_api_token || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(hasanWaOk)} text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Endpoint WhatsApp Gateway</label>
              <input id="cfg-hasan-wa-url" type="url" value="${escapeHtml(hasan.whatsapp_endpoint || 'https://api.fonnte.com/send')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Email API Key (Resend / Opsional)</label>
              <input id="cfg-hasan-email-key" type="password" value="${escapeHtml(hasan.email_api_key || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-200">
            <label class="flex items-center gap-2 cursor-pointer">
              <input id="cfg-hasan-wa-en" type="checkbox" class="accent-emerald-500 w-4 h-4" ${hasan.whatsapp_enabled ? 'checked' : ''} />
              Aktifkan Auto Follow-Up WhatsApp Otomatis
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input id="cfg-hasan-email-en" type="checkbox" class="accent-indigo-500 w-4 h-4" ${hasan.email_enabled ? 'checked' : ''} />
              Aktifkan Auto Follow-Up Email (${escapeHtml(hasan.email_from || 'hasan@akapro.id')})
            </label>
          </div>
        </div>

        <!-- 2. upload-post Card -->
        <div class="glass-card p-5 space-y-4 border-2 ${cardBorder(upOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-white">2. Upload-Post (Auto-Upload Medsos, Shorts &amp; Reels)</h3>
            ${badgeHtml(upOk)}
          </div>
          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Menghubungkan akun X, LinkedIn, Instagram Reels, Facebook Reels, TikTok, YouTube Shorts, Threads, Pinterest &amp; Bluesky dalam 1 API.</div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://app.upload-post.com" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:text-indigo-300 font-semibold underline">🔗 Buka Dashboard Upload-Post (Ambil API Key) ↗</a>
              <a href="https://docs.upload-post.com" target="_blank" rel="noopener noreferrer" class="text-slate-400 hover:text-slate-200 underline">Dokumentasi Upload-Post ↗</a>
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">API Key upload-post</label>
            <input id="cfg-up-key" type="password" value="${escapeHtml(up.api_key || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(upOk)} text-xs text-white font-mono" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Managed User Profile</label>
            <input id="cfg-up-user" type="text" value="${escapeHtml(up.profile_user || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(upOk)} text-xs text-white" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1.5">Platform Default</label>
            <div class="flex flex-wrap gap-2">
              ${ALL_PLATFORM_IDS.map(
                (p) => `
                <label class="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" class="cfg-def-plat accent-indigo-500" value="${p}" ${defPlats.includes(p) ? 'checked' : ''} />
                  <span class="uppercase">${p}</span>
                </label>
              `
              ).join('')}
            </div>
          </div>
        </div>

        <!-- 3. Telegram Bot Card -->
        <div class="glass-card p-5 space-y-4 border-2 ${cardBorder(tgOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-white">3. Telegram Bot (Otorisasi Approval Sebelum Tayang)</h3>
            <div class="flex items-center gap-2">
              ${badgeHtml(tgOk)}
              <button type="button" id="reg-tg-wh-btn" class="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold" title="Aktifkan Webhook Telegram 24/7 untuk mode Netlify Serverless">
                🔗 Webhook 24/7
              </button>
              <button type="button" id="test-tg-btn" class="px-2.5 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 text-[11px] font-semibold">
                Uji Kirim
              </button>
            </div>
          </div>
          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Buat bot baru di <strong>@BotFather</strong> (ketik <code>/newbot</code>) untuk mendapatkan Bot Token, lalu buka <strong>@userinfobot</strong> untuk melihat Admin Chat ID Anda.</div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:text-indigo-300 font-semibold underline">🔗 Buka @BotFather (Buat Bot Token) ↗</a>
              <a href="https://t.me/userinfobot" target="_blank" rel="noopener noreferrer" class="text-sky-400 hover:text-sky-300 font-semibold underline">🔗 Buka @userinfobot (Cek Chat ID) ↗</a>
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Bot Token (dari @BotFather)</label>
            <input id="cfg-tg-token" type="password" value="${escapeHtml(tg.bot_token || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(tgOk)} text-xs text-white font-mono" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Admin Chat ID (dari @userinfobot)</label>
            <input id="cfg-tg-chat" type="text" value="${escapeHtml(String(tg.admin_chat_id || ''))}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(tgOk)} text-xs text-white font-mono" />
          </div>
          <label class="flex items-center gap-2 text-xs text-slate-300 pt-1">
            <input id="cfg-tg-req" type="checkbox" class="accent-indigo-500 w-4 h-4" ${tg.require_approval !== false ? 'checked' : ''} />
            Wajibkan otorisasi tombol Approve di Telegram sebelum konten dipublikasikan
          </label>
        </div>

        <!-- 4. Website CMS Card (akapro.id/#artikel) -->
        <div class="glass-card p-5 space-y-4 border-2 ${cardBorder(webOk)}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-white">4. Website Resmi PT. AKAPRO (akapro.id/#artikel)</h3>
              <p class="text-[11px] text-slate-400">Publikasi otomatis artikel majalah ke halaman Berita / Artikel AKAPRO</p>
            </div>
            <div class="flex items-center gap-2">
              ${badgeHtml(webOk)}
              <button type="button" id="test-cms-btn" class="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                Uji Koneksi
              </button>
            </div>
          </div>
          <div class="p-3 rounded-xl bg-[#0B0F17] border border-slate-800 text-[11px] text-slate-300 space-y-1">
            <div>Masukkan Endpoint API &amp; Bearer Token server website Anda, atau gunakan Live Feed JSON di bawah untuk menarik artikel langsung ke seksi <code>#artikel</code>.</div>
            <div class="flex flex-wrap gap-3 pt-1">
              <a href="https://www.akapro.id/#artikel" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:text-indigo-300 font-semibold underline">🔗 Buka Halaman Artikel www.akapro.id/#artikel ↗</a>
              <a href="${escapeHtml(feedUrl)}" target="_blank" rel="noopener noreferrer" class="text-emerald-400 hover:text-emerald-300 underline">🔗 Cek Live Feed JSON ↗</a>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Tipe Integrasi Website</label>
              <select id="cfg-cms-type" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
                ${['akapro_cms', 'wordpress', 'nextjs_webhook', 'webflow', 'custom']
                  .map((t) => `<option value="${t}" ${cms.type === t ? 'selected' : ''}>${t}</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">API Token / Bearer Secret</label>
              <input id="cfg-cms-token" type="password" value="${escapeHtml(cms.api_token || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(webOk)} text-xs text-white font-mono" />
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Endpoint API Artikel</label>
            <input id="cfg-cms-url" type="url" value="${escapeHtml(cms.endpoint_url || 'https://www.akapro.id/api/articles')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border ${inputBorder(webOk)} text-xs text-white font-mono" />
          </div>
        </div>
      </div>

      <div class="flex justify-end">
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition">
          Simpan &amp; Sinkronkan ke upload_config.md
        </button>
      </div>
    </form>
  `;

  document.getElementById('upload-config-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const defaultPlatforms = Array.from(panel.querySelectorAll('.cfg-def-plat:checked')).map((el) => el.value);
    const data = {
      supabase: {
        project_ref: document.getElementById('cfg-sb-ref').value.trim(),
        url: document.getElementById('cfg-sb-url').value.trim(),
        anon_key: sb.anon_key || '',
        service_role_key: document.getElementById('cfg-sb-srk').value.trim(),
        access_token: sb.access_token || '',
        mcp_url: sb.mcp_url || '',
      },
      google_drive: {
        enabled: document.getElementById('cfg-gd-enabled').checked,
        folder_id: document.getElementById('cfg-gd-folder').value.trim(),
        webhook_url: document.getElementById('cfg-gd-webhook').value.trim(),
        access_token: document.getElementById('cfg-gd-token').value.trim(),
      },
      ai_agent: {
        provider: 'gemini',
        api_key: document.getElementById('cfg-ai-key').value.trim(),
        model: document.getElementById('cfg-ai-model').value,
      },
      anjani_creative: {
        provider: document.getElementById('cfg-anjani-prov').value,
        gemini_api_key: document.getElementById('cfg-anjani-gemini').value.trim(),
        openrouter_api_key: document.getElementById('cfg-anjani-or').value.trim(),
        openai_api_key: document.getElementById('cfg-anjani-oai').value.trim(),
        model: document.getElementById('cfg-anjani-model').value.trim() || 'gemini-2.5-flash',
      },
      nano_banana: {
        primary_provider: document.getElementById('cfg-nb-primary').value,
        openai_image_api_key: document.getElementById('cfg-nb-oai-key').value.trim(),
        openai_image_model: document.getElementById('cfg-nb-oai-model').value,
        api_key: document.getElementById('cfg-nb-key').value.trim(),
        model: document.getElementById('cfg-nb-model').value,
        endpoint_url: nb.endpoint_url || 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent',
      },
      hasan_crm_ai: (() => {
        const prov = document.getElementById('cfg-hasan-prov').value;
        const keyVal = document.getElementById('cfg-hasan-key').value.trim();
        return {
          provider: prov,
          gemini_api_key: prov === 'gemini' ? keyVal : (hasan.gemini_api_key || ''),
          openrouter_api_key: prov === 'openrouter' ? keyVal : (hasan.openrouter_api_key || ''),
          openai_api_key: prov === 'openai' ? keyVal : (hasan.openai_api_key || ''),
          model: document.getElementById('cfg-hasan-model').value.trim() || 'gemini-2.5-flash',
          cs_hotline_number: document.getElementById('cfg-hasan-wa-num').value.trim() || '085645331368',
          cs_hotline_mode: document.getElementById('cfg-hasan-cs-mode').value || 'auto',
          whatsapp_enabled: document.getElementById('cfg-hasan-wa-en').checked,
          whatsapp_provider: document.getElementById('cfg-hasan-wa-prov').value,
          whatsapp_number: document.getElementById('cfg-hasan-wa-num').value.trim() || '085645331368',
          whatsapp_api_token: document.getElementById('cfg-hasan-wa-token').value.trim(),
          whatsapp_endpoint: document.getElementById('cfg-hasan-wa-url').value.trim(),
          email_enabled: document.getElementById('cfg-hasan-email-en').checked,
          email_from: hasan.email_from || 'hasan@akapro.id',
          email_api_key: document.getElementById('cfg-hasan-email-key').value.trim(),
        };
      })(),
      upload_post: {
        api_key: document.getElementById('cfg-up-key').value.trim(),
        profile_user: document.getElementById('cfg-up-user').value.trim(),
        default_platforms: defaultPlatforms,
      },
      telegram: {
        bot_token: document.getElementById('cfg-tg-token').value.trim(),
        admin_chat_id: document.getElementById('cfg-tg-chat').value.trim(),
        require_approval: document.getElementById('cfg-tg-req').checked,
      },
      website_cms: {
        type: document.getElementById('cfg-cms-type').value,
        endpoint_url: document.getElementById('cfg-cms-url').value.trim(),
        target_section_url: 'https://www.akapro.id/#artikel',
        api_token: document.getElementById('cfg-cms-token').value.trim(),
      },
    };
    try {
      const res = await apiRequest('/api/settings/upload-config', { method: 'PUT', body: { data } });
      cachedSettings.uploadConfig = res.uploadConfig;
      cachedSettings.connectionStatus = res.connectionStatus;
      showToast('upload_config.md berhasil diperbarui & status koneksi API disegarkan!', 'success');
      renderUploadConfigPanel(panel);
      refreshSidebarIndicators();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('test-sb-btn')?.addEventListener('click', async () => {
    const res = await apiRequest('/api/settings/test-supabase', { method: 'POST' });
    showToast(res.message, res.ok ? 'success' : 'warning');
  });

  document.getElementById('test-hasan-wa-btn')?.addEventListener('click', async () => {
    const num = document.getElementById('cfg-hasan-wa-num')?.value.trim() || '085726112001';
    const res = await apiRequest('/api/crm/hasan/test-whatsapp', { method: 'POST', body: { toNumber: num } });
    showToast(res.sent ? `WhatsApp uji berhasil dikirim ke ${res.target}!` : (res.reason || res.error || 'WhatsApp belum aktif'), res.sent ? 'success' : 'warning');
  });

  document.getElementById('reg-tg-wh-btn')?.addEventListener('click', async () => {
    const res = await apiRequest('/api/settings/register-telegram-webhook', { method: 'POST' });
    showToast(res.message, res.ok ? 'success' : 'warning');
  });

  document.getElementById('test-tg-btn').addEventListener('click', async () => {
    const res = await apiRequest('/api/settings/test-telegram', { method: 'POST' });
    showToast(res.message, res.ok ? 'success' : 'warning');
  });

  document.getElementById('test-cms-btn').addEventListener('click', async () => {
    const res = await apiRequest('/api/settings/test-cms', { method: 'POST' });
    showToast(res.message, res.ok ? 'success' : 'warning');
  });
}

function renderStyleReferencePanel(panel) {
  const d = cachedSettings.styleReference.data || {};
  const colors = d.brand_colors || { primary: '#0F172A', accent: '#3B82F6' };
  const ratios = d.aspect_ratios || { default: '1:1', story_reels: '9:16', linkedin_website: '16:9' };

  panel.innerHTML = `
    <form id="style-ref-form" class="glass-card p-6 space-y-5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-sm font-bold text-white">Referensi Gaya Visual (style_reference.md)</h3>
          <p class="text-xs text-slate-400">Digunakan langsung oleh Nano Banana Pro saat membuat gambar kampanye</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 space-y-4">
          <div>
            <label class="block text-xs text-slate-300 mb-1">URL Gambar Referensi Gaya Brand</label>
            <input id="sty-url" type="url" value="${escapeHtml(d.style_image_url || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Warna Utama Brand (Primary)</label>
              <div class="flex items-center gap-2">
                <input id="sty-primary-picker" type="color" value="${escapeHtml(colors.primary || '#0F172A')}" class="w-10 h-9 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer" />
                <input id="sty-primary" type="text" value="${escapeHtml(colors.primary || '#0F172A')}" class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
              </div>
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Warna Aksen (Accent)</label>
              <div class="flex items-center gap-2">
                <input id="sty-accent-picker" type="color" value="${escapeHtml(colors.accent || '#3B82F6')}" class="w-10 h-9 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer" />
                <input id="sty-accent" type="text" value="${escapeHtml(colors.accent || '#3B82F6')}" class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono" />
              </div>
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Visual Mood & Arahan Pencahayaan</label>
            <input id="sty-mood" type="text" value="${escapeHtml(d.visual_mood || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Rasio Default</label>
              <input id="sty-r-def" type="text" value="${escapeHtml(ratios.default || '1:1')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Story / Reels</label>
              <input id="sty-r-story" type="text" value="${escapeHtml(ratios.story_reels || '9:16')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">LinkedIn / Web</label>
              <input id="sty-r-web" type="text" value="${escapeHtml(ratios.linkedin_website || '16:9')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
            </div>
          </div>
        </div>

        <div class="space-y-2">
          <label class="block text-xs text-slate-300">Pratinjau Referensi Visual</label>
          <div class="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 h-52 flex items-center justify-center">
            <img id="sty-preview-img" src="${escapeHtml(d.style_image_url || '')}" alt="Style Preview" class="w-full h-full object-cover" onerror="this.style.display='none'" />
          </div>
        </div>
      </div>

      <div class="flex justify-end">
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">
          Simpan ke style_reference.md
        </button>
      </div>
    </form>
  `;

  document.getElementById('sty-primary-picker').addEventListener('input', (e) => (document.getElementById('sty-primary').value = e.target.value));
  document.getElementById('sty-accent-picker').addEventListener('input', (e) => (document.getElementById('sty-accent').value = e.target.value));
  document.getElementById('sty-url').addEventListener('change', (e) => {
    const img = document.getElementById('sty-preview-img');
    img.style.display = 'block';
    img.src = e.target.value;
  });

  document.getElementById('style-ref-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
      style_image_url: document.getElementById('sty-url').value.trim(),
      brand_colors: {
        primary: document.getElementById('sty-primary').value.trim(),
        accent: document.getElementById('sty-accent').value.trim(),
      },
      visual_mood: document.getElementById('sty-mood').value.trim(),
      aspect_ratios: {
        default: document.getElementById('sty-r-def').value.trim(),
        story_reels: document.getElementById('sty-r-story').value.trim(),
        linkedin_website: document.getElementById('sty-r-web').value.trim(),
      },
    };
    const res = await apiRequest('/api/settings/style-reference', { method: 'PUT', body: { data } });
    cachedSettings.styleReference = res.styleReference;
    showToast('style_reference.md berhasil diperbarui!', 'success');
  });
}

function renderTitleRequirementPanel(panel) {
  const d = cachedSettings.titleRequirement.data || {};
  const g = d.global_rules || {};
  const plats = d.platforms || {};

  panel.innerHTML = `
    <form id="title-req-form" class="space-y-6">
      <div class="glass-card p-5 space-y-4">
        <h3 class="text-sm font-bold text-white">Aturan Global (title_requirement.md)</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs text-slate-300 mb-1">Bahasa Utama</label>
            <input id="tr-lang" value="${escapeHtml(g.language || 'Bahasa Indonesia')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Brand Voice</label>
            <input id="tr-voice" value="${escapeHtml(g.brand_voice || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs text-slate-300 mb-1">Default Call-to-Action (CTA)</label>
            <input id="tr-cta" value="${escapeHtml(g.default_cta || '')}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4" id="tr-platforms-grid">
        ${Object.entries(plats)
          .map(
            ([p, cfg]) => `
          <div class="glass-card p-4 space-y-3 tr-plat-card" data-platform="${escapeHtml(p)}">
            <div class="text-xs font-bold text-blue-400 uppercase">${escapeHtml(p)}</div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[11px] text-slate-400 mb-1">Max Karakter / Min Kata</label>
                <input type="number" class="tr-max w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" value="${cfg.max_length || cfg.min_words || 500}" />
              </div>
              <div>
                <label class="block text-[11px] text-slate-400 mb-1">Max Hashtags</label>
                <input type="number" class="tr-tags w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" value="${cfg.max_hashtags ?? 4}" />
              </div>
            </div>
            <div>
              <label class="block text-[11px] text-slate-400 mb-1">Tone / Gaya Bahasa</label>
              <input type="text" class="tr-tone w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" value="${escapeHtml(cfg.tone || cfg.format || '')}" />
            </div>
            <div>
              <label class="block text-[11px] text-slate-400 mb-1">Template CTA</label>
              <input type="text" class="tr-cta-style w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" value="${escapeHtml(cfg.cta_style || '')}" />
            </div>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="flex justify-end">
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">
          Simpan ke title_requirement.md
        </button>
      </div>
    </form>
  `;

  document.getElementById('title-req-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const platformsObj = {};
    panel.querySelectorAll('.tr-plat-card').forEach((card) => {
      const p = card.dataset.platform;
      const numVal = Number(card.querySelector('.tr-max').value) || 500;
      platformsObj[p] = {
        ...(p === 'website' ? { format: card.querySelector('.tr-tone').value.trim(), min_words: numVal } : { max_length: numVal, tone: card.querySelector('.tr-tone').value.trim() }),
        max_hashtags: Number(card.querySelector('.tr-tags').value) || 0,
        cta_style: card.querySelector('.tr-cta-style').value.trim(),
      };
    });

    const data = {
      global_rules: {
        language: document.getElementById('tr-lang').value.trim(),
        brand_voice: document.getElementById('tr-voice').value.trim(),
        require_cta: true,
        default_cta: document.getElementById('tr-cta').value.trim(),
      },
      platforms: platformsObj,
    };

    const res = await apiRequest('/api/settings/title-requirement', { method: 'PUT', body: { data } });
    cachedSettings.titleRequirement = res.titleRequirement;
    showToast('title_requirement.md berhasil disimpan!', 'success');
  });
}

function renderMcpPanel(panel) {
  const servers = cachedSettings.mcpServers || [];

  const mcpDocsUrl = (name) => {
    if (name.includes('filesystem')) return 'https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem';
    if (name.includes('sqlite')) return 'https://github.com/modelcontextprotocol/servers-archived/tree/main/src/sqlite';
    if (name.includes('fetch')) return 'https://github.com/modelcontextprotocol/servers/tree/main/src/fetch';
    return 'https://modelcontextprotocol.io/introduction';
  };

  panel.innerHTML = `
    <div class="space-y-5">
      <div class="glass-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="text-sm font-bold text-white">Panel Integrasi MCP (Model Context Protocol)</h3>
          <p class="text-xs text-slate-400">Aktifkan/nonaktifkan server MCP dan kelola konfigurasi <code class="text-indigo-300">mcp_config.json</code>.
            <a href="https://modelcontextprotocol.io/introduction" target="_blank" rel="noopener noreferrer" class="text-indigo-400 hover:underline ml-1">🔗 Dokumentasi Resmi MCP ↗</a> •
            <a href="https://github.com/modelcontextprotocol/servers" target="_blank" rel="noopener noreferrer" class="text-sky-400 hover:underline ml-1">🔗 Katalog Server MCP GitHub ↗</a>
          </p>
        </div>
        <button id="add-mcp-btn" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold">+ Tambah MCP Server</button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4" id="mcp-cards">
        ${servers
          .map((s) => {
            const stCls =
              s.status === 'connected' || s.status === 'ready'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : s.status === 'disabled'
                  ? 'bg-slate-800 text-slate-400 border-slate-700'
                  : 'bg-rose-500/15 text-rose-300 border-rose-500/40';
            return `
            <div class="glass-card p-5 space-y-3 mcp-card" data-name="${escapeHtml(s.name)}">
              <div class="flex items-center justify-between gap-2">
                <div class="font-bold text-sm text-white">${escapeHtml(s.name)}</div>
                <label class="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input type="checkbox" class="mcp-toggle accent-indigo-500 w-4 h-4" ${s.enabled ? 'checked' : ''} />
                  <span class="text-slate-300">${s.enabled ? 'Aktif' : 'Off'}</span>
                </label>
              </div>
              <p class="text-xs text-slate-400">${escapeHtml(s.description)}</p>
              <div class="text-[11px] font-mono p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-sky-300 break-all">
                ${escapeHtml(s.command)} ${escapeHtml((s.args || []).join(' '))}
              </div>
              <div class="flex items-center justify-between pt-1">
                <span class="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${stCls} uppercase">${escapeHtml(s.status)}</span>
                <a href="${mcpDocsUrl(s.name)}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-indigo-400 hover:underline font-medium">Panduan Resmi ↗</a>
              </div>
            </div>
          `;
          })
          .join('')}
      </div>
    </div>
  `;

  async function saveAllMcp(updatedServersMap) {
    const res = await apiRequest('/api/settings/mcp', {
      method: 'PUT',
      body: { mcpServers: updatedServersMap },
    });
    cachedSettings.mcpServers = res.servers;
    showToast('Konfigurasi mcp_config.json diperbarui!', 'success');
    renderMcpPanel(panel);
  }

  panel.querySelectorAll('.mcp-toggle').forEach((chk) => {
    chk.addEventListener('change', async () => {
      const map = {};
      for (const s of cachedSettings.mcpServers) {
        const card = panel.querySelector(`.mcp-card[data-name="${s.name}"]`);
        map[s.name] = {
          enabled: card ? card.querySelector('.mcp-toggle').checked : s.enabled,
          description: s.description,
          command: s.command,
          args: s.args,
          ...(s.endpoint ? { endpoint: s.endpoint } : {}),
        };
      }
      await saveAllMcp(map);
    });
  });

  document.getElementById('add-mcp-btn').addEventListener('click', async () => {
    const name = prompt('Nama Server MCP baru (mis: telegram-mcp):');
    if (!name || !name.trim()) return;
    const command = prompt('Command (mis: npx):', 'npx') || 'npx';
    const argsStr = prompt('Arguments (pisah spasi, mis: -y @modelcontextprotocol/server-fetch):', '-y @modelcontextprotocol/server-fetch') || '';

    const map = {};
    for (const s of cachedSettings.mcpServers) {
      map[s.name] = { enabled: s.enabled, description: s.description, command: s.command, args: s.args };
    }
    map[name.trim()] = {
      enabled: true,
      description: 'Custom MCP Server',
      command: command.trim(),
      args: argsStr.trim().split(/\s+/).filter(Boolean),
    };
    await saveAllMcp(map);
  });
}

