import { getDb } from '../../src/db/database.js';
import { executePlatformJob } from '../../src/services/schedulerService.js';
import { JOB_STATUS } from '../../src/constants.js';

/**
 * Netlify 24/7 Non-Stop Scheduled Function
 * Runs every 15 minutes to execute due approved social media & website posts
 * even when running completely serverless on Netlify.
 */
export const config = {
  schedule: '*/15 * * * *',
};

export default async function handler() {
  const db = getDb();
  const dueJobs = db
    .prepare(`SELECT id, platform, scheduled_at FROM platform_jobs WHERE status = ?`)
    .all(JOB_STATUS.SCHEDULED);

  const now = Date.now();
  let executed = 0;

  for (const job of dueJobs) {
    const t = new Date(job.scheduled_at).getTime();
    if (!Number.isNaN(t) && t <= now) {
      await executePlatformJob(job.id).catch((err) =>
        console.error(`[NetlifyCron] Job #${job.id} error:`, err.message)
      );
      executed++;
    }
  }

  return new Response(
    JSON.stringify({ ok: true, checked: dueJobs.length, executed, timestamp: new Date().toISOString() }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}
