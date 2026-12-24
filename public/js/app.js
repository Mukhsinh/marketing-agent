import { apiRequest, getToken, setToken, clearToken } from './api.js';
import { renderOverview } from './views/overview.js';
import { renderEmployees } from './views/employees.js';
import { renderStudio } from './views/studio.js';
import { renderCrm } from './views/crm.js';
import { renderSettings } from './views/settings.js';
import { renderCompany } from './views/company.js';

export const ROUTES = {
  employees: {
    path: '/daftar-pegawai',
    title: 'Daftar Pegawai AI & E-Office',
    subtitle: 'Struktur tim E-Office PT. Akademi Profesional Indonesia, jobdesc lengkap & animasi alur kerja',
  },
  overview: {
    path: '/overview',
    title: 'Overview & Analitik Marketing',
    subtitle: 'Data riil performa lintas platform media sosial & www.akapro.id/#artikel (tanpa data dummy)',
  },
  studio: {
    path: '/content-studio',
    title: 'Content Studio, Riset AI & Video Short 30 Detik',
    subtitle: 'Riset tren viral perumahsakitan, Poster Infografis AKAPRO, Video Short 30s & approval Telegram',
  },
  crm: {
    path: '/crm',
    title: 'CRM Prospek & Auto Follow-Up',
    subtitle: 'Database prospek riil, balasan otomatis berbasis AI, Knowledge Base AKAPRO & ekspor CSV',
  },
  company: {
    path: '/pengaturan-perusahaan',
    title: 'Pengaturan Perusahaan',
    subtitle: 'Kelola identitas resmi, kop perusahaan, logo, dan kontak CTA yang tampil di poster, video & sidebar',
  },
  settings: {
    path: '/pengaturan',
    title: 'Pengaturan API Key & Integrasi MCP',
    subtitle: 'Sinkronkan Gemini AI, Upload-Post, Telegram, akapro.id/#artikel & MCP lengkap dengan link resmi',
  },
};

function viewFromPath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/profil-perusahaan') return 'company';
  for (const [viewKey, cfg] of Object.entries(ROUTES)) {
    if (cfg.path === clean) return viewKey;
  }
  return 'overview';
}

export const appState = {
  user: null,
  currentView: viewFromPath(window.location.pathname),
};

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const styles = {
    success: 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200',
    error: 'bg-rose-950/95 border-rose-500/40 text-rose-200',
    warning: 'bg-amber-950/95 border-amber-500/40 text-amber-200',
    info: 'bg-slate-900/95 border-indigo-500/40 text-slate-100',
  };
  const el = document.createElement('div');
  el.className = `pointer-events-auto px-4 py-3 rounded-xl border text-xs font-medium shadow-xl backdrop-blur-md transition-all duration-300 ${styles[type] || styles.info}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 300);
  }, 4200);
}

export function openModal(title, htmlContent, onMount) {
  document.getElementById('modal-title').textContent = title;
  const body = document.getElementById('modal-body');
  body.innerHTML = htmlContent;
  document.getElementById('modal-backdrop').classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
  if (typeof onMount === 'function') onMount(body);
}

export function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
  document.getElementById('modal-body').innerHTML = '';
}

export function applyCompanyBrandingToShell(company) {
  if (!company) return;
  const sbName = document.getElementById('sidebar-company-name');
  const sbSub = document.getElementById('sidebar-company-sub');
  const sbLogo = document.getElementById('sidebar-company-logo');
  const lgName = document.getElementById('login-company-name');
  const lgLogo = document.getElementById('login-company-logo');

  if (sbName) sbName.textContent = company.company_name;
  if (sbSub) sbSub.textContent = `${company.short_name} • ${String(company.website || '').replace(/^https?:\/\//, '')}`;
  if (sbLogo && company.logo_url) sbLogo.src = company.logo_url;
  if (lgName) lgName.textContent = company.company_name;
  if (lgLogo && company.logo_url) lgLogo.src = company.logo_url;
}

export async function refreshSidebarIndicators() {
  try {
    const data = await apiRequest('/api/analytics/overview');
    if (data.companyProfile) applyCompanyBrandingToShell(data.companyProfile);

    const badge = document.getElementById('nav-pending-badge');
    const pending = data.kpis?.pendingApprovals || 0;
    if (pending > 0) {
      badge.textContent = String(pending);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  } catch {
    // ignore
  }
}

export async function navigateTo(view, { pushUrl = true } = {}) {
  const safeView = ROUTES[view] ? view : 'overview';
  appState.currentView = safeView;
  const meta = ROUTES[safeView];

  if (pushUrl && window.location.pathname !== meta.path) {
    window.history.pushState({ view: safeView }, '', meta.path);
  }

  document.title = `${meta.title} — PT. Akademi Profesional Indonesia`;
  document.getElementById('page-title').textContent = meta.title;
  document.getElementById('page-subtitle').textContent = meta.subtitle;
  const urlPill = document.getElementById('header-url-pill');
  if (urlPill) urlPill.textContent = meta.path;

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === safeView);
  });

  const main = document.getElementById('main-content');
  main.innerHTML = `
    <div class="flex items-center justify-center py-20 text-slate-400 text-sm gap-2">
      <div class="w-4 h-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin"></div>
      <span>Memuat halaman ${meta.path}...</span>
    </div>
  `;

  try {
    if (safeView === 'employees') await renderEmployees(main);
    else if (safeView === 'overview') await renderOverview(main);
    else if (safeView === 'studio') await renderStudio(main);
    else if (safeView === 'crm') await renderCrm(main);
    else if (safeView === 'company') await renderCompany(main);
    else if (safeView === 'settings') await renderSettings(main);
  } catch (err) {
    main.innerHTML = `<div class="p-6 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">Gagal memuat halaman: ${err.message}</div>`;
  }

  if (window.lucide) window.lucide.createIcons();
  refreshSidebarIndicators();
}

