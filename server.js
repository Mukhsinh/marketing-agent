import { createApp } from './src/app.js';
import { initTelegramBot } from './src/services/telegramService.js';
import { restorePendingScheduledJobs } from './src/services/schedulerService.js';
import { restoreAutoSchedules } from './src/services/autoScheduleService.js';

const PORT = Number(process.env.PORT) || 3000;
const app = createApp();

app.listen(PORT, async () => {
  console.log(`\n=============================================================`);
  console.log(`🚀 E-OFFICE — PT. Akademi Profesional Indonesia berjalan di:`);
  console.log(`   http://localhost:${PORT}`);
  console.log(`=============================================================\n`);

  // Restore pending scheduled platform jobs, recurring auto-schedules & start Telegram Bot listener
  restorePendingScheduledJobs();
  restoreAutoSchedules();
  await initTelegramBot();
});
