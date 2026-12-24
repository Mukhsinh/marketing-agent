import { apiRequest, escapeHtml, formatDateTime } from '../api.js';
import { showToast, openModal, closeModal, refreshSidebarIndicators } from '../app.js';

const ALL_PLATFORMS = [
  { id: 'x', label: 'X (Twitter)', defaultSchedule: 'now' },
  { id: 'linkedin', label: 'LinkedIn', defaultSchedule: 'tomorrow 6pm' },
  { id: 'facebook', label: 'Facebook', defaultSchedule: 'tomorrow 6pm' },
  { id: 'instagram', label: 'Instagram', defaultSchedule: 'tomorrow 6pm' },
  { id: 'tiktok', label: 'TikTok', defaultSchedule: 'tomorrow 6pm' },
  { id: 'youtube', label: 'YouTube', defaultSchedule: 'tomorrow 6pm' },
  { id: 'pinterest', label: 'Pinterest', defaultSchedule: 'tomorrow 6pm' },
  { id: 'reddit', label: 'Reddit', defaultSchedule: 'tomorrow 6pm' },
  { id: 'threads', label: 'Threads', defaultSchedule: 'now' },
  { id: 'bluesky', label: 'Bluesky', defaultSchedule: 'now' },
  { id: 'website', label: 'Website / Blog', defaultSchedule: 'tomorrow 6pm' },
];

