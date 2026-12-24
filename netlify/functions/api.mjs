import serverless from 'serverless-http';
import { createApp } from '../../src/app.js';
import { hydrateStateFromSupabase } from '../../src/services/supabaseSyncService.js';

const app = createApp();
const serverlessHandler = serverless(app, {
  binary: ['image/*', 'video/*', 'application/octet-stream'],
});

export const handler = async (event, context) => {
  // Hydrate master API config, company settings & auto_schedules from Supabase on cold start
  await hydrateStateFromSupabase(false).catch(() => {});
  return serverlessHandler(event, context);
};

