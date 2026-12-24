#!/usr/bin/env node
/**
 * CLI Runner untuk AI Marketing Automation Agent
 * Contoh Penggunaan (sesuai Master Prompt Bagian 4):
 *
 * node agent.js \
 *   --topic "Tips Meningkatkan Efisiensi Bisnis dengan Otomatisasi AI 2026" \
 *   --platforms "x:now,linkedin:tomorrow 6pm,facebook:tomorrow 6pm,website:tomorrow 6pm" \
 *   --cta "Kunjungi website kami untuk demo gratis!"
 */

import { getDb, logActivity } from './src/db/database.js';
import { SUPPORTED_PLATFORMS, CAMPAIGN_STATUS, JOB_STATUS } from './src/constants.js';
import { getUploadConfig, getStyleReference, getTitleRequirement } from './src/config/markdownConfig.js';
import { generateCampaignContent } from './src/services/contentGenerator.js';
import { generateVisualAsset } from './src/services/imageGenerator.js';
import { parseCliPlatformsArg, parseScheduleExpression } from './src/services/scheduleParser.js';
import { sendCampaignApprovalPreview, initTelegramBot, handleCampaignApproval } from './src/services/telegramService.js';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || !args.topic) {
    console.log(`
🤖 Antigravity AI Marketing Automation Agent (CLI)
--------------------------------------------------
Penggunaan:
  node agent.js --topic "<Topik>" --platforms "<platform:waktu,...>" [--cta "<Teks CTA>"] [--cta-url "<URL>"] [--ratio "1:1|9:16|16:9"] [--auto-approve]

Contoh:
  node agent.js \\
    --topic "Tips Meningkatkan Efisiensi Bisnis dengan Otomatisasi AI 2026" \\
    --platforms "x:now,linkedin:tomorrow 6pm,facebook:tomorrow 6pm,website:tomorrow 6pm" \\
    --cta "Kunjungi website kami untuk demo gratis!"
`);
    process.exit(args.help ? 0 : 1);
  }

  console.log('\n📖 [1/4] Membaca konfigurasi dari style_reference.md, upload_config.md, dan title_requirement.md...');
  const styleRef = getStyleReference();
  const uploadCfg = getUploadConfig();
  const titleReq = getTitleRequirement();
  console.log(`   • Style Mood   : ${styleRef.data?.visual_mood}`);
  console.log(`   • Brand Voice  : ${titleReq.data?.global_rules?.brand_voice}`);
  console.log(`   • Telegram Auth: ${uploadCfg.telegram.requireApproval ? 'WAJIB Approval' : 'Opsional'}`);

  const parsedPlatforms = parseCliPlatformsArg(
    args.platforms || (uploadCfg.defaultPlatforms || ['x', 'linkedin', 'website']).map((p) => `${p}:now`).join(',')
  ).filter((item) => SUPPORTED_PLATFORMS.includes(item.platform));

  if (!parsedPlatforms.length) {
    console.error('❌ Tidak ada platform valid yang dipilih. Platform didukung:', SUPPORTED_PLATFORMS.join(', '));
    process.exit(1);
  }

  const platformNames = parsedPlatforms.map((p) => p.platform);

  console.log('\n✍️  [2/4] Menghasilkan judul, caption, artikel SEO website, hashtag & CTA (Built-in AI)...');
  const generated = generateCampaignContent({
    topic: args.topic,
    platforms: platformNames,
    ctaGoal: args.cta || '',
    ctaUrl: args['cta-url'] || '',
  });
  console.log(`   • Judul Utama  : ${generated.aiGeneratedTitle}`);
  console.log(`   • Artikel SEO  : ${generated.websiteArticle.wordCount} kata`);

  console.log('\n🎨 [3/4] Menghasilkan aset visual lokal (Nano Banana Pro Pipeline)...');
  const visual = await generateVisualAsset({
    topic: args.topic,
    title: generated.aiGeneratedTitle,
    cta: generated.aiGeneratedCTA,
    aspectRatio: args.ratio || styleRef.data?.aspect_ratios?.default || '1:1',
    platforms: platformNames,
  });
  console.log(`   • File Visual  : ${visual.localPath} (${visual.width}x${visual.height})`);

  const db = getDb();
  const info = db
    .prepare(`
      INSERT INTO campaigns (
        topic, cta_goal, cta_url, aspect_ratio, image_path, image_url,
        ai_title, ai_summary, ai_article_md, ai_article_html,
        platform_contents_json, status, created_by
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'cli')
    `)
    .run(
      args.topic,
      generated.aiGeneratedCTA,
      args['cta-url'] || '',
      visual.aspectRatio,
      visual.localPath,
      visual.publicUrl,
      generated.aiGeneratedTitle,
      generated.aiGeneratedSummary,
      generated.websiteArticle.markdown,
      generated.websiteArticle.html,
      JSON.stringify(generated.platformContents),
      CAMPAIGN_STATUS.PENDING_APPROVAL
    );

  const campaignId = Number(info.lastInsertRowid);

  const insertJob = db.prepare(`
    INSERT INTO platform_jobs (
      campaign_id, platform, schedule_raw, scheduled_at, status,
      title, caption, hashtags, cta_text
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  console.log('\n🗓️  Jadwal Publikasi Per Platform:');
  for (const item of parsedPlatforms) {
    const parsedTime = parseScheduleExpression(item.scheduleRaw);
    const pc = generated.platformContents[item.platform];
    insertJob.run(
      campaignId,
      item.platform,
      parsedTime.raw,
      parsedTime.iso,
      JOB_STATUS.PENDING_APPROVAL,
      pc?.title || generated.aiGeneratedTitle,
      pc?.caption || generated.aiGeneratedSummary,
      (pc?.hashtags || []).join(' '),
      pc?.cta || generated.aiGeneratedCTA
    );
    console.log(`   • ${item.platform.toUpperCase().padEnd(10)} -> ${parsedTime.raw} (${parsedTime.date.toLocaleString('id-ID')})`);
  }

  logActivity(db, 'cli', `Kampanye #${campaignId} Dibuat via CLI`, `Topik: "${args.topic}"`);

  console.log('\n📲 [4/4] Mengirim pratinjau otorisasi ke Telegram Bot...');
  if (args['auto-approve']) {
    const res = await handleCampaignApproval(campaignId, 'cli:auto-approve');
    console.log('✅ Auto-approved! Hasil eksekusi:');
    for (const line of res.summaryLines) console.log(`   ${line}`);
    process.exit(0);
  }

  const tgRes = await sendCampaignApprovalPreview(campaignId);
  if (tgRes.sent) {
    console.log(`✅ Pratinjau terkirim ke Telegram Chat ID ${tgRes.chatId} (Message ID: ${tgRes.messageId}).`);
    console.log('⏳ Menunggu Anda menekan tombol [Approve & Schedule] di Telegram (atau buka Dashboard Admin di http://localhost:3000)...');
    await initTelegramBot();
  } else {
    console.log(`ℹ️  ${tgRes.message}`);
    console.log(`👉 Kampanye #${campaignId} telah tersimpan di SQLite & siap ditinjau di Dashboard Admin (http://localhost:3000).`);
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('❌ Error menjalankan CLI agent:', err);
  process.exit(1);
});

