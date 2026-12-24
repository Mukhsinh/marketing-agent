import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

const __filename = import.meta.url ? fileURLToPath(import.meta.url) : '';
const __dirname = __filename ? path.dirname(__filename) : path.join(process.cwd(), 'src', 'db');
export const ROOT_DIR = __filename ? path.resolve(__dirname, '..', '..') : process.cwd();
const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
export const DATA_DIR = IS_SERVERLESS ? '/tmp/akapro_marketing_data' : path.join(ROOT_DIR, 'data');
export const ASSETS_DIR = IS_SERVERLESS ? '/tmp/akapro_marketing_assets' : path.join(ROOT_DIR, 'generated_assets');
export const DB_PATH = path.join(DATA_DIR, 'marketing_crm.db');

let dbInstance = null;

/**
 * Compatibility wrapper around sql.js (pure JS + inline WebAssembly) matching node:sqlite DatabaseSync API
 * so the app runs reliably on ANY Node.js version & AWS Lambda Netlify Functions without native C++ addons.
 */
class SqlJsCompatDb {
  constructor(sqlJsDb, filePath) {
    this._db = sqlJsDb;
    this._filePath = filePath;
    this._batchMode = false;
  }

  setBatchMode(flag) {
    this._batchMode = Boolean(flag);
    if (!this._batchMode) this._persist();
  }

  _persist() {
    if (this._batchMode) return;
    try {
      const data = this._db.export();
      fs.writeFileSync(this._filePath, Buffer.from(data));
    } catch {
      // ignore ephemeral /tmp write warning
    }
  }

  exec(sql) {
    this._db.exec(sql);
    this._persist();
  }

  prepare(sql) {
    const self = this;
    const normalizeParams = (args) => {
      if (!args.length) return [];
      const vals = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
      return vals.map((v) => (v === undefined ? null : v));
    };
    return {
      get(...args) {
        const stmt = self._db.prepare(sql);
        try {
          const params = normalizeParams(args);
          if (params.length) stmt.bind(params);
          if (!stmt.step()) return undefined;
          return stmt.getAsObject();
        } finally {
          stmt.free();
        }
      },
      all(...args) {
        const stmt = self._db.prepare(sql);
        const rows = [];
        try {
          const params = normalizeParams(args);
          if (params.length) stmt.bind(params);
          while (stmt.step()) {
            rows.push(stmt.getAsObject());
          }
          return rows;
        } finally {
          stmt.free();
        }
      },
      run(...args) {
        const stmt = self._db.prepare(sql);
        try {
          const params = normalizeParams(args);
          if (params.length) stmt.bind(params);
          stmt.step();
        } finally {
          stmt.free();
        }
        const lastRowRes = self._db.exec('SELECT last_insert_rowid() AS id, changes() AS ch');
        const lastInsertRowid = lastRowRes?.[0]?.values?.[0]?.[0] ?? 0;
        const changes = lastRowRes?.[0]?.values?.[0]?.[1] ?? 0;
        self._persist();
        return { lastInsertRowid, changes };
      },
    };
  }
}

function tryOpenNodeSqliteSync() {
  try {
    const req = createRequire(import.meta.url || path.join(process.cwd(), 'package.json'));
    const { DatabaseSync } = req('node:sqlite');
    const db = new DatabaseSync(DB_PATH);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    return db;
  } catch {
    return null;
  }
}

/**
 * Async initializer for Serverless (Netlify AWS Lambda) — falls back cleanly to sql.js
 * when node:sqlite is unavailable on AWS Lambda Node 20/22 runtimes.
 */
