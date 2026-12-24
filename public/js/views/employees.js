import { apiRequest, escapeHtml } from '../api.js';
import { navigateTo, showToast } from '../app.js';

export async function renderEmployees(container) {
  let cs = {};
  try {
    const data = await apiRequest('/api/analytics/overview');
    cs = data.connectionStatus || {};
  } catch {
    cs = {};
  }

  const nabilOnline = Boolean(cs.ai_agent?.connected);
  const anjaniOnline = Boolean(cs.anjani_creative?.connected || cs.nano_banana?.connected);
  const mukhsinOnline = Boolean(cs.telegram?.connected);
  const sarahOnline = Boolean(cs.upload_post?.connected || cs.website_cms?.connected);
  const hasanOnline = Boolean(cs.hasan_crm?.connected || cs.hasan_whatsapp?.connected);

  const staffList = [
    {
      id: 'nabil',
      step: '01',
      name: 'Nabil',
      role: 'AI Research & Regulatory Analyst',
      badge: 'Google Gemini API',
      accent: 'sky',
      online: nabilOnline,
      statusText: nabilOnline ? 'Gemini Aktif' : 'Mode Lokal (0 Token)',
      deskQuote: 'Sedang memantau regulasi Kemenkes, BPJS iDRG & isu viral RS...',
      jobdesc: [
        'Melakukan riset mendalam tentang permasalahan aktual manajemen rumah sakit (RSUD BLUD & RS Swasta) di Indonesia.',
        'Memantau update regulasi terbaru (Kemenkes RI, BPJS Kesehatan, Kemendagri BLUD, BPKP, KemenPAN-RB, PERSI).',
        'Menyaring topik paling hit & viral pada 6 pilar AKAPRO (Unit Cost, Remunerasi/Jaspel, Manajemen Risiko, Renstra, Komplain, Survei IKM).',
        'Menyusun brief riset lengkap dengan sitasi sumber resmi & mengirimkannya ke meja kerja Anjani.',
      ],
      output: 'Brief Riset Viral + Analisis Pasar + Sitasi Sumber Resmi',
    },
    {
      id: 'anjani',
      step: '02',
      name: 'Anjani',
      role: 'AI Creative Strategist & Media Producer',
      badge: 'Gemini / OpenRouter / ChatGPT + Nano Banana',
      accent: 'indigo',
      online: anjaniOnline,
      statusText: anjaniOnline ? 'LLM & Nano Banana Aktif' : 'Mode Kreatif Lokal',
      deskQuote: 'Meramu artikel majalah, Poster Infografis & Video Short 30s!',
      jobdesc: [
        'Menerima brief riset & regulasi dari Nabil lalu meramunya menjadi ide konten kreatif yang persuasif & on-brand.',
        'Menulis artikel majalah/koran profesional penuh warna untuk website www.akapro.id/#artikel dan caption khusus per media sosial.',
        'Menghasilkan Poster Infografis Komik AKAPRO (berlogo resmi & footer WA Mukhsin Hadi 085726112001) serta Video Short Edukasi 30 detik via Nano Banana.',
        'Menerima feedback revisi dari Direktur Mukhsin dan langsung melakukan perbaikan & generate ulang secara otomatis.',
      ],
      output: 'Poster Infografis PNG + Video Short 30s MP4 + Artikel Majalah',
    },
    {
      id: 'mukhsin',
      step: '03',
      name: 'Mukhsin Hadi',
      role: 'Direktur — Otorisasi & Pengarah Strategis',
      badge: 'Human-in-the-Loop • Dashboard & Telegram',
      accent: 'amber',
      online: mukhsinOnline,
      statusText: mukhsinOnline ? 'Telegram Bot Terhubung' : 'Approval via Dashboard',
      deskQuote: 'Meninjau kualitas konten sebelum dipublikasikan oleh Sarah.',
      jobdesc: [
        'Meninjau pratinjau lengkap Poster Infografis, Video Short 30 detik, Caption, dan Artikel Majalah di Dashboard maupun Telegram.',
        'Memberikan otorisasi SETUJUI (Approve) agar Sarah langsung mengeksekusi jadwal publikasi otomatis.',
        'Memberikan FEEDBACK REVISI spesifik ke Nabil dan/atau Anjani — otomatis memicu perbaikan & generate ulang langsung sesuai arahan.',
        'Memberikan keputusan TOLAK (Reject) bila materi belum sesuai arah strategis perusahaan.',
      ],
      output: 'Keputusan Approve / Feedback Revisi Otomatis / Reject',
    },
    {
      id: 'sarah',
      step: '04',
      name: 'Sarah',
      role: 'AI Distribution & Publishing Specialist',
      badge: 'Upload-Post • akapro.id/#artikel • Google Drive',
      accent: 'emerald',
      online: sarahOnline,
      statusText: sarahOnline ? 'Kanal Publikasi Aktif' : 'Mode Simulasi / Standby',
      deskQuote: 'Siap mempublikasikan ke YouTube Shorts, Reels, TikTok & akapro.id!',
      jobdesc: [
        'Menunggu lampu hijau (Approve) dari Direktur Mukhsin sebelum melakukan publikasi ke kanal mana pun.',
        'Mengunggah otomatis Poster Infografis & Video Short 30 detik ke YouTube Shorts, Instagram Reels, Facebook Reels, TikTok, X, LinkedIn, Threads, dll.',
        'Mempublikasikan artikel majalah secara otomatis ke halaman berita resmi https://www.akapro.id/#artikel.',
        'Menyimpan arsip file Poster & Video ke Google Drive dan mencatat statistik analitik riil ke Supabase Cloud.',
      ],
      output: 'Publikasi Omni-Channel Terjadwal + Laporan Analitik Riil',
    },
    {
      id: 'hasan',
      step: '05',
      name: 'Hasan',
      role: 'AI CRM, Analis Evaluasi & Auto Follow-Up',
      badge: 'Gemini / OpenRouter / ChatGPT + WhatsApp & Email Otomatis',
      accent: 'rose',
      online: hasanOnline,
      statusText: hasanOnline ? 'CRM & WA Otomatis Aktif' : 'Mode Follow-Up Lokal',
      deskQuote: 'Mencatat prospek, follow-up WA/Email & kirim masukan evaluasi ke Nabil!',
      jobdesc: [
        'Mencatat seluruh prospek masuk dari media sosial & website secara otomatis ke database CRM & Supabase Cloud.',
        'Melakukan tindak lanjut (Auto Follow-Up) secara otomatis via WhatsApp (nomor WA terintegrasi), Chat, dan Email.',
        'Menganalisis hasil reviu performa postingan, pola pertanyaan prospek & rasio konversi secara berkala.',
        'Memberikan masukan evaluasi strategis langsung kepada Nabil & Anjani agar riset dan ide konten berikutnya jauh lebih terfokus & berkonversi tinggi.',
      ],
      output: 'Prospek Ter-Follow-Up (WA/Chat/Email) + Masukan Evaluasi ke Nabil',
    },
  ];

  container.innerHTML = `
    <div class="space-y-6">
      <!-- 1. INTERACTIVE CARTOON E-OFFICE FLOOR SCENE -->
      <div class="matte-card p-5 lg:p-6 overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">Live E-Office Studio</span>
              <span class="text-xs text-slate-400">PT. Akademi Profesional Indonesia (AKAPRO)</span>
            </div>
            <h3 class="font-display text-base lg:text-lg font-bold text-white mt-1">Ruang Kerja Virtual E-Office — Tim Pegawai AI</h3>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button id="sim-normal-flow" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition">
              <i data-lucide="play" class="w-3.5 h-3.5"></i>
              <span>Simulasi Alur Kerja</span>
            </button>
            <button id="sim-feedback-flow" class="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 transition">
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
              <span>Simulasi Revisi Direktur</span>
            </button>
          </div>
        </div>

        <!-- Live Simulation Status Banner -->
        <div id="eoffice-sim-banner" class="mb-4 px-4 py-2.5 rounded-xl bg-[#0B0F17] border border-slate-800 text-xs text-slate-300 flex items-center gap-2.5">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
          <span id="eoffice-sim-text"><strong>Status E-Office:</strong> Seluruh pegawai AI siap di meja kerja masing-masing. Klik <em>Simulasi Alur Kerja</em> untuk melihat perpindahan tugas Nabil → Anjani → Direktur Mukhsin → Sarah.</span>
        </div>

        <!-- Stylized Animated Cartoon E-Office SVG (5 Desks Closed-Loop) -->
        <div class="w-full overflow-x-auto pb-2">
          <svg viewBox="0 0 1440 445" class="w-full min-w-[980px] h-auto rounded-2xl border border-slate-800 bg-[#0B1120]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="officeWall" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#131C31" />
                <stop offset="100%" stop-color="#0D1424" />
              </linearGradient>
              <linearGradient id="officeFloor" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#172033" />
                <stop offset="100%" stop-color="#0F172A" />
              </linearGradient>
              <linearGradient id="deskTop" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#334155" />
                <stop offset="100%" stop-color="#1E293B" />
              </linearGradient>
              <marker id="arrowBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8" />
              </marker>
              <marker id="arrowIndigo" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#818CF8" />
              </marker>
              <marker id="arrowGreen" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#34D399" />
              </marker>
              <marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#FBBF24" />
              </marker>
              <marker id="arrowRose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#FB7185" />
              </marker>
            </defs>

            <!-- Studio Wall & Floor -->
            <rect x="0" y="0" width="1440" height="250" fill="url(#officeWall)" />
            <rect x="0" y="250" width="1440" height="195" fill="url(#officeFloor)" />
            <line x1="0" y1="250" x2="1440" y2="250" stroke="#25324B" stroke-width="2" />

            <!-- Center Wall Sign -->
            <rect x="420" y="16" width="600" height="52" rx="14" fill="#182238" stroke="#3B4D71" stroke-width="2" />
            <text x="720" y="39" text-anchor="middle" font-family="Plus Jakarta Sans, Segoe UI, sans-serif" font-size="15" font-weight="800" fill="#E2E8F0" letter-spacing="2">E-OFFICE • PT. AKADEMI PROFESIONAL INDONESIA</text>
            <text x="720" y="57" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="11" font-weight="600" fill="#818CF8">NABIL → ANJANI → DIREKTUR MUKHSIN → SARAH → HASAN (EVALUASI &amp; WA OTOMATIS)</text>

            <!-- Connectors between 5 Desks -->
            <path d="M 252 215 C 266 190, 282 190, 296 215" fill="none" stroke="#38BDF8" stroke-width="3" class="anim-dash" marker-end="url(#arrowBlue)" />
            <path d="M 532 215 C 546 190, 562 190, 576 215" fill="none" stroke="#818CF8" stroke-width="3" class="anim-dash" marker-end="url(#arrowIndigo)" />
            <path d="M 812 215 C 826 190, 842 190, 856 215" fill="none" stroke="#34D399" stroke-width="3" class="anim-dash" marker-end="url(#arrowGreen)" />
            <path d="M 1092 215 C 1106 190, 1122 190, 1136 215" fill="none" stroke="#FB7185" stroke-width="3" class="anim-dash" marker-end="url(#arrowRose)" />

            <!-- Feedback Revision Loop: Direktur Mukhsin -> Anjani -->
            <path d="M 696 120 C 696 86, 416 86, 416 120" fill="none" stroke="#FBBF24" stroke-width="2.5" class="anim-dash-rev" marker-end="url(#arrowAmber)" />
            <rect x="492" y="84" width="132" height="22" rx="11" fill="#451A03" stroke="#F59E0B" stroke-width="1.5" />
            <text x="558" y="99" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#FDE68A">↺ Revisi Direktur</text>

            <!-- Closed-Loop Strategic Evaluation: Hasan -> Nabil -->
            <path d="M 1296 362 C 1296 426, 136 426, 136 362" fill="none" stroke="#FB7185" stroke-width="2.5" class="anim-dash-rev" marker-end="url(#arrowRose)" />
            <rect x="520" y="408" width="400" height="24" rx="12" fill="#4C0519" stroke="#FB7185" stroke-width="1.5" />
            <text x="720" y="424" text-anchor="middle" font-family="Inter, sans-serif" font-size="10.5" font-weight="700" fill="#FECDD3">↺ Masukan Evaluasi Strategis Hasan → Riset Nabil Berikutnya</text>

            <!-- DESK 1: NABIL (x offset 0) -->
            <g id="desk-nabil" class="cursor-pointer" transform="translate(24,0)">
              <g class="anim-float">
                <rect x="20" y="118" width="184" height="32" rx="11" fill="#0C4A6E" stroke="#38BDF8" stroke-width="1.5" />
                <text x="112" y="138" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#E0F2FE">🔍 Riset Regulasi RS</text>
              </g>
              <rect x="78" y="196" width="66" height="62" rx="16" fill="#1E293B" stroke="#38BDF8" stroke-width="2" />
              <g class="anim-bob-1">
                <path d="M 72 270 C 72 232, 150 232, 150 270 Z" fill="#0284C7" />
                <polygon points="111,238 102,268 120,268" fill="#E0F2FE" />
                <rect x="105" y="220" width="12" height="16" rx="4" fill="#FDBA74" />
                <circle cx="111" cy="198" r="23" fill="#FED7AA" />
                <path d="M 88 194 C 89 170, 133 170, 134 194 C 124 184, 98 184, 88 194 Z" fill="#1E293B" />
                <rect x="96" y="193" width="12" height="9" rx="3" fill="none" stroke="#0F172A" stroke-width="2" />
                <rect x="114" y="193" width="12" height="9" rx="3" fill="none" stroke="#0F172A" stroke-width="2" />
                <line x1="108" y1="197" x2="114" y2="197" stroke="#0F172A" stroke-width="2" />
                <circle cx="102" cy="197.5" r="2" fill="#0F172A" />
                <circle cx="120" cy="197.5" r="2" fill="#0F172A" />
                <path d="M 105 209 Q 111 214 117 209" fill="none" stroke="#9A3412" stroke-width="2" stroke-linecap="round" />
              </g>
              <rect x="12" y="268" width="200" height="18" rx="6" fill="url(#deskTop)" stroke="#475569" stroke-width="1.5" />
              <rect x="24" y="286" width="12" height="70" rx="3" fill="#1E293B" />
              <rect x="188" y="286" width="12" height="70" rx="3" fill="#1E293B" />
              <rect x="66" y="232" width="68" height="36" rx="5" fill="#0F172A" stroke="#38BDF8" stroke-width="2" class="anim-screen" />
              <text x="100" y="254" text-anchor="middle" font-family="monospace" font-size="10" font-weight="700" fill="#38BDF8">GEMINI</text>
              <rect x="34" y="300" width="156" height="50" rx="10" fill="#0F172A" stroke="#38BDF8" stroke-width="1.5" />
              <text x="112" y="321" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="800" fill="#FFFFFF">1. NABIL</text>
              <text x="112" y="339" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="600" fill="#38BDF8">AI Riset &amp; Regulasi</text>
            </g>

            <!-- DESK 2: ANJANI (x offset 280) -->
            <g id="desk-anjani" class="cursor-pointer" transform="translate(304,0)">
              <g class="anim-float">
                <rect x="14" y="118" width="196" height="32" rx="11" fill="#312E81" stroke="#818CF8" stroke-width="1.5" />
                <text x="112" y="138" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#E0E7FF">🎨 Poster &amp; Video 30s</text>
              </g>
              <rect x="78" y="196" width="66" height="62" rx="16" fill="#1E293B" stroke="#818CF8" stroke-width="2" />
              <g class="anim-bob-2">
                <path d="M 72 270 C 72 232, 150 232, 150 270 Z" fill="#4F46E5" />
                <path d="M 84 196 C 84 168, 138 168, 138 196 L 142 238 C 126 248, 96 248, 80 238 Z" fill="#A78BFA" />
                <circle cx="111" cy="200" r="19" fill="#FED7AA" />
                <circle cx="104" cy="198" r="2.2" fill="#0F172A" />
                <circle cx="118" cy="198" r="2.2" fill="#0F172A" />
                <path d="M 105 208 Q 111 213 117 208" fill="none" stroke="#9A3412" stroke-width="2" stroke-linecap="round" />
              </g>
              <rect x="12" y="268" width="200" height="18" rx="6" fill="url(#deskTop)" stroke="#475569" stroke-width="1.5" />
              <rect x="24" y="286" width="12" height="70" rx="3" fill="#1E293B" />
              <rect x="188" y="286" width="12" height="70" rx="3" fill="#1E293B" />
              <rect x="62" y="230" width="84" height="38" rx="5" fill="#0F172A" stroke="#818CF8" stroke-width="2" class="anim-screen" />
              <text x="104" y="253" text-anchor="middle" font-family="monospace" font-size="9" font-weight="700" fill="#A5B4FC">NANO BANANA</text>
              <rect x="34" y="300" width="156" height="50" rx="10" fill="#0F172A" stroke="#818CF8" stroke-width="1.5" />
              <text x="112" y="321" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="800" fill="#FFFFFF">2. ANJANI</text>
              <text x="112" y="339" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="600" fill="#A5B4FC">AI Kreatif &amp; Media</text>
            </g>

            <!-- DESK 3: DIREKTUR MUKHSIN (x offset 584) -->
            <g id="desk-mukhsin" class="cursor-pointer" transform="translate(584,0)">
              <g class="anim-float">
                <rect x="14" y="118" width="196" height="32" rx="11" fill="#451A03" stroke="#FBBF24" stroke-width="1.5" />
                <text x="112" y="138" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#FEF3C7">⭐ Approve • Revisi</text>
              </g>
              <rect x="74" y="188" width="74" height="72" rx="18" fill="#1E293B" stroke="#F59E0B" stroke-width="2.5" />
              <g class="anim-bob-3">
                <path d="M 68 270 C 68 228, 154 228, 154 270 Z" fill="#0F172A" stroke="#334155" stroke-width="1.5" />
                <polygon points="111,236 103,268 119,268" fill="#FFFFFF" />
                <polygon points="111,238 108,262 111,268 114,262" fill="#F59E0B" />
                <rect x="105" y="218" width="12" height="16" rx="4" fill="#FDBA74" />
                <circle cx="111" cy="196" r="23" fill="#FED7AA" />
                <path d="M 88 192 C 89 168, 133 168, 134 192 C 123 182, 99 182, 88 192 Z" fill="#0F172A" />
                <circle cx="103" cy="196" r="2.3" fill="#0F172A" />
                <circle cx="119" cy="196" r="2.3" fill="#0F172A" />
                <path d="M 104 207 Q 111 213 118 207" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round" />
              </g>
              <rect x="10" y="268" width="204" height="20" rx="6" fill="#451A03" stroke="#F59E0B" stroke-width="1.5" />
              <rect x="22" y="288" width="14" height="68" rx="3" fill="#292524" />
              <rect x="188" y="288" width="14" height="68" rx="3" fill="#292524" />
              <rect x="68" y="232" width="76" height="36" rx="5" fill="#0F172A" stroke="#FBBF24" stroke-width="2" class="anim-screen" />
              <text x="106" y="254" text-anchor="middle" font-family="monospace" font-size="9.5" font-weight="700" fill="#FDE047">OTORISASI</text>
              <rect x="28" y="300" width="168" height="50" rx="10" fill="#0F172A" stroke="#F59E0B" stroke-width="2" />
              <text x="112" y="321" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="800" fill="#FDE047">3. MUKHSIN HADI</text>
              <text x="112" y="339" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="600" fill="#FBBF24">Direktur (Approver)</text>
            </g>

            <!-- DESK 4: SARAH (x offset 864) -->
            <g id="desk-sarah" class="cursor-pointer" transform="translate(864,0)">
              <g class="anim-float">
                <rect x="14" y="118" width="196" height="32" rx="11" fill="#064E3B" stroke="#34D399" stroke-width="1.5" />
                <text x="112" y="138" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#D1FAE5">🚀 Auto-Post Medsos</text>
              </g>
              <rect x="78" y="196" width="66" height="62" rx="16" fill="#1E293B" stroke="#34D399" stroke-width="2" />
              <g class="anim-bob-4">
                <path d="M 72 270 C 72 232, 150 232, 150 270 Z" fill="#059669" />
                <path d="M 84 196 C 84 168, 138 168, 138 196 L 142 238 C 126 248, 96 248, 80 238 Z" fill="#10B981" />
                <circle cx="111" cy="200" r="19" fill="#FED7AA" />
                <circle cx="104" cy="198" r="2.2" fill="#0F172A" />
                <circle cx="118" cy="198" r="2.2" fill="#0F172A" />
                <path d="M 105 208 Q 111 213 117 208" fill="none" stroke="#9A3412" stroke-width="2" stroke-linecap="round" />
              </g>
              <rect x="12" y="268" width="200" height="18" rx="6" fill="url(#deskTop)" stroke="#475569" stroke-width="1.5" />
              <rect x="24" y="286" width="12" height="70" rx="3" fill="#1E293B" />
              <rect x="188" y="286" width="12" height="70" rx="3" fill="#1E293B" />
              <rect x="62" y="230" width="84" height="38" rx="5" fill="#0F172A" stroke="#34D399" stroke-width="2" class="anim-screen" />
              <text x="104" y="253" text-anchor="middle" font-family="monospace" font-size="9" font-weight="700" fill="#6EE7B7">UPLOAD-POST</text>
              <rect x="34" y="300" width="156" height="50" rx="10" fill="#0F172A" stroke="#34D399" stroke-width="1.5" />
              <text x="112" y="321" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="800" fill="#FFFFFF">4. SARAH</text>
              <text x="112" y="339" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="600" fill="#6EE7B7">AI Distribusi &amp; Post</text>
            </g>

            <!-- DESK 5: HASAN (CRM, EVALUASI & WA OTOMATIS) (x offset 1144) -->
            <g id="desk-hasan" class="cursor-pointer" transform="translate(1144,0)">
              <g class="anim-float">
                <rect x="14" y="118" width="196" height="32" rx="11" fill="#4C0519" stroke="#FB7185" stroke-width="1.5" />
                <text x="112" y="138" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#FFE4E6">💬 CRM, WA &amp; Evaluasi</text>
              </g>
              <rect x="78" y="196" width="66" height="62" rx="16" fill="#1E293B" stroke="#FB7185" stroke-width="2" />
              <g class="anim-bob-1">
                <path d="M 72 270 C 72 232, 150 232, 150 270 Z" fill="#BE123C" />
                <polygon points="111,238 102,268 120,268" fill="#FFE4E6" />
                <rect x="105" y="220" width="12" height="16" rx="4" fill="#FDBA74" />
                <circle cx="111" cy="198" r="23" fill="#FED7AA" />
                <path d="M 88 194 C 89 170, 133 170, 134 194 C 124 184, 98 184, 88 194 Z" fill="#0F172A" />
                <circle cx="103" cy="198" r="2.2" fill="#0F172A" />
                <circle cx="119" cy="198" r="2.2" fill="#0F172A" />
                <path d="M 105 209 Q 111 214 117 209" fill="none" stroke="#9A3412" stroke-width="2" stroke-linecap="round" />
              </g>
              <rect x="12" y="268" width="200" height="18" rx="6" fill="url(#deskTop)" stroke="#475569" stroke-width="1.5" />
              <rect x="24" y="286" width="12" height="70" rx="3" fill="#1E293B" />
              <rect x="188" y="286" width="12" height="70" rx="3" fill="#1E293B" />
              <rect x="62" y="230" width="84" height="38" rx="5" fill="#0F172A" stroke="#FB7185" stroke-width="2" class="anim-screen" />
              <text x="104" y="253" text-anchor="middle" font-family="monospace" font-size="9" font-weight="700" fill="#FDA4AF">CRM • WA</text>
              <rect x="34" y="300" width="156" height="50" rx="10" fill="#0F172A" stroke="#FB7185" stroke-width="1.5" />
              <text x="112" y="321" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5" font-weight="800" fill="#FFFFFF">5. HASAN</text>
              <text x="112" y="339" text-anchor="middle" font-family="Inter, sans-serif" font-size="10" font-weight="600" fill="#FDA4AF">AI CRM &amp; Evaluasi</text>
            </g>
          </svg>
        </div>
      </div>

      <!-- 2. DAFTAR PEGAWAI AI & JOBDESC LENGKAP -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        ${staffList
          .map((s) => {
            const borderMap = {
              sky: 'border-sky-500/30',
              indigo: 'border-indigo-500/30',
              amber: 'border-amber-500/40',
              emerald: 'border-emerald-500/30',
              rose: 'border-rose-500/35',
            };
            const pillMap = {
              sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
              indigo: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
              amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
              emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
              rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
            };
            return `
            <div class="matte-card p-5 border ${borderMap[s.accent]} flex flex-col justify-between gap-4">
              <div class="space-y-3">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div class="flex items-center gap-3">
                    <div class="w-11 h-11 rounded-xl ${pillMap[s.accent]} border flex items-center justify-center font-display font-extrabold text-base">${s.step}</div>
                    <div>
                      <h4 class="font-display text-base font-bold text-white">${escapeHtml(s.name)}</h4>
                      <div class="text-xs text-slate-400 font-medium">${escapeHtml(s.role)}</div>
                    </div>
                  </div>
                  <span class="px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                    s.online
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }">● ${escapeHtml(s.statusText)}</span>
                </div>

                <div class="flex flex-wrap items-center gap-2 text-[11px]">
                  <span class="px-2.5 py-1 rounded-lg border ${pillMap[s.accent]} font-semibold">${escapeHtml(s.badge)}</span>
                </div>

                <div>
                  <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Tugas Pokok (Job Description):</div>
                  <ul class="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                    ${s.jobdesc.map((j) => `<li>${escapeHtml(j)}</li>`).join('')}
                  </ul>
                </div>
              </div>

              <div class="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] text-slate-400"><strong class="text-slate-200">Output:</strong> ${escapeHtml(s.output)}</span>
                <div class="flex gap-2">
                  <button data-go="studio" class="emp-nav-btn px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold">Buka Meja Kerja</button>
                  <button data-go="settings" class="emp-nav-btn px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-[11px] font-semibold">Atur API</button>
                </div>
              </div>
            </div>
          `;
          })
          .join('')}
      </div>
    </div>
  `;

  if (window.lucide) window.lucide.createIcons();

  // Interactive E-Office Workflow Simulator
  const simText = document.getElementById('eoffice-sim-text');
  const desks = {
    nabil: document.getElementById('desk-nabil'),
    anjani: document.getElementById('desk-anjani'),
    mukhsin: document.getElementById('desk-mukhsin'),
    sarah: document.getElementById('desk-sarah'),
    hasan: document.getElementById('desk-hasan'),
  };

  function highlightDesk(key, message) {
    Object.values(desks).forEach((el) => el?.classList.remove('desk-active-ring'));
    if (key && desks[key]) desks[key].classList.add('desk-active-ring');
    if (simText) simText.innerHTML = message;
  }

  let simTimers = [];
  function clearTimers() {
    simTimers.forEach((t) => clearTimeout(t));
    simTimers = [];
  }

  document.getElementById('sim-normal-flow').addEventListener('click', () => {
    clearTimers();
    const steps = [
      { key: 'nabil', msg: '<strong>Tahap 1 — Nabil (Gemini):</strong> Meriset update regulasi iDRG/KRIS Kemenkes & isu viral perumahsakitan, lalu mengirim brief ke Anjani...' },
      { key: 'anjani', msg: '<strong>Tahap 2 — Anjani (Multi-LLM + Nano Banana):</strong> Meramu artikel majalah, Poster Infografis & Video Short 30 detik, lalu mengirim ke meja Direktur Mukhsin...' },
      { key: 'mukhsin', msg: '<strong>Tahap 3 — Direktur Mukhsin:</strong> Meninjau pratinjau di Dashboard & Telegram, lalu menekan tombol <strong>✅ Setujui &amp; Tugaskan Sarah</strong>!' },
      { key: 'sarah', msg: '<strong>Tahap 4 — Sarah (Upload-Post &amp; akapro.id):</strong> Otomatis mengunggah Poster, Video Short 30s &amp; Artikel ke YouTube Shorts, Reels, TikTok, Medsos &amp; www.akapro.id/#artikel!' },
      { key: 'hasan', msg: '<strong>Tahap 5 — Hasan (CRM, Evaluasi &amp; WA Otomatis):</strong> Mencatat prospek masuk, melakukan auto follow-up via WhatsApp/Chat/Email, lalu mengirim <strong>masukan evaluasi strategis kembali ke Nabil</strong>!' },
    ];
    steps.forEach((st, idx) => {
      simTimers.push(setTimeout(() => highlightDesk(st.key, st.msg), idx * 1800));
    });
  });

  document.getElementById('sim-feedback-flow').addEventListener('click', () => {
    clearTimers();
    const steps = [
      { key: 'mukhsin', msg: '<strong>Feedback Direktur Mukhsin:</strong> Mengirim catatan revisi: <em>"Pertajam dampak iDRG pada cashflow RSUD &amp; tonjolkan PINTAR UC!"</em>' },
      { key: 'nabil', msg: '<strong>Revisi Otomatis — Nabil:</strong> Langsung memperbarui data riset &amp; sitasi regulasi sesuai arahan Direktur Mukhsin...' },
      { key: 'anjani', msg: '<strong>Revisi Otomatis — Anjani + Nano Banana:</strong> Langsung melakukan generate ulang Poster Infografis, Video 30s &amp; Artikel (Revisi #1)...' },
      { key: 'mukhsin', msg: '<strong>Kembali ke Meja Direktur Mukhsin:</strong> Hasil Revisi #1 siap ditinjau ulang &amp; disetujui untuk diposting oleh Sarah!' },
    ];
    steps.forEach((st, idx) => {
      simTimers.push(setTimeout(() => highlightDesk(st.key, st.msg), idx * 1800));
    });
  });

  // Click any desk in cartoon E-Office
  Object.entries(desks).forEach(([key, el]) => {
    el?.addEventListener('click', () => {
      const s = staffList.find((x) => x.id === key);
      if (s) {
        highlightDesk(key, `<strong>${escapeHtml(s.name)} (${escapeHtml(s.role)}):</strong> "${escapeHtml(s.deskQuote)}"`);
        showToast(`${s.name} — ${s.role}`, 'info');
      }
    });
  });

  container.querySelectorAll('.emp-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.go, { pushUrl: true }));
  });
}