function showLogin() {
  if (window.location.pathname !== '/login') {
    window.history.replaceState({}, '', '/login');
  }
  document.getElementById('login-view').classList.remove('hidden');
  document.getElementById('app-shell').classList.add('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function showApp(user) {
  appState.user = user;
  document.getElementById('sidebar-user-name').textContent = user.fullName || user.username;
  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');
  const initialView = window.location.pathname === '/login' || window.location.pathname === '/'
    ? 'overview'
    : viewFromPath(window.location.pathname);
  navigateTo(initialView, { pushUrl: true });
}

async function bootstrap() {
  if (window.lucide) window.lucide.createIcons();

  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  // Mobile drawer toggle helpers
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const openDrawer = () => {
    sidebar?.classList.remove('-translate-x-full');
    overlay?.classList.remove('hidden');
  };
  const closeDrawer = () => {
    sidebar?.classList.add('-translate-x-full');
    overlay?.classList.add('hidden');
  };
  document.getElementById('mobile-menu-btn')?.addEventListener('click', openDrawer);
  document.getElementById('mobile-close-sidebar')?.addEventListener('click', closeDrawer);
  overlay?.addEventListener('click', closeDrawer);

  // Intercept sidebar links for clean HTML5 URL routing
  document.querySelectorAll('.nav-btn, .nav-brand-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      closeDrawer();
      navigateTo(btn.dataset.nav, { pushUrl: true });
    });
  });

  window.addEventListener('popstate', () => {
    if (getToken()) {
      navigateTo(viewFromPath(window.location.pathname), { pushUrl: false });
    }
  });

  document.getElementById('quick-new-content-btn').addEventListener('click', () => {
    navigateTo('studio', { pushUrl: true });
  });

  document.getElementById('logout-btn').addEventListener('click', () => {
    clearToken();
    showLogin();
    showToast('Anda telah keluar dari Dashboard Admin.', 'info');
  });

  window.addEventListener('auth:logout', showLogin);

  // Eye icon toggle for Password visibility on Login page
  document.getElementById('toggle-password-btn')?.addEventListener('click', () => {
    const input = document.getElementById('login-password');
    const btn = document.getElementById('toggle-password-btn');
    if (!input || !btn) return;
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    btn.innerHTML = `<i data-lucide="${isPassword ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
    if (window.lucide) window.lucide.createIcons();
  });

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');

    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { username, password },
      });
      setToken(res.token);
      showApp(res.user);
      showToast(`Selamat datang kembali, ${res.user.fullName}!`, 'success');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  if (getToken()) {
    try {
      const { user } = await apiRequest('/api/auth/me');
      showApp(user);
      return;
    } catch {
      clearToken();
    }
  }
  showLogin();
}

bootstrap();
