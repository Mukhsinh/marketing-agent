import { ensureDbReady, getDb } from '../../src/db/database.js';
import { executePlatformJob } from '../../src/services/schedulerService.js';
import { runDueAutoSchedulesAutonomous } from '../../src/services/autoScheduleService.js';
import { hydrateStateFromSupabase } from '../../src/services/supabaseSyncService.js';
import { JOB_STATUS } from '../../src/constants.js';

/**
 * Netlify 24/7 Non-Stop Autonomous Agent Runner
 * Runs every 5 minutes completely autonomously — even when Superadmin is NOT logged in:
 * 1. Initializes universal SQLite (node:sqlite or sql.js inline WASM).
 * 2. Hydrates latest API keys, CS Hotline config, and auto-schedules from Supabase Cloud.
 * 3. Executes due Auto-Schedules (WIB / Asia/Jakarta): Nabil researches -> Anjani creates ->
 *    Nano Banana renders -> Google Drive archives -> Telegram sends Approval preview!
 * 4. Executes due Approved Platform Jobs (Sarah auto-publishes to Instagram, LinkedIn, FB, X, Website).
 */
export const config = {
  schedule: '*/5 * * * *',
};

export default async function handler() {
  const t0 = Date.now();
  await ensureDbReady();

  // 1. Hydrate latest state from Supabase Cloud
  const hydration = await hydrateStateFromSupabase(true).catch((err) => ({ ok: false, error: err.message }));

  // 2. Run due Auto-Schedules (Nabil -> Anjani -> GDrive -> Telegram Approval)
  // Use 7-minute rolling window to tolerate AWS EventBridge / Netlify cron jitter (deduped for 55m via last_run_at)
  const autoScheduleResult = await runDueAutoSchedulesAutonomous(7).catch((err) => ({
    checked: 0,
    executed: [],
    error: err.message,
  }));
  console.log('[NetlifyCron] AutoSchedules:', JSON.stringify(autoScheduleResult));

  // 3. Execute due Approved Platform Jobs (Sarah auto-publish)
  const db = getDb();
  const dueJobs = db
    .prepare(`SELECT id, platform, scheduled_at FROM platform_jobs WHERE status = ?`)
    .all(JOB_STATUS.SCHEDULED);

  const now = Date.now();
  let executedJobs = 0;

  for (const job of dueJobs) {
    const t = new Date(job.scheduled_at).getTime();
    if (!Number.isNaN(t) && t <= now) {
      await executePlatformJob(job.id).catch((err) =>
        console.error(`[NetlifyCron] Job #${job.id} error:`, err.message)
      );
      executedJobs++;
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      autonomousMode: '24/7_serverless',
      durationMs: Date.now() - t0,
      hydration,
      autoSchedules: autoScheduleResult,
      platformJobs: { checked: dueJobs.length, executed: executedJobs },
      timestamp: new Date().toISOString(),
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

