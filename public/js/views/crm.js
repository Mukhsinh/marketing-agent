import { apiRequest, escapeHtml, formatDateTime, getToken } from '../api.js';
import { showToast, openModal, closeModal } from '../app.js';

let activeCrmTab = 'leads';

export async function renderCrm(container) {
  container.innerHTML = `
    <div class="space-y-6">
      <!-- Agent Kaka Strategic Evaluation & Feedback to Nabil/Anjani -->
      <div class="matte-card p-5 border-rose-500/35">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="font-display text-sm font-bold text-rose-300 flex items-center gap-2">
              <i data-lucide="brain-circuit" class="w-4 h-4 text-rose-400"></i>
              Meja Kerja Kaka (AI CRM, Evaluasi Strategis &amp; Follow-Up WA/Email Otomatis)
            </h3>
            <p class="text-xs text-slate-400 mt-0.5">Kaka menganalisis data prospek riil &amp; performa posting untuk mengirim masukan evaluasi strategis ke <strong>Nabil</strong> (Riset) dan <strong>Anjani</strong> (Kreatif).</p>
          </div>
          <button id="run-hasan-eval-btn" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-2 transition">
            <i data-lucide="sparkles" class="w-4 h-4"></i>
            <span>Jalankan Evaluasi Kaka → Nabil &amp; Anjani</span>
          </button>
        </div>
        <div id="hasan-eval-output" class="hidden mt-4 p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-2.5 text-xs"></div>
      </div>

      <!-- Sub-navigation Tabs -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2 bg-slate-900/90 p-1.5 rounded-xl border border-slate-800">
          <button data-tab="leads" class="crm-tab px-4 py-2 rounded-lg text-xs font-semibold transition">Database Prospek</button>
          <button data-tab="rules" class="crm-tab px-4 py-2 rounded-lg text-xs font-semibold transition">Aturan Auto Follow-Up & Knowledge Base</button>
          <button data-tab="simulator" class="crm-tab px-4 py-2 rounded-lg text-xs font-semibold transition">Simulator Webhook & Auto-Reply</button>
        </div>

        <div class="flex items-center gap-2">
          <button id="add-lead-btn" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5">
            <i data-lucide="user-plus" class="w-4 h-4"></i> Tambah Prospek
          </button>
          <button id="export-csv-btn" class="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5">
            <i data-lucide="download" class="w-4 h-4"></i> Ekspor CSV
          </button>
        </div>
      </div>

      <div id="crm-tab-content"></div>
    </div>
  `;

  function updateTabStyles() {
    container.querySelectorAll('.crm-tab').forEach((btn) => {
      const active = btn.dataset.tab === activeCrmTab;
      btn.className = `crm-tab px-4 py-2 rounded-lg text-xs font-semibold transition ${
        active ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
      }`;
    });
  }

  container.querySelectorAll('.crm-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCrmTab = btn.dataset.tab;
      updateTabStyles();
      renderActiveCrmTab();
    });
  });

  document.getElementById('export-csv-btn').addEventListener('click', async () => {
    try {
      const res = await fetch('/api/crm/leads/export/csv', {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `crm-prospek-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('File CSV prospek berhasil diunduh!', 'success');
    } catch (err) {
      showToast(`Gagal ekspor CSV: ${err.message}`, 'error');
    }
  });

  document.getElementById('add-lead-btn').addEventListener('click', () => {
    openModal(
      'Tambah Prospek Baru ke CRM',
      `
      <form id="modal-add-lead-form" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs text-slate-300 mb-1">Nama Prospek *</label>
            <input id="lead-name" required class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Kontak (Email / WA / Username) *</label>
            <input id="lead-contact" required class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
          </div>
        </div>
        <div>
          <label class="block text-xs text-slate-300 mb-1">Sumber Platform</label>
          <select id="lead-platform" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white">
            ${['instagram', 'linkedin', 'x', 'facebook', 'tiktok', 'website', 'youtube', 'threads', 'reddit', 'pinterest', 'bluesky']
              .map((p) => `<option value="${p}">${p.toUpperCase()}</option>`)
              .join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-300 mb-1">Minat / Pertanyaan Masuk *</label>
          <textarea id="lead-interest" rows="3" required placeholder="Contoh: Halo, saya mau tanya harga paket dan jadwal demo..." class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"></textarea>
        </div>
        <label class="flex items-center gap-2 text-xs text-slate-300">
          <input id="lead-autoreply" type="checkbox" checked class="accent-blue-500" />
          Jalankan Auto Follow-Up AI secara otomatis berdasarkan Knowledge Base & Rules
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Simpan Prospek</button>
        </div>
      </form>
      `,
      (body) => {
        body.querySelector('#modal-add-lead-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            await apiRequest('/api/crm/leads', {
              method: 'POST',
              body: {
                name: body.querySelector('#lead-name').value.trim(),
                contact: body.querySelector('#lead-contact').value.trim(),
                platform: body.querySelector('#lead-platform').value,
                interest: body.querySelector('#lead-interest').value.trim(),
                autoReply: body.querySelector('#lead-autoreply').checked,
              },
            });
            showToast('Prospek ditambahkan & Auto Follow-Up dijalankan!', 'success');
            closeModal();
            if (activeCrmTab === 'leads') renderActiveCrmTab();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    );
  });

  document.getElementById('run-hasan-eval-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('run-hasan-eval-btn');
    const out = document.getElementById('hasan-eval-output');
    btn.disabled = true;
    btn.textContent = '⏳ Kaka sedang menganalisis CRM...';
    try {
      const ev = await apiRequest('/api/crm/hasan/evaluate', { method: 'POST' });
      out.innerHTML = `
        <div class="font-bold text-rose-300">📊 Laporan Evaluasi Kaka (${escapeHtml(ev.engine)})</div>
        <p class="text-slate-200 leading-relaxed">${escapeHtml(ev.executiveSummary)}</p>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div class="p-3 rounded-lg bg-sky-950/35 border border-sky-500/30">
            <div class="font-bold text-sky-300 mb-1">💡 Masukan untuk Nabil (AI Riset):</div>
            <p class="text-slate-300">${escapeHtml(ev.feedbackForNabil)}</p>
          </div>
          <div class="p-3 rounded-lg bg-indigo-950/35 border border-indigo-500/30">
            <div class="font-bold text-indigo-300 mb-1">🎨 Masukan untuk Anjani (AI Kreatif):</div>
            <p class="text-slate-300">${escapeHtml(ev.feedbackForAnjani)}</p>
          </div>
        </div>
        <div class="text-emerald-300 font-semibold pt-1">🎯 Rekomendasi Topik Selanjutnya (${escapeHtml(ev.recommendedNextPillar)}): ${escapeHtml(ev.recommendedNextTopic)}</div>
      `;
      out.classList.remove('hidden');
      showToast('Evaluasi strategis Kaka selesai & siap dipakai Nabil & Anjani!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="sparkles" class="w-4 h-4"></i> <span>Jalankan Evaluasi Kaka → Nabil &amp; Anjani</span>`;
      if (window.lucide) window.lucide.createIcons();
    }
  });

  updateTabStyles();
  await renderActiveCrmTab();
}

async function renderActiveCrmTab() {
  const el = document.getElementById('crm-tab-content');
  if (!el) return;

  if (activeCrmTab === 'leads') {
    await renderLeadsTab(el);
  } else if (activeCrmTab === 'rules') {
    await renderRulesTab(el);
  } else {
    renderSimulatorTab(el);
  }
  if (window.lucide) window.lucide.createIcons();
}

async function renderLeadsTab(el) {
  el.innerHTML = `
    <div class="glass-card p-5 space-y-4">
      <div class="flex flex-wrap items-center gap-3">
        <input id="crm-search" type="text" placeholder="Cari nama, kontak, minat..."
          class="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500" />
        <select id="crm-filter-platform" class="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200">
          <option value="all">Semua Platform</option>
          ${['whatsapp', 'instagram', 'linkedin', 'facebook', 'x', 'tiktok', 'website', 'youtube', 'threads', 'pinterest', 'reddit', 'bluesky']
            .map((p) => `<option value="${p}">${p.toUpperCase()}</option>`)
            .join('')}
        </select>
        <select id="crm-filter-status" class="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200">
          <option value="all">Semua Status</option>
          <option value="New">New</option>
          <option value="Contacted">Contacted</option>
          <option value="Qualified">Qualified</option>
          <option value="Closed">Closed</option>
        </select>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-slate-800 text-slate-400">
              <th class="pb-3 font-semibold">Prospek</th>
              <th class="pb-3 font-semibold">Platform</th>
              <th class="pb-3 font-semibold">Minat / Pertanyaan</th>
              <th class="pb-3 font-semibold">Auto Follow-Up</th>
              <th class="pb-3 font-semibold">Status</th>
              <th class="pb-3 font-semibold">Tanggal</th>
              <th class="pb-3 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody id="leads-tbody" class="divide-y divide-slate-800/60"></tbody>
        </table>
      </div>
    </div>
  `;

  async function loadLeads() {
    const search = document.getElementById('crm-search').value.trim();
    const platform = document.getElementById('crm-filter-platform').value;
    const status = document.getElementById('crm-filter-status').value;

    const { leads } = await apiRequest(
      `/api/crm/leads?search=${encodeURIComponent(search)}&platform=${encodeURIComponent(platform)}&status=${encodeURIComponent(status)}`
    );

    const tbody = document.getElementById('leads-tbody');
    if (!leads.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-500">Tidak ada data prospek ditemukan.</td></tr>`;
      return;
    }

    tbody.innerHTML = leads
      .map(
        (l) => `
      <tr class="hover:bg-slate-800/30 transition">
        <td class="py-3 pr-3">
          <div class="font-semibold text-white">${escapeHtml(l.name)}</div>
          <div class="text-[11px] text-slate-400">${escapeHtml(l.contact)}</div>
        </td>
        <td class="py-3 pr-3">
          <span class="px-2 py-0.5 rounded-md bg-slate-800 text-slate-200 uppercase text-[10px] font-semibold">${escapeHtml(l.platform)}</span>
        </td>
        <td class="py-3 pr-3 max-w-xs">
          <p class="text-slate-300 line-clamp-2">${escapeHtml(l.interest)}</p>
        </td>
        <td class="py-3 pr-3">
          ${
            l.auto_reply_sent
              ? `<button data-reply="${escapeHtml(l.auto_reply_text || '')}" class="view-reply-btn px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold hover:bg-emerald-500/25">✓ Terkirim (Lihat)</button>`
              : `<span class="text-slate-500 text-[11px]">Belum</span>`
          }
        </td>
        <td class="py-3 pr-3">
          <select data-id="${l.id}" class="lead-status-select px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium text-white">
            ${['New', 'Contacted', 'Qualified', 'Closed']
              .map((st) => `<option value="${st}" ${l.status === st ? 'selected' : ''}>${st}</option>`)
              .join('')}
          </select>
        </td>
        <td class="py-3 pr-3 text-slate-400 whitespace-nowrap">${formatDateTime(l.created_at)}</td>
        <td class="py-3 text-right whitespace-nowrap">
          <button data-id="${l.id}" data-name="${escapeHtml(l.name)}" data-contact="${escapeHtml(l.contact)}" class="followup-lead-btn px-2 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 text-sky-300 border border-sky-500/30 text-[10px] font-semibold mr-1" title="Follow-Up & Info ke Telegram">
            📣 Follow-Up
          </button>
          <button data-id="${l.id}" class="delete-lead-btn p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </td>
      </tr>
    `
      )
      .join('');

    if (window.lucide) window.lucide.createIcons();

    tbody.querySelectorAll('.lead-status-select').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await apiRequest(`/api/crm/leads/${sel.dataset.id}`, {
            method: 'PUT',
            body: { status: sel.value },
          });
          showToast(`Status prospek diperbarui ke "${sel.value}".`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    tbody.querySelectorAll('.view-reply-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openModal('Balasan Auto Follow-Up Terkirim', `<div class="p-4 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">${escapeHtml(btn.dataset.reply)}</div>`);
      });
    });

    tbody.querySelectorAll('.followup-lead-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const name = btn.dataset.name;
        const contact = btn.dataset.contact;
        openModal(
          `Follow-Up Prospek: ${name}`,
          `
          <form id="modal-followup-form" class="space-y-4">
            <div class="text-xs text-slate-400">Kontak: <strong class="text-white">${escapeHtml(contact)}</strong> • Hasil follow-up akan otomatis diinfokan ke <strong>Telegram Direktur</strong>.</div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Pesan / Catatan Follow-Up *</label>
              <textarea id="fu-msg" rows="4" required placeholder="Contoh: Sudah menghubungi RS terkait demo PINTAR UC, dijadwalkan Zoom besok pukul 10.00 WIB..." class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"></textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs text-slate-300 mb-1">Update Status Prospek</label>
                <select id="fu-status" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
                  <option value="Contacted" selected>Contacted</option>
                  <option value="Qualified">Qualified</option>
                  <option value="Closed">Closed</option>
                  <option value="New">New</option>
                </select>
              </div>
              <label class="flex items-center gap-2 text-xs text-slate-300 pt-5 cursor-pointer">
                <input id="fu-send-wa" type="checkbox" class="accent-emerald-500 w-4 h-4" />
                Kirim juga pesan ini ke WA prospek (Fonnte)
              </label>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="submit" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold">Simpan Follow-Up &amp; Info Telegram</button>
            </div>
          </form>
          `,
          (body) => {
            body.querySelector('#modal-followup-form').addEventListener('submit', async (e) => {
              e.preventDefault();
              try {
                const res = await apiRequest(`/api/crm/leads/${id}/followup`, {
                  method: 'POST',
                  body: {
                    message: body.querySelector('#fu-msg').value.trim(),
                    nextStatus: body.querySelector('#fu-status').value,
                    sendWa: body.querySelector('#fu-send-wa').checked,
                  },
                });
                showToast(
                  `Follow-Up disimpan! Telegram: ${res.telegramNotified ? 'Terkirim' : 'Belum aktif'}${res.whatsappSent ? ' • WA Terkirim' : ''}`,
                  'success'
                );
                closeModal();
                loadLeads();
              } catch (err) {
                showToast(err.message, 'error');
              }
            });
          }
        );
      });
    });

    tbody.querySelectorAll('.delete-lead-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Hapus prospek ini?')) return;
        await apiRequest(`/api/crm/leads/${btn.dataset.id}`, { method: 'DELETE' });
        showToast('Prospek dihapus.', 'info');
        loadLeads();
      });
    });
  }

  document.getElementById('crm-search').addEventListener('input', loadLeads);
  document.getElementById('crm-filter-platform').addEventListener('change', loadLeads);
  document.getElementById('crm-filter-status').addEventListener('change', loadLeads);
  await loadLeads();
}