const STATUS_BADGES = {
  draft: { label: 'Draft', cls: 'bg-slate-700/60 text-slate-300 border-slate-600' },
  pending_approval: { label: 'Menunggu Approval Telegram', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  scheduled: { label: 'Terjadwal', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  partially_published: { label: 'Sebagian Terpublikasi', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  published: { label: 'Terpublikasi', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  rejected: { label: 'Ditolak', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  failed: { label: 'Gagal', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

let activeStatusFilter = 'all';
let latestResearch = null;

export async function renderStudio(container) {
  let viralTopics = [];
  try {
    const vt = await apiRequest('/api/campaigns/viral-topics');
    viralTopics = vt.topics || [];
  } catch {
    viralTopics = [];
  }

  container.innerHTML = `
    <div class="space-y-6">
      <!-- TOP n8n-STYLE WORKFLOW PROCESS & DISTRIBUTION MONITOR -->
      <div class="matte-card overflow-hidden border-slate-700/80">
        <!-- Top Toolbar -->
        <div class="px-5 py-3.5 bg-[#101622] border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/35 flex items-center justify-center text-indigo-300 shrink-0">
              <i data-lucide="workflow" class="w-4 h-4"></i>
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="font-display text-sm font-bold text-white">Workflow Execution Monitor</h3>
                <span id="diag-summary-pill" class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">Memeriksa API...</span>
              </div>
              <p class="text-[11px] text-slate-400 truncate">Klik node mana pun pada kanvas untuk melihat detail log, durasi &amp; penyebab error.</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" id="toggle-diag-drawer" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition">
              Detail API
            </button>
            <button type="button" id="run-live-diag-btn" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold flex items-center gap-1.5 transition">
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
              <span>Uji Live API</span>
            </button>
          </div>
        </div>

        <!-- Compact 1-Row API Health Chips (expandable detail drawer) -->
        <div id="live-diag-bar" class="px-5 py-2.5 bg-[#0D121D] border-b border-slate-800/80 flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] text-slate-500">Memuat status koneksi API...</span>
        </div>
        <div id="live-diag-grid" class="hidden px-5 py-3 bg-[#0B0F17] border-b border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"></div>

        <!-- n8n Dotted Workflow Canvas -->
        <div id="workflow-trace-box" class="n8n-canvas p-5 space-y-4">
          <div class="text-xs text-slate-400">Memuat kanvas workflow...</div>
        </div>
      </div>

      <!-- MINI OFFICE ONLINE: 4-ROLE AI WORKFLOW BAR -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div class="matte-card p-4 border-sky-500/30">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 flex items-center justify-center font-display font-extrabold text-sm">N</div>
            <div>
              <div class="text-xs font-bold text-white">1. Nabil — AI Riset &amp; Regulasi</div>
              <div class="text-[10px] text-sky-400 font-semibold">Google Gemini • Berita &amp; Regulasi RS</div>
            </div>
          </div>
          <p class="text-[11px] text-slate-400 leading-relaxed">Meriset isu viral, regulasi Kemenkes/BPJS/BLUD &amp; analisis pasar perumahsakitan untuk dikirim ke Anjani.</p>
        </div>

        <div class="matte-card p-4 border-indigo-500/30">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center font-display font-extrabold text-sm">A</div>
            <div>
              <div class="text-xs font-bold text-white">2. Anjani — AI Kreatif &amp; Media</div>
              <div class="text-[10px] text-indigo-400 font-semibold">Gemini / OpenRouter / ChatGPT + Nano Banana</div>
            </div>
          </div>
          <p class="text-[11px] text-slate-400 leading-relaxed">Meramu artikel majalah, copywriting, Poster Infografis &amp; Video Short 30 detik dari hasil riset Nabil.</p>
        </div>

        <div class="matte-card p-4 border-amber-500/40">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center font-display font-extrabold text-sm">M</div>
            <div>
              <div class="text-xs font-bold text-white">3. Mukhsin — Direktur (Otorisasi)</div>
              <div class="text-[10px] text-amber-300 font-semibold">Setujui • Tolak • Feedback Revisi Otomatis</div>
            </div>
          </div>
          <p class="text-[11px] text-slate-400 leading-relaxed">Memberi keputusan Approve, Reject, atau Feedback revisi yang langsung dijalankan otomatis oleh Nabil/Anjani.</p>
        </div>

        <div class="matte-card p-4 border-emerald-500/30">
          <div class="flex items-center gap-3 mb-2">
            <div class="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center font-display font-extrabold text-sm">S</div>
            <div>
              <div class="text-xs font-bold text-white">4. Sarah — AI Distribusi &amp; Posting</div>
              <div class="text-[10px] text-emerald-400 font-semibold">Upload-Post • Medsos &amp; akapro.id/#artikel</div>
            </div>
          </div>
          <p class="text-[11px] text-slate-400 leading-relaxed">Otomatis mempublikasikan Poster, Video Short 30s &amp; Artikel ke semua kanal setelah disetujui Direktur Mukhsin.</p>
        </div>
      </div>

      <!-- AGENT NABIL: AI Market Research, Viral Synthesis & Strategy Panel -->
      <div class="matte-card p-6 border-indigo-500/30">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 class="font-display text-sm font-bold text-sky-300 flex items-center gap-2">
              <i data-lucide="radar" class="w-4 h-4 text-sky-400"></i>
              Meja Kerja Nabil (AI Riset Gemini): Cari Ide Hits, Update Regulasi &amp; Analisis Pasar RS
            </h3>
            <p class="text-xs text-slate-400 mt-0.5">Nabil mensintesa berita Kemenkes RI, BPJS Kesehatan, PERSI, Kemendagri BLUD, BPKP &amp; KemenPAN-RB lalu mengirim hasilnya ke <strong>Anjani</strong> untuk dibuatkan Poster / Video 30s (Nano Banana).</p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select id="research-pillar" class="px-3.5 py-2.5 rounded-xl matte-input text-xs text-slate-100">
            <option value="unit_cost">Manajemen Unit Cost (PINTAR UC)</option>
            <option value="remunerasi">Manajemen Remunerasi / Jaspel (PINTAR JP)</option>
            <option value="manajemen_risiko">Manajemen Risiko RS (PINTAR MR)</option>
            <option value="renstra">Manajemen Renstra BLUD (PINTAR MR)</option>
            <option value="komplain">Manajemen Komplain RS (PINTAR PUAS)</option>
            <option value="survei_kepuasan">Survei Kepuasan Masyarakat / IKM (PINTAR PUAS)</option>
          </select>
          <input id="research-focus" type="text" placeholder="Opsional: kata kunci fokus riset (mis: tarif iDRG, KRIS, PPh 21 Jaspel)..."
            class="md:col-span-2 px-3.5 py-2.5 rounded-xl matte-input text-xs text-slate-100 placeholder-slate-500" />
          <button type="button" id="run-ai-research-btn"
            class="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition">
            <i data-lucide="search-check" class="w-4 h-4"></i>
            <span>Jalankan Riset AI</span>
          </button>
        </div>

        <div id="research-output" class="hidden mt-4 p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-3 text-xs"></div>
      </div>

      <!-- Viral Hospital Topics Quick-Picker (100% On-Context PT. AKAPRO + Sumber Resmi) -->
      <div class="matte-card p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 class="font-display text-sm font-bold text-amber-300 flex items-center gap-2">
              <i data-lucide="flame" class="w-4 h-4 text-amber-400"></i>
              Topik Paling Viral &amp; Hit Perumahsakitan Indonesia (Sumber Resmi &amp; Produk AKAPRO)
            </h3>
            <p class="text-[11px] text-slate-400">Klik topik untuk mengisi Studio otomatis dengan sitasi sumber resmi, Poster Infografis &amp; Video Short 30 Detik.</p>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5" id="viral-topics-grid">
          ${viralTopics
            .map(
              (vt, idx) => `
            <button type="button" data-vt-idx="${idx}" class="viral-topic-btn text-left p-3 rounded-xl bg-[#0B0F17] hover:bg-slate-900 border border-slate-800 hover:border-indigo-500/60 transition flex flex-col justify-between gap-2">
              <div>
                <div class="flex items-center justify-between gap-1 mb-1">
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">${escapeHtml(vt.badge)}</span>
                  <span class="text-[10px] text-indigo-300 font-semibold">${escapeHtml(vt.pillarLabel.split(' ')[1] || '')}</span>
                </div>
                <div class="text-xs font-semibold text-slate-100 leading-snug line-clamp-3">${escapeHtml(vt.topic)}</div>
              </div>
              <div class="text-[10px] text-emerald-400 font-semibold">→ Gunakan Topik + Sumber Resmi</div>
            </button>
          `
            )
            .join('')}
        </div>
      </div>

      <!-- Content Generator Studio Form -->
      <div class="glass-card p-6">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 class="text-base font-bold text-white flex items-center gap-2">
              <i data-lucide="wand-2" class="w-5 h-5 text-blue-400"></i>
              Buat Poster Infografis AKAPRO &amp; Artikel Majalah Eksekutif
            </h3>
            <p class="text-xs text-slate-400 mt-0.5">Otomatis memasang <strong>Logo PT. Akademi Profesional Indonesia</strong>, Footer CTA <strong>Mukhsin Hadi (WA: 085726112001)</strong>, dan sinkron ke <code class="text-blue-400">www.akapro.id/#artikel</code> + semua medsos.</p>
          </div>
          <button id="fill-example-btn" type="button" class="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition">
            Isi Topik Unit Cost Viral
          </button>
        </div>

        <form id="generate-campaign-form" class="space-y-5">
          <div class="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div class="lg:col-span-2">
              <label class="block text-xs font-medium text-slate-300 mb-1.5">Topik Konten Perumahsakitan *</label>
              <input id="studio-topic" type="text" required placeholder="Contoh: Tarif JKN Berbasis iDRG & KRIS: Mengapa RS Surplus di Laporan Bisa Krisis Cashflow?"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-300 mb-1.5">Pilar Layanan AKAPRO</label>
              <select id="studio-pillar" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Auto-Deteksi dari Topik</option>
                <option value="unit_cost">Manajemen Unit Cost (PINTAR UC)</option>
                <option value="remunerasi">Manajemen Remunerasi / Jaspel (PINTAR JP)</option>
                <option value="manajemen_risiko">Manajemen Risiko RS (PINTAR MR)</option>
                <option value="renstra">Manajemen Renstra BLUD (PINTAR MR)</option>
                <option value="komplain">Manajemen Komplain (PINTAR PUAS)</option>
                <option value="survei_kepuasan">Survei Kepuasan Masyarakat / IKM (PINTAR PUAS)</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-300 mb-1.5">Format Poster Infografis</label>
              <select id="studio-ratio" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="2:3" selected>2:3 — Poster Infografis Komik AKAPRO (Rekomendasi)</option>
                <option value="1:1">1:1 — Feed Persegi (IG/FB)</option>
                <option value="9:16">9:16 — Vertikal (TikTok/Reels/Story)</option>
                <option value="16:9">16:9 — Landscape (LinkedIn/X/Website)</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <label class="block text-xs font-medium text-slate-300 mb-1.5">Output Media Kreatif</label>
              <select id="studio-format" class="w-full px-3.5 py-2.5 rounded-xl matte-input text-sm text-white">
                <option value="poster_and_video" selected>Poster Infografis + Video Short 30 Detik (YT Shorts/Reels/TikTok)</option>
                <option value="poster_only">Poster Infografis Saja (PNG)</option>
                <option value="video_only">Video Short 30 Detik Saja (MP4 9:16)</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-300 mb-1.5">Call-to-Action (CTA Resmi AKAPRO)</label>
              <input id="studio-cta" type="text" value="Konsultasi Gratis bersama Mukhsin Hadi (WA: 085726112001) | www.akapro.id"
                class="w-full px-3.5 py-2.5 rounded-xl matte-input text-sm text-white placeholder-slate-500" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-300 mb-1.5">Link Tujuan Website Resmi</label>
              <input id="studio-cta-url" type="url" value="https://www.akapro.id"
                class="w-full px-3.5 py-2.5 rounded-xl matte-input text-sm text-white placeholder-slate-500" />
            </div>
          </div>

          <!-- Platform Selector with Individual Schedule per Platform -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <label class="text-xs font-medium text-slate-300">Target Platform & Jadwal Terpisah Per Platform</label>
              <span class="text-[11px] text-slate-400">Format jadwal: <code class="text-sky-400">now</code>, <code class="text-sky-400">tomorrow 6pm</code>, <code class="text-sky-400">besok 18:00</code>, <code class="text-sky-400">in 2 hours</code></span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
              ${ALL_PLATFORMS.map((p) => {
                const checked = ['x', 'linkedin', 'facebook', 'website'].includes(p.id);
                return `
                  <div class="p-3 rounded-xl border ${checked ? 'border-blue-500/40 bg-blue-500/5' : 'border-slate-800 bg-slate-950/60'} flex flex-col gap-2 platform-card" data-platform="${p.id}">
                    <label class="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" class="platform-check accent-blue-500 w-4 h-4 rounded" value="${p.id}" ${checked ? 'checked' : ''} />
                      <span class="text-xs font-semibold text-slate-200">${p.label}</span>
                    </label>
                    <input type="text" class="platform-schedule px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      value="${p.defaultSchedule}" placeholder="now / tomorrow 6pm" />
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-800/80">
            <button type="button" id="save-draft-btn"
              class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition flex items-center gap-2">
              <i data-lucide="file-text" class="w-4 h-4"></i>
              <span>Generate sebagai Draft</span>
            </button>
            <button type="submit" id="generate-submit-btn"
              class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/25 transition flex items-center gap-2">
              <i data-lucide="send" class="w-4 h-4"></i>
              <span>Generate AI & Kirim Approval Telegram</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Auto-Scheduled Content Panel (Auto-Pilot + Mandatory Approval) -->
      <div class="matte-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="font-display text-sm font-bold text-emerald-300 flex items-center gap-2">
              <i data-lucide="calendar-clock" class="w-4 h-4 text-emerald-400"></i>
              Jadwal Otomatis Konten (Auto-Pilot • Wajib Otorisasi User Sebelum Post)
            </h3>
            <p class="text-[11px] text-slate-400">Agent otomatis meriset topik viral &amp; membuat konten sesuai jadwal rutin, lalu mengirim pratinjau ke Telegram / Antrean — <strong>tidak akan dipublikasikan sebelum Anda klik Approve</strong>.</p>
          </div>
        </div>

        <form id="auto-schedule-form" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input id="as-name" required placeholder="Nama Jadwal (mis: Konten Pagi RS)" class="px-3 py-2 rounded-xl matte-input text-xs text-white" />
            <select id="as-pillar" class="px-3 py-2 rounded-xl matte-input text-xs text-white">
              <option value="rotate">Rotasi Otomatis 6 Pilar AKAPRO</option>
              <option value="unit_cost">Unit Cost (PINTAR UC)</option>
              <option value="remunerasi">Remunerasi (PINTAR JP)</option>
              <option value="manajemen_risiko">Manajemen Risiko (PINTAR MR)</option>
              <option value="renstra">Renstra BLUD (PINTAR MR)</option>
              <option value="komplain">Komplain (PINTAR PUAS)</option>
              <option value="survei_kepuasan">Survei IKM (PINTAR PUAS)</option>
            </select>
            <select id="as-format" class="px-3 py-2 rounded-xl matte-input text-xs text-white">
              <option value="poster_only">Hanya Poster Infografis (Hemat)</option>
              <option value="video_only">Hanya Video Short 30 Detik</option>
              <option value="poster_and_video">Poster + Video Short 30 Detik</option>
            </select>
            <select id="as-cron" class="px-3 py-2 rounded-xl matte-input text-xs text-white">
              <option value="0 6 * * *|Setiap Hari pukul 06:00 WIB">Setiap Hari 06:00 WIB</option>
              <option value="0 8 * * *|Setiap Hari pukul 08:00 WIB">Setiap Hari 08:00 WIB</option>
              <option value="0 8 * * 1,3,5|Senin, Rabu, Jumat pukul 08:00 WIB" selected>Senin, Rabu, Jumat 08:00 WIB</option>
              <option value="0 9 * * 1-5|Senin–Jumat pukul 09:00 WIB">Senin–Jumat 09:00 WIB</option>
              <option value="0 17 * * 2,4|Selasa & Kamis pukul 17:00 WIB">Selasa &amp; Kamis 17:00 WIB</option>
              <option value="custom">⚙️ Input Jadwal Manual (Format 24 Jam)...</option>
            </select>
            <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition">
              + Tambah Jadwal
            </button>
          </div>

          <!-- Manual 24-Hour Schedule Builder (Zero AM/PM) -->
          <div id="as-custom-panel" class="hidden p-3.5 rounded-xl bg-[#0B0F17] border border-emerald-500/40 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="text-xs font-bold text-emerald-300">🕒 Pengaturan Jadwal Manual (Format 24 Jam WIB • Tanpa AM/PM)</div>
              <div id="as-custom-preview" class="text-[11px] text-slate-300 font-mono bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-700">Setiap Hari pukul 06:00 WIB</div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div>
                <label class="block text-[11px] text-slate-400 mb-1">Jam (00–23 WIB)</label>
                <div class="flex items-center gap-1.5">
                  <select id="as-custom-hour" class="w-full px-2.5 py-2 rounded-lg matte-input text-xs text-white font-mono">
                    ${Array.from({ length: 24 }, (_, h) => {
                      const hh = String(h).padStart(2, '0');
                      return `<option value="${h}" ${h === 6 ? 'selected' : ''}>${hh}</option>`;
                    }).join('')}
                  </select>
                  <span class="text-slate-400 font-bold">:</span>
                  <select id="as-custom-min" class="w-full px-2.5 py-2 rounded-lg matte-input text-xs text-white font-mono">
                    ${Array.from({ length: 60 }, (_, m) => {
                      const mm = String(m).padStart(2, '0');
                      return `<option value="${m}" ${m === 0 ? 'selected' : ''}>${mm}</option>`;
                    }).join('')}
                  </select>
                  <span class="text-[11px] font-semibold text-emerald-400 shrink-0">WIB</span>
                </div>
              </div>
              <div class="md:col-span-2">
                <div class="flex items-center justify-between mb-1">
                  <label class="text-[11px] text-slate-400">Pilih Hari Tayang</label>
                  <div class="flex items-center gap-1.5 text-[10px]">
                    <button type="button" data-day-preset="all" class="as-day-preset px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">Setiap Hari</button>
                    <button type="button" data-day-preset="weekdays" class="as-day-preset px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">Sen–Jum</button>
                    <button type="button" data-day-preset="mwf" class="as-day-preset px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">Sen, Rab, Jum</button>
                  </div>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  ${[
                    { v: 1, l: 'Sen' },
                    { v: 2, l: 'Sel' },
                    { v: 3, l: 'Rab' },
                    { v: 4, l: 'Kam' },
                    { v: 5, l: 'Jum' },
                    { v: 6, l: 'Sab' },
                    { v: 0, l: 'Min' },
                  ]
                    .map(
                      (d) => `
                    <label class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer hover:border-emerald-500/50">
                      <input type="checkbox" class="as-custom-day accent-emerald-500" value="${d.v}" checked />
                      <span>${d.l}</span>
                    </label>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </div>
          </div>
        </form>

        <div id="auto-schedules-list" class="grid grid-cols-1 md:grid-cols-2 gap-3"></div>
      </div>

      <!-- Approval & Publishing Queue -->
      <div class="glass-card p-6">
        <div class="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 class="text-base font-bold text-white">Antrean Approval & Jadwal Publikasi</h3>
            <p class="text-xs text-slate-400">Konten tidak akan dipublikasikan sebelum disetujui melalui tombol Approve Telegram atau otorisasi Admin.</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5" id="status-filter-bar">
            ${[
              { id: 'all', label: 'Semua' },
              { id: 'pending_approval', label: 'Menunggu Approval' },
              { id: 'scheduled', label: 'Terjadwal' },
              { id: 'published', label: 'Terpublikasi' },
              { id: 'draft', label: 'Draft' },
              { id: 'rejected', label: 'Ditolak' },
            ]
              .map(
                (f) => `
              <button data-status="${f.id}" class="status-tab px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                activeStatusFilter === f.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }">${f.label}</button>
            `
              )
              .join('')}
          </div>
        </div>

        <div id="campaign-queue-list" class="space-y-4">
          <div class="text-center py-10 text-xs text-slate-400">Memuat antrean kampanye...</div>
        </div>
      </div>
    </div>
  `;

  // Toggle platform card border style on check
  container.querySelectorAll('.platform-check').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      const card = e.target.closest('.platform-card');
      card.classList.toggle('border-blue-500/40', e.target.checked);
      card.classList.toggle('bg-blue-500/5', e.target.checked);
      card.classList.toggle('border-slate-800', !e.target.checked);
      card.classList.toggle('bg-slate-950/60', !e.target.checked);
    });
  });

  // AI Research Agent Handler
  document.getElementById('run-ai-research-btn').addEventListener('click', async () => {
    const btn = document.getElementById('run-ai-research-btn');
    const out = document.getElementById('research-output');
    btn.disabled = true;
    btn.innerHTML = `<span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span> <span>Menganalisis Pasar & Berita...</span>`;
    try {
      const res = await apiRequest('/api/campaigns/research', {
        method: 'POST',
        body: {
          pillar: document.getElementById('research-pillar').value,
          focusTopic: document.getElementById('research-focus').value.trim(),
        },
      });
      latestResearch = res.research;
      const r = res.research;
      out.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <span class="font-bold text-indigo-300">✅ Hasil Riset AI (${escapeHtml(r.provider)}${r.cached ? ' • Cached 0 Token' : ''})</span>
          <div class="flex flex-wrap items-center gap-2">
            <select id="research-gen-format" class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200">
              <option value="poster_only">Hanya Poster Infografis</option>
              <option value="video_only">Hanya Video Short 30 Detik</option>
              <option value="poster_and_video" selected>Poster + Video Short 30 Detik</option>
            </select>
            <button type="button" id="apply-research-btn" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold">Isi Form Saja</button>
            <button type="button" id="apply-and-generate-btn" class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">🚀 Terapkan &amp; Langsung Generate</button>
          </div>
        </div>
        <div><strong class="text-slate-200">Ide Topik Viral:</strong> <span class="text-amber-300 font-semibold">${escapeHtml(r.recommendedTopic)}</span></div>
        <div><strong class="text-slate-200">Reviu Analisis Pasar:</strong> <p class="text-slate-300 mt-0.5 leading-relaxed">${escapeHtml(r.marketAnalysis)}</p></div>
        <div><strong class="text-slate-200">Strategi Konten &amp; Kaitan Produk AKAPRO:</strong> <p class="text-slate-300 mt-0.5 leading-relaxed">${escapeHtml(r.productBridge)} ${escapeHtml(r.contentStrategy)}</p></div>
        <div>
          <strong class="text-slate-200">Naskah Video Short 30 Detik:</strong>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2 mt-1.5">
            ${(r.videoScript30s || []).map((s) => `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><span class="text-indigo-400 font-mono font-bold">${escapeHtml(s.time)}</span> <strong class="text-white">${escapeHtml(s.label)}</strong><div class="text-slate-400 mt-0.5">${escapeHtml(s.voiceover)}</div></div>`).join('')}
          </div>
        </div>
        <div>
          <strong class="text-slate-200">Sumber Data &amp; Referensi Resmi (${(r.sources || []).length}):</strong>
          <ul class="list-disc pl-5 mt-1 space-y-0.5 text-sky-400">
            ${(r.sources || []).map((s) => `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="hover:underline">${escapeHtml(s.name)}</a></li>`).join('')}
          </ul>
        </div>
      `;
      out.classList.remove('hidden');

      const fillFormFromResearch = () => {
        document.getElementById('studio-topic').value = r.recommendedTopic;
        document.getElementById('studio-pillar').value = r.pillar;
        document.getElementById('studio-format').value = document.getElementById('research-gen-format').value;
        document.getElementById('studio-cta').value = r.cta;
        document.getElementById('studio-cta-url').value = 'https://www.akapro.id';
      };

      document.getElementById('apply-research-btn').addEventListener('click', () => {
        fillFormFromResearch();
        showToast('Hasil riset diterapkan ke Form Studio!', 'success');
        document.getElementById('studio-topic').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

      document.getElementById('apply-and-generate-btn').addEventListener('click', async () => {
        fillFormFromResearch();
        const genBtn = document.getElementById('apply-and-generate-btn');
        genBtn.disabled = true;
        genBtn.textContent = '⏳ Sedang Generate...';
        try {
          await submitCampaign(true);
          document.getElementById('campaign-queue-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } finally {
          genBtn.disabled = false;
          genBtn.textContent = '🚀 Terapkan & Langsung Generate';
        }
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="search-check" class="w-4 h-4"></i> <span>Jalankan Riset AI</span>`;
      if (window.lucide) window.lucide.createIcons();
    }
  });

  // Viral topic quick-fill buttons
  container.querySelectorAll('.viral-topic-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const vt = viralTopics[Number(btn.dataset.vtIdx)];
      if (!vt) return;
      document.getElementById('studio-topic').value = vt.topic;
      document.getElementById('studio-pillar').value = vt.pillar;
      document.getElementById('studio-cta').value = vt.cta;
      document.getElementById('studio-cta-url').value = 'https://www.akapro.id';
      showToast(`Topik viral "${vt.pillarLabel}" siap di-generate!`, 'success');
      document.getElementById('studio-topic').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  // Example prompt fill
  document.getElementById('fill-example-btn').addEventListener('click', () => {
    document.getElementById('studio-topic').value = 'Tarif JKN Berbasis iDRG & KRIS 2026: Mengapa RS yang Terlihat Surplus di Laporan Justru Terancam Krisis Cashflow Tanpa Unit Cost Akurat?';
    document.getElementById('studio-pillar').value = 'unit_cost';
    document.getElementById('studio-cta').value = 'Hitung Unit Cost RS Anda secara akurat dengan PINTAR UC! Hubungi Mukhsin Hadi (WA: 085726112001) | www.akapro.id';
    document.getElementById('studio-cta-url').value = 'https://www.akapro.id';
    showToast('Topik viral Unit Cost RS (PINTAR UC) berhasil diisi!', 'info');
  });

  async function submitCampaign(sendToTelegram) {
    const topic = document.getElementById('studio-topic').value.trim();
    if (!topic) return showToast('Topik kampanye wajib diisi.', 'warning');

    const platformSchedules = [];
    container.querySelectorAll('.platform-card').forEach((card) => {
      const checked = card.querySelector('.platform-check').checked;
      if (checked) {
        platformSchedules.push({
          platform: card.dataset.platform,
          scheduleRaw: card.querySelector('.platform-schedule').value.trim() || 'now',
        });
      }
    });

    if (!platformSchedules.length) {
      return showToast('Pilih minimal satu platform target.', 'warning');
    }

    const submitBtn = document.getElementById('generate-submit-btn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span> <span>Generating Visual & Teks AI...</span>`;

    try {
      const res = await apiRequest('/api/campaigns/generate', {
        method: 'POST',
        body: {
          topic,
          pillar: document.getElementById('studio-pillar').value,
          contentFormat: document.getElementById('studio-format').value,
          ctaGoal: document.getElementById('studio-cta').value.trim(),
          ctaUrl: document.getElementById('studio-cta-url').value.trim(),
          aspectRatio: document.getElementById('studio-ratio').value,
          researchSources: latestResearch?.sources || null,
          videoScript: latestResearch?.videoScript30s || null,
          platformSchedules,
          sendToTelegram,
        },
      });
      showToast(
        sendToTelegram
          ? res.telegram?.sent
            ? 'Konten dibuat & pratinjau terkirim ke Telegram Anda!'
            : 'Konten dibuat & masuk antrean Approval (lengkapi Token Telegram di Pengaturan untuk kirim langsung).'
          : 'Konten AI berhasil disimpan sebagai Draft!',
        'success'
      );
      document.getElementById('studio-topic').value = '';
      await loadCampaignQueue();
      refreshSidebarIndicators();
    } catch (err) {
      showToast(`Gagal generate konten: ${err.message}`, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i data-lucide="send" class="w-4 h-4"></i> <span>Generate AI & Kirim Approval Telegram</span>`;
      if (window.lucide) window.lucide.createIcons();
    }
  }

  document.getElementById('generate-campaign-form').addEventListener('submit', (e) => {
    e.preventDefault();
    submitCampaign(true);
  });
  document.getElementById('save-draft-btn').addEventListener('click', () => submitCampaign(false));

  // Status filter clicks
  container.querySelectorAll('.status-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeStatusFilter = btn.dataset.status;
      container.querySelectorAll('.status-tab').forEach((b) => {
        const active = b.dataset.status === activeStatusFilter;
        b.className = `status-tab px-3 py-1.5 rounded-lg text-xs font-medium transition ${
          active ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
        }`;
      });
      loadCampaignQueue();
    });
  });

  // Auto-Schedule CRUD handlers
  async function loadAutoSchedules() {
    const box = document.getElementById('auto-schedules-list');
    if (!box) return;
    const { schedules } = await apiRequest('/api/campaigns/auto-schedules');
    if (!schedules.length) {
      box.innerHTML = `<div class="md:col-span-2 text-xs text-slate-500 p-3 rounded-xl border border-dashed border-slate-800 text-center">Belum ada jadwal otomatis. Tambahkan di atas agar Agent AI membuat konten rutin (tetap wajib Approve Anda sebelum tayang).</div>`;
      return;
    }
    box.innerHTML = schedules
      .map(
        (s) => `
      <div class="p-3.5 rounded-xl bg-[#0B0F17] border ${s.is_active ? 'border-emerald-500/40' : 'border-slate-800'} flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="min-w-0">
          <div class="font-bold text-slate-100">${escapeHtml(s.name)}</div>
          <div class="text-[11px] text-slate-400">${escapeHtml(s.schedule_label)} • Pilar: <strong>${escapeHtml(s.pillar)}</strong> • Format: <strong>${escapeHtml(s.content_format)}</strong></div>
          <div class="text-[10px] text-amber-300 mt-0.5">🔒 Wajib Approval Telegram/Admin sebelum posting</div>
        </div>
        <div class="flex items-center gap-1.5">
          <button data-as-run="${s.id}" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold">Jalankan</button>
          <button data-as-toggle="${s.id}" class="px-2.5 py-1 rounded-lg ${s.is_active ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'} text-[11px] font-semibold">${s.is_active ? 'Aktif' : 'Nonaktif'}</button>
          <button data-as-del="${s.id}" class="p-1.5 rounded-lg text-slate-500 hover:text-rose-400"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
        </div>
      </div>
    `
      )
      .join('');
    if (window.lucide) window.lucide.createIcons();

    box.querySelectorAll('[data-as-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await apiRequest(`/api/campaigns/auto-schedules/${btn.dataset.asToggle}/toggle`, { method: 'PUT' });
        loadAutoSchedules();
      });
    });
    box.querySelectorAll('[data-as-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await apiRequest(`/api/campaigns/auto-schedules/${btn.dataset.asDel}`, { method: 'DELETE' });
        showToast('Jadwal otomatis dihapus.', 'info');
        loadAutoSchedules();
      });
    });
    box.querySelectorAll('[data-as-run]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        btn.textContent = '⏳...';
        try {
          await apiRequest(`/api/campaigns/auto-schedules/${btn.dataset.asRun}/run-now`, { method: 'POST' });
          showToast('Jadwal otomatis selesai dijalankan! Konten masuk antrean Menunggu Approval.', 'success');
          await loadCampaignQueue();
          refreshSidebarIndicators();
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Jalankan';
        }
      });
    });
  }

  // Manual 24-Hour Schedule Builder logic (zero AM/PM)
  const DAY_NAMES_ID = { 1: 'Sen', 2: 'Sel', 3: 'Rab', 4: 'Kam', 5: 'Jum', 6: 'Sab', 0: 'Min' };
  function buildCustom24hSchedule() {
    const h = Number(document.getElementById('as-custom-hour')?.value ?? 6);
    const m = Number(document.getElementById('as-custom-min')?.value ?? 0);
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    const checkedDays = Array.from(document.querySelectorAll('.as-custom-day:checked')).map((el) => Number(el.value));
    const days = checkedDays.length ? checkedDays : [1, 2, 3, 4, 5, 6, 0];
    const isAllDays = days.length === 7;
    const isWeekdays = days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d));
    const daysCron = isAllDays ? '*' : isWeekdays ? '1-5' : days.join(',');
    const daysLabel = isAllDays
      ? 'Setiap Hari'
      : isWeekdays
        ? 'Senin–Jumat'
        : days.map((d) => DAY_NAMES_ID[d]).join(', ');
    return {
      cronExpression: `${m} ${h} * * ${daysCron}`,
      scheduleLabel: `${daysLabel} pukul ${hh}:${mm} WIB`,
    };
  }

  function updateCustomSchedulePreview() {
    const prevEl = document.getElementById('as-custom-preview');
    if (!prevEl) return;
    const { scheduleLabel, cronExpression } = buildCustom24hSchedule();
    prevEl.textContent = `${scheduleLabel} (${cronExpression})`;
  }

  document.getElementById('as-cron')?.addEventListener('change', (e) => {
    const panel = document.getElementById('as-custom-panel');
    if (!panel) return;
    if (e.target.value === 'custom') {
      panel.classList.remove('hidden');
      updateCustomSchedulePreview();
    } else {
      panel.classList.add('hidden');
    }
  });

  document.getElementById('as-custom-hour')?.addEventListener('change', updateCustomSchedulePreview);
  document.getElementById('as-custom-min')?.addEventListener('change', updateCustomSchedulePreview);
  document.querySelectorAll('.as-custom-day').forEach((cb) => cb.addEventListener('change', updateCustomSchedulePreview));
  document.querySelectorAll('.as-day-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.dayPreset;
      const target = p === 'all' ? [1, 2, 3, 4, 5, 6, 0] : p === 'weekdays' ? [1, 2, 3, 4, 5] : [1, 3, 5];
      document.querySelectorAll('.as-custom-day').forEach((cb) => {
        cb.checked = target.includes(Number(cb.value));
      });
      updateCustomSchedulePreview();
    });
  });

  document.getElementById('auto-schedule-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawVal = document.getElementById('as-cron').value;
    let cronExpression = '';
    let scheduleLabel = '';
    if (rawVal === 'custom') {
      const custom = buildCustom24hSchedule();
      cronExpression = custom.cronExpression;
      scheduleLabel = custom.scheduleLabel;
    } else {
      [cronExpression, scheduleLabel] = rawVal.split('|');
    }
    await apiRequest('/api/campaigns/auto-schedules', {
      method: 'POST',
      body: {
        name: document.getElementById('as-name').value.trim(),
        pillar: document.getElementById('as-pillar').value,
        contentFormat: document.getElementById('as-format').value,
        cronExpression,
        scheduleLabel,
      },
    });
    document.getElementById('as-name').value = '';
    showToast(`Jadwal otomatis "${scheduleLabel}" ditambahkan (Wajib Approval sebelum posting)!`, 'success');
    loadAutoSchedules();
  });

  // Live API Diagnostics (Compact n8n chips + expandable details)
  document.getElementById('toggle-diag-drawer')?.addEventListener('click', () => {
    document.getElementById('live-diag-grid')?.classList.toggle('hidden');
  });

  async function loadLiveDiagnostics() {
    const bar = document.getElementById('live-diag-bar');
    const grid = document.getElementById('live-diag-grid');
    const pill = document.getElementById('diag-summary-pill');
    if (!bar || !grid) return;
    bar.innerHTML = `<span class="text-[11px] text-indigo-300 flex items-center gap-1.5"><span class="w-3 h-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></span> Menguji koneksi live seluruh API Key...</span>`;
    try {
      const diag = await apiRequest('/api/settings/live-diagnostics', { method: 'POST' });
      const allOk = diag.passedCount === diag.totalCount;
      if (pill) {
        pill.className = `px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
          allOk
            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
            : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
        }`;
        pill.textContent = `${diag.passedCount}/${diag.totalCount} API Aktif`;
      }

      bar.innerHTML = diag.results
        .map((r) => {
          const ok = Boolean(r.ok);
          const dur = r.durationMs >= 1000 ? `${(r.durationMs / 1000).toFixed(1)}s` : `${r.durationMs}ms`;
          return `
            <span title="${escapeHtml(ok ? r.detail : `Penyebab: ${r.cause || r.detail}`)}"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-help ${
                ok
                  ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-500/60 text-rose-200'
              }">
              <span class="w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-400' : 'bg-rose-500 animate-pulse'}"></span>
              <span>${escapeHtml(r.label)}</span>
              <span class="font-mono text-[10px] opacity-75">${dur}</span>
            </span>
          `;
        })
        .join('');

      grid.innerHTML = diag.results
        .map((r) => {
          const ok = Boolean(r.ok);
          const dur = r.durationMs >= 1000 ? `${(r.durationMs / 1000).toFixed(2)} dtk` : `${r.durationMs} ms`;
          return `
            <div class="p-2.5 rounded-xl border ${
              ok ? 'bg-emerald-950/25 border-emerald-500/35' : 'bg-rose-950/35 border-rose-500/60'
            } text-[11px]">
              <div class="flex items-center justify-between gap-2 font-bold ${ok ? 'text-emerald-200' : 'text-rose-200'}">
                <span class="truncate">${ok ? '✓' : '✕'} ${escapeHtml(r.label)}</span>
                <span class="font-mono text-[10px] opacity-80 shrink-0">${dur}</span>
              </div>
              <div class="text-[10.5px] mt-0.5 ${ok ? 'text-emerald-300/80' : 'text-rose-200/90'}">
                ${ok ? escapeHtml(r.detail) : `<strong>Penyebab:</strong> ${escapeHtml(r.cause || r.detail)}`}
              </div>
            </div>
          `;
        })
        .join('');
    } catch (err) {
      bar.innerHTML = `<span class="text-xs text-rose-300">Gagal memuat diagnostik: ${escapeHtml(err.message)}</span>`;
    }
  }

  document.getElementById('run-live-diag-btn')?.addEventListener('click', loadLiveDiagnostics);

  await Promise.all([loadLiveDiagnostics(), loadAutoSchedules(), loadCampaignQueue()]);
}

async function loadCampaignQueue() {
  const listEl = document.getElementById('campaign-queue-list');
  if (!listEl) return;

  const { campaigns } = await apiRequest(`/api/campaigns?status=${encodeURIComponent(activeStatusFilter)}`);

  // Render Top n8n-Style Workflow Node Graph & Distribution Map for the latest campaign
  const traceBox = document.getElementById('workflow-trace-box');
  if (traceBox) {
    const latest = campaigns[0];
    if (!latest) {
      traceBox.innerHTML = `<div class="text-xs text-slate-400 p-4 rounded-xl bg-[#0F1522]/90 border border-slate-800 text-center">Belum ada eksekusi workflow. Generate 1 konten di bawah untuk melihat node workflow n8n &amp; durasi tiap tahap.</div>`;
    } else {
      let logs = [];
      try { logs = JSON.parse(latest.workflow_logs_json || '[]'); } catch { logs = []; }
      const totalMs = logs.reduce((acc, l) => acc + (Number(l.durationMs) || 0), 0);
      const nodeIcons = ['radar', 'pen-tool', 'image', 'hard-drive', 'shield-check', 'send'];

      const nodesHtml = logs
        .map((l, idx) => {
          const st = l.status || 'success';
          const borderCls =
            st === 'success'
              ? 'border-emerald-500/70 bg-[#0F1B1A]'
              : st === 'failed'
                ? 'border-rose-500/80 bg-[#201016]'
                : 'border-amber-500/70 bg-[#1F1A0F]';
          const iconBg =
            st === 'success'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : st === 'failed'
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                : 'bg-amber-500/20 text-amber-300 border-amber-500/40';
          const badgeHtml =
            st === 'success'
              ? '<span class="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 font-black text-[11px] flex items-center justify-center shadow">✓</span>'
              : st === 'failed'
                ? '<span class="w-5 h-5 rounded-full bg-rose-500 text-white font-black text-[11px] flex items-center justify-center shadow animate-pulse">!</span>'
                : '<span class="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] flex items-center justify-center shadow">⏳</span>';
          const dur = Number(l.durationMs) >= 1000 ? `${(Number(l.durationMs) / 1000).toFixed(2)}s` : `${Number(l.durationMs) || 0}ms`;
          const lineColor = st === 'success' ? '#10B981' : st === 'failed' ? '#F43F5E' : '#F59E0B';
          const shortTitle = String(l.step || l.agent || `Node ${idx + 1}`).replace(/^\d+\.\s*/, '');

          const connector =
            idx < logs.length - 1
              ? `<div class="flex items-center shrink-0 w-9 -mx-0.5">
                  <svg viewBox="0 0 36 16" class="w-9 h-4 overflow-visible">
                    <line x1="0" y1="8" x2="28" y2="8" stroke="${lineColor}" stroke-width="2.2" class="${st === 'pending' ? 'anim-dash' : ''}" />
                    <polygon points="28,3 36,8 28,13" fill="${lineColor}" />
                  </svg>
                </div>`
              : '';

          return `
            <div class="flex items-center shrink-0">
              <button type="button" data-node-idx="${idx}" class="n8n-node text-left relative w-[184px] rounded-2xl border-2 ${borderCls} p-3.5 shadow-lg">
                <!-- Left/Right n8n Ports -->
                ${idx > 0 ? `<span class="absolute -left-2 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-slate-900 border-2 ${st === 'success' ? 'border-emerald-400' : st === 'failed' ? 'border-rose-400' : 'border-amber-400'}"></span>` : ''}
                <span class="absolute -right-2 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-slate-900 border-2 ${st === 'success' ? 'border-emerald-400' : st === 'failed' ? 'border-rose-400' : 'border-amber-400'}"></span>

                <!-- Top Row: Icon + Status Badge -->
                <div class="flex items-center justify-between mb-2.5">
                  <div class="w-8 h-8 rounded-xl border ${iconBg} flex items-center justify-center">
                    <i data-lucide="${nodeIcons[idx] || 'cpu'}" class="w-4 h-4"></i>
                  </div>
                  ${badgeHtml}
                </div>

                <!-- Node Label & Short Status -->
                <div class="text-xs font-bold text-white leading-tight truncate">${escapeHtml(shortTitle)}</div>
                <div class="text-[10.5px] text-slate-400 mt-1 line-clamp-2 min-h-[30px] leading-snug">${escapeHtml(l.cause ? `Gagal: ${l.cause}` : (l.detail || ''))}</div>

                <!-- Bottom Execution Pill -->
                <div class="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px]">
                  <span class="uppercase font-bold ${st === 'success' ? 'text-emerald-400' : st === 'failed' ? 'text-rose-400' : 'text-amber-300'}">${st === 'success' ? 'OK' : st === 'failed' ? 'ERROR' : 'WAIT'}</span>
                  <span class="font-mono text-slate-300 bg-black/35 px-1.5 py-0.5 rounded">${dur}</span>
                </div>
              </button>
              ${connector}
            </div>
          `;
        })
        .join('');

      // Branching Distribution Output Nodes
      const jobsNodesHtml = (latest.jobs || [])
        .map((j) => {
          const ok = j.status === 'published';
          const fail = j.status === 'failed';
          const cls = ok
            ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-200'
            : fail
              ? 'border-rose-500/80 bg-rose-950/45 text-rose-200'
              : 'border-amber-500/60 bg-amber-950/35 text-amber-200';
          return `
            <div class="px-3 py-2 rounded-xl border ${cls} text-[11px] font-bold flex items-center gap-2 whitespace-nowrap">
              <span>${ok ? '✅' : fail ? '❌' : '⏳'}</span>
              <span>${escapeHtml(j.platform.toUpperCase())}</span>
              <span class="text-[10px] font-normal opacity-80">(${escapeHtml(j.status)})</span>
            </div>
          `;
        })
        .join('');

      const firstProblemIdx = logs.findIndex((x) => x.status === 'failed');
      const defaultSelectedIdx = firstProblemIdx !== -1 ? firstProblemIdx : Math.max(0, logs.length - 1);

      traceBox.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-bold text-slate-200 truncate">
            Eksekusi Kampanye <span class="text-indigo-400 font-mono">#${latest.id}</span> — ${escapeHtml(latest.ai_title)}
          </div>
          <span class="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-[#111827] border border-slate-700 text-slate-300 shrink-0">
            ⏱ Total: ${totalMs >= 1000 ? `${(totalMs / 1000).toFixed(2)} dtk` : `${totalMs} ms`}
          </span>
        </div>

        <!-- Horizontal n8n Node Flow + Distribution Output Branch -->
        <div class="overflow-x-auto py-2">
          <div class="flex items-center min-w-max pr-2">
            ${nodesHtml}
            ${
              jobsNodesHtml
                ? `<div class="flex items-center shrink-0 w-9 -mx-0.5">
                    <svg viewBox="0 0 36 16" class="w-9 h-4 overflow-visible">
                      <line x1="0" y1="8" x2="28" y2="8" stroke="#6366F1" stroke-width="2.2" class="anim-dash" />
                      <polygon points="28,3 36,8 28,13" fill="#6366F1" />
                    </svg>
                  </div>
                  <div class="flex flex-col gap-2 pl-1">${jobsNodesHtml}</div>`
                : ''
            }
          </div>
        </div>

        <!-- n8n Node Inspector Footer Bar -->
        <div id="n8n-node-inspector" class="p-3.5 rounded-xl bg-[#0F1522] border border-slate-800 text-xs"></div>
      `;

      const inspector = document.getElementById('n8n-node-inspector');
      const selectNode = (idx) => {
        const l = logs[idx];
        if (!l || !inspector) return;
        traceBox.querySelectorAll('.n8n-node').forEach((n, i) => n.classList.toggle('n8n-selected', i === idx));
        const st = l.status || 'success';
        const dur = Number(l.durationMs) >= 1000 ? `${(Number(l.durationMs) / 1000).toFixed(2)} detik` : `${Number(l.durationMs) || 0} ms`;
        const badge =
          st === 'success'
            ? '<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">BERHASIL</span>'
            : st === 'failed'
              ? '<span class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold text-[10px]">GAGAL</span>'
              : '<span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-[10px]">MENUNGGU</span>';
        inspector.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
            <div class="flex items-center gap-2 font-bold text-white">
              ${badge}
              <span>Inspector Node: ${escapeHtml(l.step || l.agent)}</span>
            </div>
            <span class="font-mono text-[11px] text-slate-400">Durasi: ${dur}</span>
          </div>
          <p class="text-slate-300 leading-relaxed">${escapeHtml(l.detail || l.action || '')}</p>
          ${l.cause ? `<div class="mt-2 p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/50 text-rose-200 text-[11px]"><strong>Penyebab Kendala:</strong> ${escapeHtml(l.cause)}</div>` : ''}
        `;
      };

      traceBox.querySelectorAll('.n8n-node').forEach((btn) => {
        btn.addEventListener('click', () => selectNode(Number(btn.dataset.nodeIdx)));
      });
      selectNode(defaultSelectedIdx);
      if (window.lucide) window.lucide.createIcons();
    }
  }

  if (!campaigns.length) {
    listEl.innerHTML = `
      <div class="text-center py-12 rounded-xl border border-dashed border-slate-800 text-slate-400">
        <p class="text-sm font-medium text-slate-300">Belum ada kampanye pada filter ini</p>
        <p class="text-xs mt-1">Gunakan form Content Studio di atas atau CLI <code class="text-blue-400">node agent.js</code> untuk membuat konten baru.</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = campaigns
    .map((c) => {
      const badge = STATUS_BADGES[c.status] || STATUS_BADGES.draft;
      return `
        <div class="p-4 rounded-2xl bg-slate-950/75 border border-slate-800/90 flex flex-col lg:flex-row gap-4 hover:border-slate-700 transition">
          <div class="w-full lg:w-44 h-44 rounded-xl overflow-hidden bg-slate-900 border border-slate-800 shrink-0 relative group">
            ${
              c.image_url
                ? `<img src="${escapeHtml(c.image_url)}" alt="Nano Banana Visual" class="w-full h-full object-cover" />`
                : c.video_url
                  ? `<div class="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-indigo-950 to-slate-950 p-3 text-center gap-1.5">
                      <i data-lucide="clapperboard" class="w-8 h-8 text-indigo-400"></i>
                      <span class="text-xs font-bold text-indigo-200">Video Short 30s</span>
                      <span class="text-[10px] text-slate-400">9:16 MP4 Siap Upload</span>
                    </div>`
                  : `<div class="w-full h-full flex items-center justify-center text-xs text-slate-500">Tanpa Media</div>`
            }
            <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 text-[10px] font-semibold text-slate-200">${escapeHtml(c.content_format || c.aspect_ratio || '2:3')}</span>
            ${c.video_url ? `<span class="absolute top-2 right-2 px-2 py-0.5 rounded bg-indigo-600/90 text-[10px] font-bold text-white">🎬 30s</span>` : ''}
          </div>

          <div class="flex-1 min-w-0 flex flex-col justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-mono text-slate-500">#${c.id}</span>
                  <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.cls}">${badge.label}</span>
                  ${
                    c.revision_count > 0
                      ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">Revisi #${c.revision_count}</span>`
                      : ''
                  }
                </div>
                <span class="text-[11px] text-slate-500">${formatDateTime(c.created_at)}</span>
              </div>
              <!-- Mini Office Workflow Stepper -->
              <div class="flex flex-wrap items-center gap-1.5 text-[10px] mb-2">
                <span class="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-semibold">1. Nabil ✓</span>
                <span class="text-slate-600">→</span>
                <span class="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 font-semibold">2. Anjani ✓</span>
                <span class="text-slate-600">→</span>
                <span class="px-2 py-0.5 rounded ${c.status === 'published' || c.status === 'scheduled' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/20 text-amber-300'} font-semibold">3. Direktur Mukhsin ${c.status === 'published' || c.status === 'scheduled' ? '✓' : '⏳'}</span>
                <span class="text-slate-600">→</span>
                <span class="px-2 py-0.5 rounded ${c.status === 'published' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'} font-semibold">4. Sarah ${c.status === 'published' ? '✓' : 'Standby'}</span>
              </div>
              <h4 class="text-sm font-bold text-white leading-snug">${escapeHtml(c.ai_title)}</h4>
              ${
                c.director_feedback
                  ? `<p class="text-[11px] text-indigo-300 mt-1">💬 Feedback Terakhir Direktur: "${escapeHtml(c.director_feedback)}"</p>`
                  : ''
              }
              <p class="text-xs text-slate-400 mt-1 line-clamp-2">🎯 CTA: ${escapeHtml(c.cta_goal)}</p>

              <!-- Per-Platform Job Pills -->
              <div class="flex flex-wrap gap-1.5 mt-3">
                ${(c.jobs || [])
                  .map((j) => {
                    const jobColor =
                      j.status === 'published'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : j.status === 'scheduled'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                          : j.status === 'failed'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-slate-800/80 text-slate-300 border-slate-700';
                    return `<span class="text-[11px] px-2.5 py-1 rounded-lg border ${jobColor}">
                      <strong>${escapeHtml(j.platform.toUpperCase())}</strong> • ${escapeHtml(j.schedule_raw)} (${escapeHtml(j.status)})
                    </span>`;
                  })
                  .join('')}
              </div>
            </div>

            <!-- Action Buttons -->
            <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70">
              <button data-action="preview" data-id="${c.id}" class="campaign-action px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5">
                <i data-lucide="eye" class="w-3.5 h-3.5"></i> Pratinjau & Edit
              </button>
              ${
                c.status !== 'published'
                  ? `
                <button data-action="approve" data-id="${c.id}" class="campaign-action px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5">
                  <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i> Setujui &amp; Tugaskan Sarah
                </button>
                <button data-action="feedback" data-id="${c.id}" class="campaign-action px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5">
                  <i data-lucide="message-square-reply" class="w-3.5 h-3.5"></i> Feedback Revisi (Nabil/Anjani)
                </button>
                <button data-action="telegram" data-id="${c.id}" class="campaign-action px-3 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 text-xs font-medium flex items-center gap-1.5">
                  <i data-lucide="send" class="w-3.5 h-3.5"></i> Kirim Telegram
                </button>
                <button data-action="reject" data-id="${c.id}" class="campaign-action px-3 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 text-rose-300 border border-rose-500/30 text-xs font-medium flex items-center gap-1.5">
                  <i data-lucide="x-circle" class="w-3.5 h-3.5"></i> Tolak
                </button>
              `
                  : ''
              }
              <button data-action="delete" data-id="${c.id}" class="campaign-action ml-auto px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 text-xs">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  if (window.lucide) window.lucide.createIcons();

  listEl.querySelectorAll('.campaign-action').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      const action = btn.dataset.action;
      const campaign = campaigns.find((x) => x.id === id);

      try {
        if (action === 'preview') {
          openCampaignPreviewModal(campaign);
        } else if (action === 'feedback') {
          openDirectorFeedbackModal(campaign);
        } else if (action === 'approve') {
          const res = await apiRequest(`/api/campaigns/${id}/approve`, { method: 'POST' });
          showToast(`Disetujui Direktur Mukhsin! Sarah mengeksekusi publikasi: ${res.summaryLines.join(' | ')}`, 'success');
          await loadCampaignQueue();
          refreshSidebarIndicators();
        } else if (action === 'telegram') {
          const res = await apiRequest(`/api/campaigns/${id}/send-telegram`, { method: 'POST' });
          showToast(res.telegram?.sent ? 'Pratinjau terkirim ke Telegram!' : res.telegram?.message, res.telegram?.sent ? 'success' : 'warning');
          await loadCampaignQueue();
        } else if (action === 'regenerate') {
          showToast('Membuat ulang visual Nano Banana & teks AI...', 'info');
          await apiRequest(`/api/campaigns/${id}/regenerate`, { method: 'POST' });
          showToast(`Kampanye #${id} berhasil di-regenerate!`, 'success');
          await loadCampaignQueue();
        } else if (action === 'reject') {
          await apiRequest(`/api/campaigns/${id}/reject`, { method: 'POST', body: { reason: 'Ditolak dari Dashboard' } });
          showToast(`Kampanye #${id} ditolak.`, 'warning');
          await loadCampaignQueue();
          refreshSidebarIndicators();
        } else if (action === 'delete') {
          if (!confirm(`Hapus kampanye #${id} secara permanen?`)) return;
          await apiRequest(`/api/campaigns/${id}`, { method: 'DELETE' });
          showToast(`Kampanye #${id} dihapus.`, 'info');
          await loadCampaignQueue();
          refreshSidebarIndicators();
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function openDirectorFeedbackModal(c) {
  openModal(
    `Perintah Revisi Direktur Mukhsin — Kampanye #${c.id}`,
    `
      <form id="director-feedback-form" class="space-y-4">
        <div class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          <strong>Alur Otomatis Mini Office:</strong> Begitu Anda mengirim instruksi di bawah, karyawan AI yang ditunjuk akan <strong>langsung mengeksekusi perbaikan &amp; melakukan generate ulang otomatis</strong>, lalu mengembalikan hasilnya ke meja Anda untuk disetujui.
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-300 mb-1.5">Tujukan Instruksi Perbaikan ke Karyawan AI:</label>
          <select id="fb-target-agent" class="w-full px-3.5 py-2.5 rounded-xl matte-input text-xs text-white">
            <option value="anjani">Anjani (Revisi Copywriting, Artikel Majalah, Poster Infografis &amp; Video 30s)</option>
            <option value="nabil">Nabil (Revisi Riset Regulasi/Topik Viral → lalu otomatis diteruskan ke Anjani)</option>
            <option value="both">Nabil + Anjani (Riset Ulang Menyeluruh + Generate Ulang Media Kreatif)</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-300 mb-1.5">Catatan Feedback &amp; Arahan Revisi Direktur *</label>
          <textarea id="fb-text" rows="4" required placeholder="Contoh: Pertajam pembahasan tarif JKN iDRG & tekankan keunggulan PINTAR UC dalam mencegah defisit cashflow RSUD BLUD..." class="w-full px-3.5 py-2.5 rounded-xl matte-input text-xs text-white"></textarea>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="submit" id="fb-submit-btn" class="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-2">
            <i data-lucide="send" class="w-4 h-4"></i>
            <span>Kirim Perintah Revisi &amp; Auto-Regenerate</span>
          </button>
        </div>
      </form>
    `,
    (body) => {
      body.querySelector('#director-feedback-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = body.querySelector('#fb-submit-btn');
        btn.disabled = true;
        btn.innerHTML = `<span class="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></span> <span>Karyawan AI sedang merevisi &amp; generate ulang...</span>`;
        try {
          const res = await apiRequest(`/api/campaigns/${c.id}/feedback`, {
            method: 'POST',
            body: {
              targetAgent: body.querySelector('#fb-target-agent').value,
              feedback: body.querySelector('#fb-text').value.trim(),
            },
          });
          showToast(`Revisi #${res.revisionCount} selesai dikerjakan & siap ditinjau ulang oleh Direktur Mukhsin!`, 'success');
          closeModal();
          await loadCampaignQueue();
          refreshSidebarIndicators();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Kirim Perintah Revisi & Auto-Regenerate';
        }
      });
    }
  );
}

function openCampaignPreviewModal(c) {
  const jobsHtml = (c.jobs || [])
    .map(
      (j) => `
      <div class="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5" data-job-id="${j.id}">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold text-blue-400 uppercase">${escapeHtml(j.platform)}</span>
          <div class="flex items-center gap-2">
            <input type="text" class="edit-job-schedule px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 w-36" value="${escapeHtml(j.schedule_raw)}" />
            <span class="text-[11px] text-slate-400">Status: <strong>${escapeHtml(j.status)}</strong></span>
          </div>
        </div>
        <input type="text" class="edit-job-title w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-white" value="${escapeHtml(j.title || '')}" />
        <textarea rows="4" class="edit-job-caption w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200">${escapeHtml(j.caption || '')}</textarea>
      </div>
    `
    )
    .join('');

  openModal(
    `Pratinjau & Editor Kampanye #${c.id}`,
    `
      <div class="space-y-6">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div class="space-y-3">
            <div class="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
              <img src="${escapeHtml(c.image_url)}" alt="Poster Infografis AKAPRO" class="w-full h-auto object-cover" />
            </div>
            ${
              c.video_url
                ? `<div class="rounded-xl overflow-hidden border border-indigo-500/40 bg-slate-950 p-2 space-y-1.5">
                    <div class="text-[11px] font-bold text-indigo-300 flex items-center justify-between">
                      <span>🎬 Video Short 30 Detik (9:16 MP4)</span>
                      <a href="${escapeHtml(c.video_url)}" download class="text-emerald-400 hover:underline">Unduh MP4</a>
                    </div>
                    <video src="${escapeHtml(c.video_url)}" controls class="w-full rounded-lg max-h-72 bg-black"></video>
                  </div>`
                : ''
            }
          </div>
          <div class="md:col-span-2 space-y-3">
            <div>
              <label class="block text-xs text-slate-400 mb-1">Judul Utama AI</label>
              <input id="edit-campaign-title" type="text" value="${escapeHtml(c.ai_title)}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm font-semibold text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-400 mb-1">Call-to-Action (CTA)</label>
              <input id="edit-campaign-cta" type="text" value="${escapeHtml(c.cta_goal)}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200" />
            </div>
            <div class="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 text-xs text-sky-200">
              <strong>Human-in-the-Loop:</strong> Anda dapat mengedit caption atau jadwal per platform di bawah, simpan perubahan, lalu klik <em>Approve</em>.
            </div>
          </div>
        </div>

        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Konten & Jadwal Per Platform</h4>
          <div class="space-y-3" id="modal-jobs-editor">${jobsHtml}</div>
        </div>

        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Pratinjau Artikel SEO Website</h4>
          <div class="p-5 rounded-xl bg-slate-950 border border-slate-800 prose-article max-h-80 overflow-y-auto">
            ${c.ai_article_html || '<p>Tidak ada artikel.</p>'}
          </div>
        </div>

        <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button id="modal-save-edits" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Simpan Perubahan</button>
        </div>
      </div>
    `,
    (body) => {
      body.querySelector('#modal-save-edits').addEventListener('click', async () => {
        const jobs = [];
        body.querySelectorAll('#modal-jobs-editor [data-job-id]').forEach((el) => {
          jobs.push({
            id: Number(el.dataset.jobId),
            schedule_raw: el.querySelector('.edit-job-schedule').value.trim(),
            title: el.querySelector('.edit-job-title').value.trim(),
            caption: el.querySelector('.edit-job-caption').value.trim(),
          });
        });

        try {
          await apiRequest(`/api/campaigns/${c.id}`, {
            method: 'PUT',
            body: {
              aiTitle: body.querySelector('#edit-campaign-title').value.trim(),
              ctaGoal: body.querySelector('#edit-campaign-cta').value.trim(),
              jobs,
            },
          });
          showToast('Perubahan kampanye berhasil disimpan!', 'success');
          closeModal();
          await loadCampaignQueue();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

