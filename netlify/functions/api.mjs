import serverless from 'serverless-http';
import { createApp } from '../../src/app.js';
import { ensureDbReady } from '../../src/db/database.js';
import { hydrateStateFromSupabase } from '../../src/services/supabaseSyncService.js';

let cachedHandler = null;

export const handler = async (event, context) => {
  try {
    // 1. Initialize universal SQLite (0ms pre-computed superadmin hash & batched seed)
    await ensureDbReady();

    // 2. Skip waiting for Supabase hydration on fast auth/health routes so login responds instantly!
    const reqPath = String(event?.path || '');
    const isFastAuthRoute = reqPath.endsWith('/api/auth/login') || reqPath.endsWith('/api/health');
    if (!isFastAuthRoute) {
      await hydrateStateFromSupabase(false).catch((err) =>
        console.warn('[NetlifyAPI] Supabase hydrate warning:', err.message)
      );
    }

    // 3. Create & cache Express serverless handler
    if (!cachedHandler) {
      const app = createApp();
      cachedHandler = serverless(app, {
        binary: ['image/*', 'video/*', 'application/octet-stream'],
      });
    }

    return await cachedHandler(event, context);
  } catch (err) {
    console.error('[NetlifyAPI] Fatal handler error:', err);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        error: `Serverless runtime error: ${err.message}`,
      }),
    };
  }
};

