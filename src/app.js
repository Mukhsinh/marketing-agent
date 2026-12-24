import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { getDb, ASSETS_DIR } from './db/database.js';
import authRoutes from './routes/auth.js';
import analyticsRoutes from './routes/analytics.js';
import campaignsRoutes from './routes/campaigns.js';
import crmRoutes from './routes/crm.js';
import settingsRoutes from './routes/settings.js';

const __filename = import.meta.url ? fileURLToPath(import.meta.url) : '';
const __dirname = __filename ? path.dirname(__filename) : path.join(process.cwd(), 'src');
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

export function createApp() {
  const app = express();

  // Initialize SQLite database & seed superadmin/defaults
  getDb();

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Static assets: generated visuals/videos & Frontend Admin Dashboard
  app.use('/assets', express.static(ASSETS_DIR));
  app.use(express.static(PUBLIC_DIR));

  // Health & Public AKAPRO Article Feed
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      service: 'E-OFFICE — PT. Akademi Profesional Indonesia',
      runtime: process.env.NETLIFY ? 'netlify-serverless' : 'node-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/public/akapro-articles', (req, res) => {
    const db = getDb();
    const rows = db
      .prepare(`
        SELECT id, topic, ai_title, ai_summary, ai_article_html, ai_article_md, image_url, gdrive_poster_url, video_url, gdrive_video_url, cta_goal, status, created_at, updated_at
        FROM campaigns
        WHERE status IN ('published', 'partially_published', 'scheduled')
        ORDER BY id DESC
        LIMIT 25
      `)
      .all();

    res.json({
      company: 'PT. Akademi Profesional Indonesia',
      website: 'https://www.akapro.id',
      section: 'https://www.akapro.id/#artikel',
      contact: { pic: 'Mukhsin Hadi', whatsapp: '085726112001' },
      count: rows.length,
      articles: rows,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/campaigns', campaignsRoutes);
  app.use('/api/crm', crmRoutes);
  app.use('/api/settings', settingsRoutes);

  // SPA Fallback for clean URL routes (/daftar-pegawai, /overview, /content-studio, /crm, /pengaturan-perusahaan, /pengaturan, /login)
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
    }
    return res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  return app;
}

export default createApp;