async function renderRulesTab(el) {
  const { rules, knowledgeBase } = await apiRequest('/api/crm/rules');

  el.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Auto Follow-Up Rules -->
      <div class="glass-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-sm font-bold text-white">Aturan Auto Follow-Up</h3>
            <p class="text-xs text-slate-400">Balasan otomatis berdasarkan kata kunci & platform</p>
          </div>
          <button id="new-rule-btn" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">+ Rule Baru</button>
        </div>

        <div class="space-y-3">
          ${rules
            .map(
              (r) => `
            <div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <div class="font-semibold text-xs text-white">${escapeHtml(r.name)}</div>
                <div class="flex items-center gap-2">
                  <span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">${escapeHtml(r.platform)}</span>
                  <span class="text-[10px] text-emerald-400">${r.triggered_count}x dipicu</span>
                  <button data-id="${r.id}" class="delete-rule-btn text-slate-500 hover:text-rose-400"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>
              <div class="text-[11px] text-sky-400">Keywords: ${escapeHtml(r.keywords)}</div>
              <p class="text-xs text-slate-400 leading-relaxed">${escapeHtml(r.reply_template)}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <!-- Knowledge Base -->
      <div class="glass-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-sm font-bold text-white">Basis Pengetahuan Bisnis (AI KB)</h3>
            <p class="text-xs text-slate-400">Referensi AI untuk menjawab pertanyaan umum prospek</p>
          </div>
          <button id="new-kb-btn" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold">+ Tambah FAQ</button>
        </div>

        <div class="space-y-3">
          ${knowledgeBase
            .map(
              (kb) => `
            <div class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300">${escapeHtml(kb.category)}</span>
                <button data-id="${kb.id}" class="delete-kb-btn text-slate-500 hover:text-rose-400"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
              </div>
              <div class="text-xs font-semibold text-white">${escapeHtml(kb.question)}</div>
              <p class="text-xs text-slate-400 leading-relaxed">${escapeHtml(kb.answer)}</p>
              <div class="text-[10px] text-slate-500">Keywords: ${escapeHtml(kb.keywords)}</div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;

  el.querySelectorAll('.delete-rule-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await apiRequest(`/api/crm/rules/${btn.dataset.id}`, { method: 'DELETE' });
      showToast('Rule dihapus.', 'info');
      renderActiveCrmTab();
    });
  });

  el.querySelectorAll('.delete-kb-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await apiRequest(`/api/crm/knowledge-base/${btn.dataset.id}`, { method: 'DELETE' });
      showToast('Item Knowledge Base dihapus.', 'info');
      renderActiveCrmTab();
    });
  });

  document.getElementById('new-rule-btn').addEventListener('click', () => {
    openModal(
      'Tambah Aturan Auto Follow-Up',
      `
      <form id="modal-rule-form" class="space-y-3">
        <input id="rule-name" required placeholder="Nama Rule (mis: Promo Diskon)" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
        <input id="rule-keywords" required placeholder="Kata kunci pisah koma (mis: diskon,promo,voucher)" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
        <input id="rule-cta" placeholder="CTA Link (opsional)" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
        <textarea id="rule-template" required rows="4" placeholder="Template balasan... Gunakan {{name}}, {{platform}}, {{cta_link}}" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"></textarea>
        <div class="flex justify-end"><button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Simpan Rule</button></div>
      </form>
      `,
      (body) => {
        body.querySelector('#modal-rule-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          await apiRequest('/api/crm/rules', {
            method: 'POST',
            body: {
              name: body.querySelector('#rule-name').value.trim(),
              keywords: body.querySelector('#rule-keywords').value.trim(),
              ctaLink: body.querySelector('#rule-cta').value.trim(),
              replyTemplate: body.querySelector('#rule-template').value.trim(),
            },
          });
          showToast('Rule Auto Follow-Up ditambahkan!', 'success');
          closeModal();
          renderActiveCrmTab();
        });
      }
    );
  });

  document.getElementById('new-kb-btn').addEventListener('click', () => {
    openModal(
      'Tambah Basis Pengetahuan AI (FAQ)',
      `
      <form id="modal-kb-form" class="space-y-3">
        <input id="kb-cat" required value="Produk" placeholder="Kategori" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
        <input id="kb-q" required placeholder="Pertanyaan umum" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
        <textarea id="kb-a" required rows="4" placeholder="Jawaban lengkap" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"></textarea>
        <input id="kb-kw" required placeholder="Kata kunci pisah koma" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
        <div class="flex justify-end"><button type="submit" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">Simpan FAQ</button></div>
      </form>
      `,
      (body) => {
        body.querySelector('#modal-kb-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          await apiRequest('/api/crm/knowledge-base', {
            method: 'POST',
            body: {
              category: body.querySelector('#kb-cat').value.trim(),
              question: body.querySelector('#kb-q').value.trim(),
              answer: body.querySelector('#kb-a').value.trim(),
              keywords: body.querySelector('#kb-kw').value.trim(),
            },
          });
          showToast('FAQ ditambahkan ke Knowledge Base!', 'success');
          closeModal();
          renderActiveCrmTab();
        });
      }
    );
  });
}

