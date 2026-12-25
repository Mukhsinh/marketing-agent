import fs from 'node:fs';
import path from 'node:path';
import { getUploadConfig, isPlaceholderValue } from '../config/markdownConfig.js';

/**
 * Google Drive Storage Service for Generated Media (Posters PNG & 30s Short Videos MP4)
 * Media files are stored in Google Drive (NOT Supabase) to keep Supabase lightweight & fast.
 * Supports:
 * 1. Google Apps Script Web App Webhook (easiest no-code setup for Google Drive folder upload)
 * 2. Direct Google Drive API v3 OAuth Access Token
 */

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);

export async function uploadAssetToGoogleDrive(localFilePath, mimeType = 'image/png', timeoutMs = IS_SERVERLESS ? 3500 : 15000) {
  if (!localFilePath || !fs.existsSync(localFilePath)) {
    return { uploaded: false, reason: 'File lokal tidak ditemukan.' };
  }

  const cfg = getUploadConfig();
  const gd = cfg.googleDrive || {};

  if (!gd.enabled) {
    return {
      uploaded: false,
      skipped: true,
      reason: 'Google Drive Storage belum diaktifkan di Pengaturan (tersimpan lokal di generated_assets/).',
    };
  }

  const fileName = path.basename(localFilePath);
  const fileBuffer = fs.readFileSync(localFilePath);

  // Mode A: Google Drive REST API v3 with OAuth Access Token
  if (!isPlaceholderValue(gd.accessToken)) {
    try {
      const metadata = {
        name: fileName,
        ...(gd.folderId && !isPlaceholderValue(gd.folderId) ? { parents: [gd.folderId] } : {}),
      };
      const boundary = 'akapro_gdrive_boundary_' + Date.now();
      const metaPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`;
      const mediaHeader = `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`;
      const ending = `\r\n--${boundary}--`;
      const body = Buffer.concat([
        Buffer.from(metaPart, 'utf8'),
        Buffer.from(mediaHeader, 'utf8'),
        fileBuffer,
        Buffer.from(ending, 'utf8'),
      ]);

      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gd.accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        signal: AbortSignal.timeout(Math.max(1500, timeoutMs)),
        body,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);

      return {
        uploaded: true,
        mode: 'gdrive_api_v3',
        fileId: data.id,
        url: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
      };
    } catch (err) {
      console.warn('[GoogleDrive] API v3 upload error:', err.message);
      return { uploaded: false, error: err.message };
    }
  }

  // Mode B: Google Apps Script Webhook URL (accepts base64 JSON and saves to Drive Folder)
  if (!isPlaceholderValue(gd.webhookUrl)) {
    try {
      const res = await fetch(gd.webhookUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(Math.max(1500, timeoutMs)),
        body: JSON.stringify({
          folderId: isPlaceholderValue(gd.folderId) ? '' : gd.folderId,
          fileName,
          mimeType,
          base64: fileBuffer.toString('base64'),
        }),
      });
      const text = await res.text();
      let data = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text.slice(0, 200) };
      }
      if (!res.ok || data.success === false || data.status === 'error' || data.error) {
        throw new Error(data.error || data.message || `HTTP ${res.status}: ${text.slice(0, 140)}`);
      }
      const fileUrl =
        data.url ||
        data.fileUrl ||
        data.webViewLink ||
        data.link ||
        (data.fileId || data.id ? `https://drive.google.com/file/d/${data.fileId || data.id}/view` : null);
      return {
        uploaded: true,
        mode: 'apps_script_webhook',
        fileId: data.fileId || data.id || null,
        url: fileUrl,
      };
    } catch (err) {
      console.warn('[GoogleDrive] Webhook upload error:', err.message);
      return { uploaded: false, error: err.message };
    }
  }

  return {
    uploaded: false,
    reason: 'Webhook URL atau OAuth Access Token Google Drive belum diisi di menu Pengaturan.',
  };
}

