import { apiRequest, escapeHtml, formatNumber, formatDateTime } from '../api.js';
import { navigateTo } from '../app.js';

let trendChartInstance = null;
let platformChartInstance = null;
let overviewRefreshTimer = null;

export async function renderOverview(container) {
  if (overviewRefreshTimer) {
    clearInterval(overviewRefreshTimer);
    overviewRefreshTimer = null;
  }

  const data = await apiRequest('/api/analytics/overview');
  const { kpis, byPlatform, dailyTrends, recentLogs, connectionStatus, serverTimestamp } = data;
  const lastSyncStr = serverTimestamp
    ? new Date(serverTimestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : new Date().toLocaleTimeString('id-ID');

  const connItems = [
    { key: 'supabase', name: 'Supabase Cloud (Analytics & CRM)', ...(connectionStatus?.supabase || {}) },
    { key: 'google_drive', name: 'Google Drive (Poster & Video)', ...(connectionStatus?.google_drive || {}) },
    { key: 'ai_agent', name: 'AI Agent (Google Gemini)', ...(connectionStatus?.ai_agent || {}) },
    { key: 'upload_post', name: 'Upload-Post (Media Sosial)', ...(connectionStatus?.upload_post || {}) },
    { key: 'telegram', name: 'Telegram Bot Approval', ...(connectionStatus?.telegram || {}) },
    { key: 'website_cms', name: 'Website akapro.id/#artikel', ...(connectionStatus?.website_cms || {}) },
  ];

  const cards = [
    { label: 'Total Post Terpublikasi', value: formatNumber(kpis.totalPosts), sub: `${kpis.scheduledJobs} terjadwal • ${kpis.pendingApprovals} tunggu approval`, icon: 'send', accent: 'text-blue-400 bg-blue-500/15' },
    { label: 'Impressions / Reach', value: formatNumber(kpis.impressions), sub: 'Akumulasi lintas platform', icon: 'eye', accent: 'text-indigo-400 bg-indigo-500/15' },
    { label: 'Engagement Rate', value: `${kpis.engagementRate}%`, sub: `${formatNumber(kpis.engagements)} total interaksi`, icon: 'heart', accent: 'text-pink-400 bg-pink-500/15' },
    { label: 'Total Klik CTA', value: formatNumber(kpis.ctaClicks), sub: 'Traffic menuju website / WA', icon: 'mouse-pointer-click', accent: 'text-cyan-400 bg-cyan-500/15' },
    { label: 'Prospek Baru / Total', value: `${formatNumber(kpis.newLeads)} / ${formatNumber(kpis.totalLeads)}`, sub: `${kpis.closedLeads} prospek Closed`, icon: 'user-plus', accent: 'text-emerald-400 bg-emerald-500/15' },
    { label: 'Rasio Konversi', value: `${kpis.conversionRate}%`, sub: 'Dari prospek ke konversi', icon: 'trending-up', accent: 'text-amber-400 bg-amber-500/15' },
  ];

  container.innerHTML = `
    <div class="space-y-6">
      <!-- Real-Time Live Sync Bar -->
      <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-slate-900/80 border border-emerald-500/30">
        <div class="flex items-center gap-2.5 text-xs">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]"></span>
          <span class="font-bold text-emerald-300">LIVE REALTIME • 100% DATA RIIL</span>
          <span class="text-slate-400 hidden sm:inline">• Sinkronisasi otomatis setiap 15 detik (Pembaruan terakhir: <strong class="text-slate-200">${escapeHtml(lastSyncStr)}</strong>)</span>
        </div>
        <div class="flex items-center gap-2">
          <button id="overview-sync-social-btn" class="px-3 py-1.5 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/40 text-xs font-semibold flex items-center gap-1.5 transition">
            <i data-lucide="activity" class="w-3.5 h-3.5"></i> Sinkron Statistik Medsos
          </button>
          <button id="overview-eval-btn" class="px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 text-amber-200 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 transition">
            <i data-lucide="award" class="w-3.5 h-3.5"></i> Evaluasi &amp; Panduan IG Pro
          </button>
          <button id="overview-refresh-btn" class="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold flex items-center gap-1.5 transition">
            <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Refresh Realtime
          </button>
        </div>
      </div>

      <!-- Panel Hasil Evaluasi Profesional & Live Social Stats (muncul saat diklik) -->
      <div id="overview-eval-panel" class="hidden glass-card p-5 border border-indigo-500/40 space-y-4"></div>

      <!-- Red / Green API Connection Health Banner (6 Integrations) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        ${connItems
          .map((item) => {
            const ok = Boolean(item.connected);
            return `
            <div class="p-4 rounded-2xl border ${
              ok
                ? 'bg-emerald-950/40 border-emerald-500/50'
                : 'bg-rose-950/45 border-rose-500/60'
            } flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0 ${ok ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-rose-500 animate-pulse shadow-[0_0_8px_#f43f5e]'}"></span>
                  <span class="text-xs font-bold ${ok ? 'text-emerald-200' : 'text-rose-200'} truncate">${escapeHtml(item.name)}</span>
                </div>
                <p class="text-[11px] ${ok ? 'text-emerald-300/80' : 'text-rose-300/90'} mt-1 truncate">${escapeHtml(item.detail || '')}</p>
              </div>
              <button class="goto-settings-btn shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase border ${
                ok
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400'
              }">${ok ? 'TERKONEKSI' : 'PASANG API'}</button>
            </div>
          `;
          })
          .join('')}
      </div>

      <!-- KPI Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        ${cards
          .map(
            (c) => `
          <div class="glass-card p-4 flex flex-col justify-between">
            <div class="flex items-center justify-between mb-3">
              <span class="text-xs font-medium text-slate-400">${c.label}</span>
              <div class="w-8 h-8 rounded-lg ${c.accent} flex items-center justify-center">
                <i data-lucide="${c.icon}" class="w-4 h-4"></i>
              </div>
            </div>
            <div>
              <div class="text-2xl font-bold text-white tracking-tight">${c.value}</div>
              <div class="text-[11px] text-slate-400 mt-1">${c.sub}</div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>

      <!-- Charts Row -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="glass-card p-5 lg:col-span-2">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h3 class="text-sm font-bold text-white">Tren Performa 14 Hari Terakhir</h3>
              <p class="text-xs text-slate-400">Impressions, Engagement, dan Klik CTA harian</p>
            </div>
          </div>
          <div class="h-72">
            <canvas id="trend-chart"></canvas>
          </div>
        </div>

        <div class="glass-card p-5">
          <div class="mb-4">
            <h3 class="text-sm font-bold text-white">Performa Per Platform</h3>
            <p class="text-xs text-slate-400">Distribusi Impressions & Prospek</p>
          </div>
          <div class="h-72">
            <canvas id="platform-chart"></canvas>
          </div>
        </div>
      </div>

      <!-- Platform Breakdown Table & Activity Feed -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="glass-card p-5 lg:col-span-2 overflow-hidden">
          <h3 class="text-sm font-bold text-white mb-4">Statistik Lengkap Per Platform</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="border-b border-slate-800 text-slate-400">
                  <th class="pb-3 font-semibold">Platform</th>
                  <th class="pb-3 font-semibold text-right">Post</th>
                  <th class="pb-3 font-semibold text-right">Impressions</th>
                  <th class="pb-3 font-semibold text-right">Eng. Rate</th>
                  <th class="pb-3 font-semibold text-right">Klik CTA</th>
                  <th class="pb-3 font-semibold text-right">Prospek</th>
                  <th class="pb-3 font-semibold text-right">Konversi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/60">
                ${
                  byPlatform.length
                    ? byPlatform
                        .map(
                          (p) => `
                  <tr class="hover:bg-slate-800/30 transition">
                    <td class="py-3 font-semibold text-slate-200 flex items-center gap-2">
                      <span class="w-2.5 h-2.5 rounded-full" style="background:${escapeHtml(p.color)}"></span>
                      ${escapeHtml(p.label)}
                    </td>
                    <td class="py-3 text-right text-slate-300">${formatNumber(p.posts)}</td>
                    <td class="py-3 text-right text-slate-300">${formatNumber(p.impressions)}</td>
                    <td class="py-3 text-right text-emerald-400 font-semibold">${p.engagementRate}%</td>
                    <td class="py-3 text-right text-blue-400">${formatNumber(p.cta_clicks)}</td>
                    <td class="py-3 text-right text-slate-200 font-semibold">${formatNumber(p.leads)}</td>
                    <td class="py-3 text-right text-amber-400 font-semibold">${formatNumber(p.conversions)}</td>
                  </tr>
                `
                        )
                        .join('')
                    : `<tr><td colspan="7" class="py-8 text-center text-slate-400 text-xs">Mode Data Riil Aktif — Belum ada publikasi live atau prospek tercatat. Buat &amp; setujui kampanye di <strong>Content Studio</strong> untuk melihat statistik riil per platform.</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="glass-card p-5">
          <h3 class="text-sm font-bold text-white mb-4">Aktivitas Agent Terbaru</h3>
          <div class="space-y-3 max-h-80 overflow-y-auto pr-1">
            ${recentLogs
              .map(
                (log) => `
              <div class="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="text-xs font-semibold text-slate-200">${escapeHtml(log.title)}</span>
                  <span class="text-[10px] text-slate-500 shrink-0">${formatDateTime(log.created_at)}</span>
                </div>
                <p class="text-[11px] text-slate-400 leading-relaxed">${escapeHtml(log.details)}</p>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  // Navigate to Settings when clicking Red/Green API status button
  container.querySelectorAll('.goto-settings-btn').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo('settings'));
  });

  // Render Chart.js graphs
  if (trendChartInstance) trendChartInstance.destroy();
  if (platformChartInstance) platformChartInstance.destroy();

  const trendCtx = document.getElementById('trend-chart').getContext('2d');
  trendChartInstance = new window.Chart(trendCtx, {
    type: 'line',
    data: {
      labels: dailyTrends.map((d) => d.date.slice(5)),
      datasets: [
        {
          label: 'Impressions',
          data: dailyTrends.map((d) => d.impressions),
          borderColor: '#3B82F6',
          backgroundColor: 'rgba(59, 130, 246, 0.12)',
          fill: true,
          tension: 0.35,
          yAxisID: 'y',
        },
        {
          label: 'Klik CTA',
          data: dailyTrends.map((d) => d.cta_clicks),
          borderColor: '#10B981',
          backgroundColor: 'rgba(16, 185, 129, 0.08)',
          fill: false,
          tension: 0.35,
          yAxisID: 'y1',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#94a3b8', font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: '#64748b', font: { size: 11 } }, grid: { color: 'rgba(30,41,59,0.5)' } },
        y: { position: 'left', ticks: { color: '#64748b', font: { size: 11 } }, grid: { color: 'rgba(30,41,59,0.5)' } },
        y1: { position: 'right', ticks: { color: '#10B981', font: { size: 11 } }, grid: { drawOnChartArea: false } },
      },
    },
  });

  const platCtx = document.getElementById('platform-chart').getContext('2d');
  platformChartInstance = new window.Chart(platCtx, {
    type: 'bar',
    data: {
      labels: byPlatform.map((p) => p.platform.toUpperCase()),
      datasets: [
        {
          label: 'Post Terpublikasi',
          data: byPlatform.map((p) => p.posts),
          backgroundColor: '#3B82F6',
          borderRadius: 6,
        },
        {
          label: 'Prospek Riil',
          data: byPlatform.map((p) => p.leads),
          backgroundColor: '#10B981',
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#94a3b8', font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { stepSize: 1, color: '#64748b', font: { size: 11 } }, grid: { color: 'rgba(30,41,59,0.5)' } },
      },
    },
  });

  // Manual Realtime Refresh Button
  const refreshBtn = document.getElementById('overview-refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      renderOverview(container);
    });
  }

  // Sync Live Social Media Stats (Instagram / Upload-Post Analytics API)
  const syncSocialBtn = document.getElementById('overview-sync-social-btn');
  if (syncSocialBtn) {
    syncSocialBtn.addEventListener('click', async () => {
      syncSocialBtn.disabled = true;
      syncSocialBtn.textContent = '⏳ Menyinkronkan...';
      try {
        const res = await apiRequest('/api/analytics/sync-social', { method: 'POST' });
        const ig = res.platforms?.instagram;
        const msg = ig
          ? `Live IG Tersinkron: ${ig.followers} Followers • ${ig.reach} Reach • ${ig.views} Views • ${ig.likes} Likes • ${ig.comments} Komentar`
          : 'Statistik live media sosial berhasil disinkronkan!';
        if (window.showToast) window.showToast(msg, 'success');
        await renderOverview(container);
      } catch (err) {
        if (window.showToast) window.showToast(err.message, 'error');
      } finally {
        syncSocialBtn.disabled = false;
      }
    });
  }

  // Professional Post Evaluation & Instagram Business Pro Blueprint
  const evalBtn = document.getElementById('overview-eval-btn');
  if (evalBtn) {
    evalBtn.addEventListener('click', async () => {
      const panel = document.getElementById('overview-eval-panel');
      if (!panel) return;
      evalBtn.disabled = true;
      evalBtn.textContent = '⏳ Menganalisis...';
      try {
        const ev = await apiRequest('/api/analytics/post-evaluation');
        const bp = ev.instagramProBlueprint;
        panel.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-white">📊 Evaluasi Profesional Hasil Posting &amp; Blueprint Instagram Bisnis (${escapeHtml(bp.handle)})</h3>
              <p class="text-[11px] text-slate-400">Dihitung 100% dari data posting riil &amp; koneksi API media sosial aktif.</p>
            </div>
            <div class="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-xs font-bold text-indigo-200">
              Skor Kualitas: ${ev.overallScore}/100
            </div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <div class="text-slate-400">Konsistensi Posting</div>
              <div class="text-lg font-bold text-white mt-0.5">${ev.scores.consistency}/100</div>
              <div class="text-[11px] text-slate-400">${ev.summary.totalPublished} post terpublikasi live</div>
            </div>
            <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <div class="text-slate-400">Kelengkapan Copywriting &amp; CTA WA</div>
              <div class="text-lg font-bold text-emerald-400 mt-0.5">${ev.scores.copywritingCta}/100</div>
              <div class="text-[11px] text-slate-400">Link klikable WA PIC, CS &amp; Website</div>
            </div>
            <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <div class="text-slate-400">Optimasi SEO Hashtags</div>
              <div class="text-lg font-bold text-sky-400 mt-0.5">${ev.scores.seoOptimization}/100</div>
              <div class="text-[11px] text-slate-400">Hashtag tertarget perumahsakitan</div>
            </div>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
              <div class="font-bold text-amber-300">🎯 Rekomendasi Strategis Profesional</div>
              <ul class="list-disc pl-4 space-y-1.5 text-slate-300 leading-relaxed">
                ${ev.recommendations.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
              </ul>
            </div>
            <div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
              <div class="font-bold text-indigo-300">✨ Blueprint Profil Bisnis Instagram (${escapeHtml(bp.handle)})</div>
              <div class="text-[11px] text-slate-300"><strong>Kategori:</strong> ${escapeHtml(bp.accountType)}</div>
              <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-700 font-mono text-[11px] text-slate-200 whitespace-pre-wrap">${escapeHtml(bp.recommendedBio)}</div>
              <div class="text-[11px] text-slate-300"><strong>Struktur Folder / Story Highlights Poster:</strong></div>
              <div class="flex flex-wrap gap-1.5">
                ${bp.storyHighlights.map((h) => `<span class="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 text-[10px] font-semibold" title="${escapeHtml(h.desc)}">📁 ${escapeHtml(h.name)}</span>`).join('')}
              </div>
            </div>
          </div>
        `;
        panel.classList.remove('hidden');
      } catch (err) {
        if (window.showToast) window.showToast(err.message, 'error');
      } finally {
        evalBtn.disabled = false;
        evalBtn.innerHTML = `<i data-lucide="award" class="w-3.5 h-3.5"></i> Evaluasi &amp; Panduan IG Pro`;
        if (window.lucide) window.lucide.createIcons();
      }
    });
  }

  // Auto-refresh realtime every 15 seconds while user remains on /overview
  overviewRefreshTimer = setInterval(() => {
    if (!document.getElementById('overview-refresh-btn')) {
      clearInterval(overviewRefreshTimer);
      overviewRefreshTimer = null;
      return;
    }
    renderOverview(container).catch(() => {});
  }, 15000);
}

