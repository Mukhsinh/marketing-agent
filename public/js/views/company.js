import { apiRequest, escapeHtml } from '../api.js';
import { showToast, applyCompanyBrandingToShell } from '../app.js';

export async function renderCompany(container) {
  const { company } = await apiRequest('/api/settings/company');

  container.innerHTML = `
    <div class="space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Upload Logo Card -->
        <div class="matte-card p-6 space-y-4">
          <h3 class="font-display text-sm font-bold text-slate-100">Logo Resmi Perusahaan</h3>
          <p class="text-xs text-slate-400">Logo ini otomatis dipasang pada Sidebar Navigasi, Poster Infografis, dan Outro Video Short 30 Detik.</p>
          <div class="p-6 rounded-xl bg-white flex items-center justify-center border border-slate-700">
            <img id="company-logo-box" src="${escapeHtml(company.logo_url)}" alt="Logo Perusahaan" class="max-h-36 object-contain" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1.5">Unggah Logo Baru (PNG / JPG / WEBP)</label>
            <input id="logo-file-input" type="file" accept="image/*"
              class="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer" />
          </div>
        </div>

        <!-- Edit Company Kop & CTA Details -->
        <form id="company-profile-form" class="matte-card p-6 lg:col-span-2 space-y-4">
          <h3 class="font-display text-sm font-bold text-slate-100">Pengaturan Identitas Kop &amp; Narahubung CTA</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-slate-300 mb-1">Nama Resmi Perusahaan</label>
              <input id="cp-name" value="${escapeHtml(company.company_name)}" required class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Nama Singkat / Brand</label>
              <input id="cp-short" value="${escapeHtml(company.short_name)}" required class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Ekosistem Produk</label>
              <input id="cp-eco" value="${escapeHtml(company.ecosystem_name)}" class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Narahubung CTA (PIC)</label>
              <input id="cp-pic" value="${escapeHtml(company.pic_name)}" required class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Nomor WhatsApp CTA</label>
              <input id="cp-wa" value="${escapeHtml(company.whatsapp)}" required class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white font-mono" />
            </div>
            <div>
              <label class="block text-xs text-slate-300 mb-1">Alamat Website Resmi</label>
              <input id="cp-web" value="${escapeHtml(company.website)}" required class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white font-mono" />
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">URL Seksi Artikel Website</label>
            <input id="cp-art" value="${escapeHtml(company.article_url)}" class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white font-mono" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Alamat Kantor (Kop Surat)</label>
            <textarea id="cp-addr" rows="2" class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white">${escapeHtml(company.address)}</textarea>
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Legalitas Perusahaan (SK Kemenkumham / NIB / NPWP)</label>
            <input id="cp-legal" value="${escapeHtml(company.legal_info)}" class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white" />
          </div>
          <div>
            <label class="block text-xs text-slate-300 mb-1">Slogan / Janji Layanan</label>
            <input id="cp-tag" value="${escapeHtml(company.tagline)}" class="w-full px-3.5 py-2 rounded-xl matte-input text-xs text-white" />
          </div>
          <div class="flex justify-end pt-2">
            <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold">
              Simpan Perubahan Kop Perusahaan
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('logo-file-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest('/api/settings/company/logo', {
          method: 'POST',
          body: { dataUrl: reader.result, fileName: file.name },
        });
        document.getElementById('company-logo-box').src = res.company.logo_url;
        applyCompanyBrandingToShell(res.company);
        showToast('Logo perusahaan berhasil diperbarui!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('company-profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/api/settings/company', {
        method: 'PUT',
        body: {
          company_name: document.getElementById('cp-name').value.trim(),
          short_name: document.getElementById('cp-short').value.trim(),
          ecosystem_name: document.getElementById('cp-eco').value.trim(),
          pic_name: document.getElementById('cp-pic').value.trim(),
          whatsapp: document.getElementById('cp-wa').value.trim(),
          website: document.getElementById('cp-web').value.trim(),
          article_url: document.getElementById('cp-art').value.trim(),
          address: document.getElementById('cp-addr').value.trim(),
          legal_info: document.getElementById('cp-legal').value.trim(),
          tagline: document.getElementById('cp-tag').value.trim(),
        },
      });
      applyCompanyBrandingToShell(res.company);
      showToast('Kop & Profil Perusahaan berhasil diperbarui!', 'success');
      renderCompany(container);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