function renderSimulatorTab(el) {
  const webhookUrl = `${window.location.origin}/api/crm/webhook/incoming`;
  el.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div class="glass-card p-5 space-y-4">
        <h3 class="text-sm font-bold text-white">Simulasi Pesan / Komentar Prospek Masuk</h3>
        <p class="text-xs text-slate-400">Uji bagaimana Agent AI merespons pertanyaan masuk secara otomatis dan menyimpannya ke database CRM.</p>
        <form id="sim-webhook-form" class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <input id="sim-name" value="Rina Wijaya" required placeholder="Nama pengirim" class="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
            <input id="sim-contact" value="@rinawijaya / 0813-9988-7766" required placeholder="Kontak" class="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
          </div>
          <select id="sim-platform" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">
            <option value="instagram">Instagram DM / Komentar</option>
            <option value="linkedin">LinkedIn Message</option>
            <option value="x">X (Twitter) Reply</option>
            <option value="website">Form Website</option>
            <option value="facebook">Facebook Messenger</option>
          </select>
          <textarea id="sim-message" rows="3" required class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white">Halo min, berapa harga paket bulanan dan apakah bisa jadwal demo minggu ini?</textarea>
          <div class="flex gap-2">
            <button type="button" id="sim-test-only" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold">Uji Balasan Saja</button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">Kirim Webhook & Simpan ke CRM</button>
          </div>
        </form>
        <div id="sim-result" class="hidden p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1"></div>
      </div>

      <div class="glass-card p-5 space-y-3">
        <h3 class="text-sm font-bold text-white">Endpoint Webhook Prospek Eksternal</h3>
        <p class="text-xs text-slate-400">Hubungkan form website (WordPress/Next.js), ManyChat, Make, atau Zapier ke endpoint berikut untuk menangkap prospek otomatis 24/7:</p>
        <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-blue-400 break-all">POST ${webhookUrl}</div>
        <pre class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 overflow-x-auto">{
  "name": "Budi Santoso",
  "contact": "budi@perusahaan.com",
  "platform": "website",
  "interest": "Ingin demo otomasi AI marketing",
  "autoReply": true
}</pre>
      </div>
    </div>
  `;

  async function runSim(saveToCrm) {
    const payload = {
      name: document.getElementById('sim-name').value.trim(),
      contact: document.getElementById('sim-contact').value.trim(),
      platform: document.getElementById('sim-platform').value,
      message: document.getElementById('sim-message').value.trim(),
      interest: document.getElementById('sim-message').value.trim(),
      autoReply: true,
    };

    const resBox = document.getElementById('sim-result');
    try {
      if (saveToCrm) {
        const res = await apiRequest('/api/crm/webhook/incoming', { method: 'POST', body: payload });
        resBox.innerHTML = `
          <div class="font-bold text-emerald-300">✅ Prospek #${res.lead.id} tersimpan ke CRM!</div>
          <div class="text-[11px] text-slate-300">Sumber balasan: ${escapeHtml(res.autoReply?.source || '-')}</div>
          <div class="p-2.5 rounded-lg bg-slate-950/70 text-slate-200 mt-1">${escapeHtml(res.autoReply?.reply || '')}</div>
        `;
        showToast('Webhook prospek berhasil diproses & disimpan!', 'success');
      } else {
        const res = await apiRequest('/api/crm/test-reply', { method: 'POST', body: payload });
        resBox.innerHTML = `
          <div class="font-bold text-sky-300">🤖 Pratinjau Balasan AI (${escapeHtml(res.source)})</div>
          <div class="p-2.5 rounded-lg bg-slate-950/70 text-slate-200 mt-1">${escapeHtml(res.reply)}</div>
        `;
      }
      resBox.classList.remove('hidden');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  document.getElementById('sim-test-only').addEventListener('click', () => runSim(false));
  document.getElementById('sim-webhook-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runSim(true);
  });
}

