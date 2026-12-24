# marketing-agent

**E-OFFICE — PT. Akademi Profesional Indonesia (AKAPRO)**
End-to-End Marketing Automation Suite with 5-Role Virtual E-Office Workflow, Nano Banana Infographic & 30s Short Video Generator, Telegram Director Approval, Multi-Platform Publishing (`www.akapro.id/#artikel` & Social Media), Supabase Cloud Sync, Google Drive Media Storage, and Automated CRM Follow-Up (WhatsApp, Chat & Email).

## Fitur Utama
- **E-Office 5 Pegawai Virtual:** Nabil (Riset & Regulasi RS), Anjani (Kreatif, Artikel Majalah, Poster Infografis & Video Short 30 Detik via Nano Banana), Mukhsin Hadi (Direktur — Otorisasi Approve/Feedback Revisi Otomatis/Tolak), Sarah (Distribusi & Auto-Posting), dan Hasan (CRM, Evaluasi Strategis & Auto Follow-Up WhatsApp/Email).
- **Supabase Cloud + Google Drive Storage:** Data analitik, CRM prospek, jadwal, dan integrasi tersinkronisasi ke Supabase (`supabase_schema.sql`), sedangkan file gambar poster PNG & video MP4 disimpan ke Google Drive.
- **Siap Deploy 24/7 di Netlify:** Dilengkapi `netlify.toml`, `netlify/functions/api.mjs` (`serverless-http`), dan `netlify/functions/scheduled-runner.mjs` untuk eksekusi jadwal otomatis 24 jam non-stop.

## Menjalankan Secara Lokal
```bash
npm install
npm start
```
Buka browser ke `http://localhost:3000`.

## Deploy ke Netlify (24 Jam Non-Stop)
1. Hubungkan repositori GitHub ini (`https://github.com/Mukhsinh/marketing-agent`) di dashboard **Netlify** (`Add new site → Import an existing project`).
2. Netlify otomatis membaca `netlify.toml` (`publish = "public"`, `functions = "netlify/functions"`).
3. Setelah aktif, masuk ke menu **Pengaturan API & MCP** (`/pengaturan`) untuk memasang API Key Gemini, OpenRouter/ChatGPT, Nano Banana, Upload-Post, Telegram Bot, Google Drive, dan WhatsApp Gateway.

---
*developed by mukhsinhadi @2026*