export async function ensureDbReady() {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  // Priority 1: Native node:sqlite (Node 24+ local or Lambda Node 24)
  let db = tryOpenNodeSqliteSync();

  // Priority 2: Universal pure-JS inline-WASM sql.js (Node 18/20/22 AWS Lambda)
  if (!db) {
    const mod = await import('sql.js/dist/sql-wasm-inline.js');
    const initSqlJs = mod.default || mod;
    const SQL = await initSqlJs();
    const existingBuf = fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : null;
    const rawDb = existingBuf ? new SQL.Database(new Uint8Array(existingBuf)) : new SQL.Database();
    db = new SqlJsCompatDb(rawDb, DB_PATH);
    db.exec('PRAGMA foreign_keys = ON;');
  }

  if (db.setBatchMode) db.setBatchMode(true);
  initSchema(db);
  seedInitialData(db);
  if (db.setBatchMode) db.setBatchMode(false);

  dbInstance = db;
  return db;
}

export function getDb() {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const db = tryOpenNodeSqliteSync();
  if (!db) {
    throw new Error('Database belum diinisialisasi. Panggil await ensureDbReady() terlebih dahulu pada runtime serverless.');
  }

  if (db.setBatchMode) db.setBatchMode(true);
  initSchema(db);
  seedInitialData(db);
  if (db.setBatchMode) db.setBatchMode(false);

  dbInstance = db;
  return db;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_secrets (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'admin',
      created_at TEXT DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      topic TEXT NOT NULL,
      cta_goal TEXT NOT NULL,
      cta_url TEXT DEFAULT '',
      aspect_ratio TEXT DEFAULT '2:3',
      content_format TEXT DEFAULT 'poster_and_video',
      image_path TEXT,
      image_url TEXT,
      gdrive_poster_url TEXT,
      video_path TEXT,
      video_url TEXT,
      gdrive_video_url TEXT,
      video_script_json TEXT,
      research_sources_json TEXT,
      ai_title TEXT NOT NULL,
      ai_summary TEXT,
      ai_article_md TEXT,
      ai_article_html TEXT,
      platform_contents_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      workflow_stage TEXT DEFAULT 'mukhsin_review',
      director_feedback TEXT DEFAULT '',
      revision_count INTEGER DEFAULT 0,
      workflow_logs_json TEXT DEFAULT '[]',
      telegram_message_id TEXT,
      telegram_chat_id TEXT,
      approved_by TEXT,
      approved_at TEXT,
      rejected_reason TEXT,
      created_by TEXT DEFAULT 'admin',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS company_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      company_name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      ecosystem_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      address TEXT NOT NULL,
      legal_info TEXT NOT NULL,
      pic_name TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      website TEXT NOT NULL,
      article_url TEXT NOT NULL,
      logo_url TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER NOT NULL,
      platform TEXT NOT NULL,
      schedule_raw TEXT NOT NULL DEFAULT 'now',
      scheduled_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_approval',
      title TEXT,
      caption TEXT,
      hashtags TEXT,
      cta_text TEXT,
      external_post_id TEXT,
      external_post_url TEXT,
      response_json TEXT,
      error_message TEXT,
      published_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact TEXT NOT NULL,
      platform TEXT NOT NULL,
      interest TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New',
      auto_reply_sent INTEGER DEFAULT 0,
      auto_reply_text TEXT,
      notes TEXT DEFAULT '',
      source_post_id TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS followup_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      platform TEXT NOT NULL DEFAULT 'all',
      keywords TEXT NOT NULL,
      reply_template TEXT NOT NULL,
      cta_link TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1,
      priority INTEGER DEFAULT 10,
      triggered_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS knowledge_base (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      keywords TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_analytics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      metric_date TEXT NOT NULL,
      posts_count INTEGER DEFAULT 0,
      impressions INTEGER DEFAULT 0,
      engagements INTEGER DEFAULT 0,
      cta_clicks INTEGER DEFAULT 0,
      leads_generated INTEGER DEFAULT 0,
      conversions INTEGER DEFAULT 0,
      UNIQUE(platform, metric_date)
    );

    CREATE TABLE IF NOT EXISTS auto_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      pillar TEXT NOT NULL DEFAULT 'rotate',
      content_format TEXT NOT NULL DEFAULT 'poster_only',
      platforms_json TEXT NOT NULL DEFAULT '["x","linkedin","instagram","website"]',
      cron_expression TEXT NOT NULL DEFAULT '0 8 * * 1,3,5',
      schedule_label TEXT NOT NULL DEFAULT 'Senin, Rabu, Jumat pukul 08:00',
      require_approval INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_run_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      details TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

// Pre-computed bcrypt (cost 10) hash for Superadmin password (zero CPU delay on cold start)
const SUPERADMIN_PASSWORD_HASH = '$2b$10$GAzBHSWPw5ejjsLh0SyLTuv7E8TY8KyLH9dhfjeULyKWQKqYZHidu';

function deriveDeterministicJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  const seedMaterial =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.service_role_key ||
    process.env.SUPABASE_URL ||
    'akapro-pt-akademi-profesional-indonesia-eoffice-2026';
  return crypto.createHmac('sha256', 'akapro-eoffice-jwt-v1').update(String(seedMaterial)).digest('hex');
}

function seedInitialData(db) {
  // 1. Deterministic JWT Secret consistent across ALL Netlify AWS Lambda containers (eliminates 401 logouts!)
  const deterministicSecret = deriveDeterministicJwtSecret();
  const existingSecret = db.prepare('SELECT value FROM app_secrets WHERE key = ?').get('jwt_secret');
  if (!existingSecret) {
    db.prepare('INSERT INTO app_secrets (key, value) VALUES (?, ?)').run('jwt_secret', deterministicSecret);
  } else if (IS_SERVERLESS && existingSecret.value !== deterministicSecret) {
    db.prepare('UPDATE app_secrets SET value = ? WHERE key = ?').run(deterministicSecret, 'jwt_secret');
  }

  // 2. Superadmin User (mukhsin9@gmail.com / Jlamprang233!!) — 0ms pre-computed bcrypt hash
  db.prepare(`DELETE FROM users WHERE username = 'admin'`).run();
  const superAdmin = db.prepare(`SELECT id FROM users WHERE username = ? OR email = ?`).get('mukhsin9@gmail.com', 'mukhsin9@gmail.com');
  if (!superAdmin) {
    db.prepare(
      'INSERT INTO users (username, email, full_name, password_hash, role) VALUES (?, ?, ?, ?, ?)'
    ).run('mukhsin9@gmail.com', 'mukhsin9@gmail.com', 'Mukhsin Hadi', SUPERADMIN_PASSWORD_HASH, 'superadmin');
  } else {
    db.prepare(
      'UPDATE users SET username = ?, email = ?, full_name = ?, password_hash = ?, role = ? WHERE id = ?'
    ).run('mukhsin9@gmail.com', 'mukhsin9@gmail.com', 'Mukhsin Hadi', SUPERADMIN_PASSWORD_HASH, 'superadmin', superAdmin.id);
  }

  // 3. Seed Auto Follow-Up Rules if empty
  const rulesCount = db.prepare('SELECT COUNT(*) as count FROM followup_rules').get().count;
  if (rulesCount === 0) {
    const insertRule = db.prepare(`
      INSERT INTO followup_rules (name, platform, keywords, reply_template, cta_link, is_active, priority, triggered_count)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    `);
    insertRule.run(
      'Respon Harga & Demo PINTARKITA (Unit Cost / Jaspel / MR / PUAS)',
      'all',
      'harga,biaya,paket,price,tarif,berapa,pintar',
      'Halo {{name}}! Terima kasih sudah menghubungi PT. Akademi Profesional Indonesia (AKAPRO) melalui {{platform}}. Kami menyediakan aplikasi PINTAR UC (Unit Cost), PINTAR JP (Remunerasi Jaspel), PINTAR MR (Risiko & Renstra), PINTAR PUAS (Komplain & IKM), serta Bimtek Manajemen RS. Silakan konsultasi langsung dengan Mukhsin Hadi (WA: 085726112001) atau cek {{cta_link}}',
      'https://www.akapro.id',
      100,
      24
    );
    insertRule.run(
      'Respon Permintaan Demo & Konsultasi RS',
      'all',
      'demo,konsultasi,info,mau,tertarik,coba,trial,unit cost,jaspel,renstra,risiko,komplain,ikm',
      'Halo {{name}}! Senang sekali Anda tertarik dengan solusi manajemen rumah sakit dari PT. Akademi Profesional Indonesia (AKAPRO). Tim pakar kami siap memberikan demo gratis aplikasi PINTARKITA. Hubungi Mukhsin Hadi via WhatsApp 085726112001 atau kunjungi {{cta_link}}',
      'https://www.akapro.id',
      90,
      41
    );
    insertRule.run(
      'Respon Bimtek & In-House Training RS',
      'linkedin',
      'bimtek,pelatihan,training,sertifikasi,akreditasi,blud',
      'Halo {{name}}, terima kasih atas pertanyaannya di LinkedIn! PT. Akademi Profesional Indonesia (AKAPRO) menyelenggarakan pelatihan & in-house training Unit Cost, Remunerasi, Manajemen Risiko, Renstra, dan Survei Kepuasan RS bersama tim praktisi medis & keuangan. Hubungi Mukhsin Hadi (WA: 085726112001) atau lihat detail di {{cta_link}}',
      'https://www.akapro.id',
      80,
      15
    );
  }

  // 4. Seed Knowledge Base if empty
  const kbCount = db.prepare('SELECT COUNT(*) as count FROM knowledge_base').get().count;
  if (kbCount === 0) {
    const insertKb = db.prepare(`
      INSERT INTO knowledge_base (category, question, answer, keywords)
      VALUES (?, ?, ?, ?)
    `);
    insertKb.run(
      'Produk PINTARKITA',
      'Apa saja produk dan layanan PT. Akademi Profesional Indonesia (AKAPRO)?',
      'PT. Akademi Profesional Indonesia (AKAPRO) menyediakan ekosistem aplikasi rumah sakit PINTARKITA: PINTAR UC (Unit Cost & Clinical Pathway - HAKI 000831709), PINTAR JP (Remunerasi/Jasa Pelayanan berbasis KPI - HAKI 001299375), PINTAR MR (Manajemen Risiko & Renstra RS - HAKI 001299405), PINTAR PUAS (Manajemen Komplain & Survei Kepuasan Masyarakat/IKM), serta Bimtek, Sertifikasi & Konsultasi Manajemen RS. Info lengkap: www.akapro.id atau WA Mukhsin Hadi 085726112001.',
      'fitur,layanan,produk,pintar,unit cost,jaspel,remunerasi,risiko,renstra,komplain,ikm,akapro'
    );
    insertKb.run(
      'Kontak & Narahubung',
      'Siapa narahubung resmi dan alamat kantor PT. Akademi Profesional Indonesia?',
      'Narahubung resmi (PIC): Mukhsin Hadi, SE, M.Si — WhatsApp 085726112001, Website: https://www.akapro.id. Alamat kantor: Perum Saphire Townhouse Blok C-3, Jl. Truntum, Kel. Krapyak, Kec. Pekalongan Utara, Kota Pekalongan, Jawa Tengah 51147.',
      'kontak,wa,whatsapp,alamat,kantor,mukhsin,pic,website,akapro'
    );
    insertKb.run(
      'Legalitas & Tim Ahli',
      'Apakah PT. Akademi Profesional Indonesia resmi dan siapa tim ahlinya?',
      'Ya, PT. Akademi Profesional Indonesia resmi terdaftar di Kemenkumham (SK AHU-041019.AH.01.30. Tahun 2025, NIB 0308250032922) dengan tim ahli multidisiplin dari praktisi medis (dokter spesialis, perawat ners), pakar akuntansi/keuangan BLUD, manajemen risiko, dan software engineer.',
      'legalitas,resmi,nib,npwp,tim,ahli,trainer,dokter,konsultan'
    );
  }

  // 5. Seed official Company Letterhead / Kop & Logo (from COMPANY_PROFILE_AKAPRO.docx)
  const companyExists = db.prepare('SELECT COUNT(*) as count FROM company_settings').get().count;
  if (companyExists === 0) {
    db.prepare(`
      INSERT INTO company_settings (
        id, company_name, short_name, ecosystem_name, tagline, address, legal_info,
        pic_name, whatsapp, website, article_url, logo_url
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'PT. Akademi Profesional Indonesia',
      'AKAPRO',
      'PINTARKITA',
      'Profesional dalam kompetensi, terukur dalam proses, transparan dalam tata kelola, berkelanjutan dalam kemitraan.',
      'Perum Saphire Townhouse Blok C-3, Jl. Truntum, Kel. Krapyak, Kec. Pekalongan Utara, Kota Pekalongan, Jawa Tengah 51147',
      'SK Kemenkumham: AHU-041019.AH.01.30. Tahun 2025 | NIB: 0308250032922 | NPWP: 33.750.330.1-185.000',
      'Mukhsin Hadi',
      '085726112001',
      'https://www.akapro.id',
      'https://www.akapro.id/#artikel',
      '/Logo%20PT%20Akademi%20Profesional%20Indonesia.jpeg'
    );
  }

  // NO DUMMY LEADS & NO DUMMY ANALYTICS — 100% Real Operational Data Only!

  // 6. Seed initial activity log if empty
  const logCount = db.prepare('SELECT COUNT(*) as count FROM activity_logs').get().count;
  if (logCount === 0) {
    logActivity(db, 'system', 'Sistem AI Marketing Agent PT. AKAPRO Siap', 'Mode data riil aktif (tanpa data dummy). Konfigurasi Markdown, SQLite, dan MCP siap digunakan.');
  }
}

export function getCompanySettings() {
  const db = getDb();
  return db.prepare('SELECT * FROM company_settings WHERE id = 1').get();
}

export function updateCompanySettings(fields) {
  const db = getDb();
  const current = getCompanySettings();
  db.prepare(`
    UPDATE company_settings
    SET company_name = ?, short_name = ?, ecosystem_name = ?, tagline = ?,
        address = ?, legal_info = ?, pic_name = ?, whatsapp = ?,
        website = ?, article_url = ?, logo_url = ?, updated_at = datetime('now')
    WHERE id = 1
  `).run(
    fields.company_name ?? current.company_name,
    fields.short_name ?? current.short_name,
    fields.ecosystem_name ?? current.ecosystem_name,
    fields.tagline ?? current.tagline,
    fields.address ?? current.address,
    fields.legal_info ?? current.legal_info,
    fields.pic_name ?? current.pic_name,
    fields.whatsapp ?? current.whatsapp,
    fields.website ?? current.website,
    fields.article_url ?? current.article_url,
    fields.logo_url ?? current.logo_url
  );
  return getCompanySettings();
}

export function getJwtSecret() {
  // On Netlify Serverless, ALWAYS return deterministic secret so every Lambda container verifies the same JWT!
  if (IS_SERVERLESS) return deriveDeterministicJwtSecret();
  const db = getDb();
  const row = db.prepare('SELECT value FROM app_secrets WHERE key = ?').get('jwt_secret');
  return row?.value || deriveDeterministicJwtSecret();
}

export function logActivity(dbOrNull, type, title, details = '') {
  const db = dbOrNull || getDb();
  db.prepare('INSERT INTO activity_logs (type, title, details) VALUES (?, ?, ?)').run(type, title, details);
}

function daysAgo(days) {
  const dt = new Date(Date.now() - days * 86400 * 1000);
  return dt.toISOString().replace('T', ' ').slice(0, 19);
}

function dateOnlyDaysAgo(days) {
  const dt = new Date(Date.now() - days * 86400 * 1000);
  return dt.toISOString().slice(0, 10);
}

