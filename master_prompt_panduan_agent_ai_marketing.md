# Master Prompt & Blueprint: AI Marketing Automation Agent (Antigravity Ready)

> **Catatan Penggunaan:** Salin dan tempel seluruh bagian **Master Prompt** di bawah ini ke dalam workspace **Antigravity** Anda. Dokumen ini dirancang agar Antigravity dapat memahami arsitektur, aturan ketat (*critical constraints*), integrasi MCP, API, dashboard admin, CRM prospek, serta alur otorisasi Telegram secara menyeluruh.

---

## BAGIAN 1: MASTER PROMPT UNTUK ANTIGRAVITY

### 1. Tujuan Utama & Peran Sistem
Saya sedang membangun sistem **Agent AI Otomatisasi Marketing End-to-End** di dalam workspace ini yang dilengkapi dengan **Web Dashboard Admin** yang ramah pengguna (*user-friendly*). Sistem ini berfungsi untuk:
1. Membuat konten visual dan artikel/caption marketing profesional secara otomatis (dilengkapi **Call-to-Action / CTA** yang disesuaikan).
2. Mempublikasikan konten ke **seluruh media sosial** sekaligus **website/blog** saya dengan jadwal yang fleksibel per platform.
3. **Wajib meminta otorisasi/persetujuan (Human-in-the-Loop)** kepada saya melalui **Telegram Bot** sebelum konten dipublikasikan.
4. Menangani **tindak lanjut (auto follow-up)** atas prospek dan pertanyaan masuk secara otomatis serta menyimpan data prospek secara rapi di dalam database CRM internal.
5. Menyediakan **Dashboard Frontend Admin** dengan autentikasi login untuk mengelola API Key, integrasi MCP, pengaturan konten, antrean approval, database prospek, dan analitik statistik lengkap dari semua platform.

---

### 2. Alur Kerja (Exact Workflow)
1. **Input Topik & Penjadwalan:** Saya akan memberikan topik, target platform media sosial + website, tujuan CTA, dan waktu unggah spesifik (misal: *"Buat artikel & konten promo produk X dengan CTA ke WhatsApp/Website, upload ke X sekarang, tapi LinkedIn, Facebook, dan Website besok jam 18:00"*).
2. **Pembuatan Aset Visual (Built-in AI):** Sistem menghasilkan gambar AI berkualitas tinggi berdasarkan topik menggunakan kapabilitas *built-in image generation* (**Nano Banana / Nano Banana Pro**). **JANGAN** gunakan OpenAI, DALL-E, atau SDK pembuat gambar eksternal lainnya. Sistem membaca `style_reference.md` sebagai referensi gaya visual.
3. **Pembuatan Teks, Artikel & CTA (Built-in AI):** Sistem menggunakan kapabilitas *built-in AI text generation* untuk menulis judul menarik (*catchy*), artikel/caption profesional, tagar, dan **Call-to-Action (CTA)** yang relevan. Wajib membaca dan mematuhi aturan di `title_requirement.md` untuk setiap platform. **JANGAN** gunakan *placeholder* statis seperti `'Generated Image'`.
4. **Otorisasi Telegram (WAJIB Sebelum Posting):**
   - Sebelum mengeksekusi upload ke media sosial atau website, sistem mengirim pratinjau lengkap (Gambar + Judul + Caption/Artikel + CTA + Target Platform + Jadwal) ke **Telegram Bot** saya.
   - Pesan Telegram menyertakan tombol interaktif (*Inline Keyboard*): **[Approve & Schedule]**, **[Edit/Regenerate]**, dan **[Reject]**.
   - Posting **HANYA** dieksekusi setelah saya menekan tombol **Approve**.
5. **Eksekusi Upload & Sinkronisasi Website:** Setelah disetujui, sistem menggunakan package Node.js `upload-post` untuk mengunggah ke media sosial sesuai jadwal masing-masing platform, dan menggunakan REST API/Webhook (atau MCP) untuk menerbitkan artikel ke website saya.
6. **Auto Follow-Up & CRM Prospek:** Sistem memantau komentar/pesan/form prospek yang masuk (melalui Webhook/MCP), membalas pertanyaan umum secara otomatis sesuai basis pengetahuan bisnis, dan menyimpan data prospek (`nama`, `kontak`, `sumber platform`, `minat/pertanyaan`, `status`, `timestamp`) secara rapi ke database lokal (SQLite/PostgreSQL).

---

### 3. Critical Constraints (Aturan Ketat)
- **JANGAN** membuat atau meminta file `.env` untuk konfigurasi inti `upload-post` (semua konfigurasi inti dan API key **WAJIB** dapat dibaca dari file Markdown `.md` dan/atau diperbarui melalui Dashboard Frontend Admin yang kemudian menyinkronkannya kembali ke file `.md` / database terenkripsi).
- **JANGAN** gunakan API AI eksternal (seperti OpenAI/DALL-E). Gunakan kapabilitas *built-in* image & text generation.
- Mendukung jadwal terpisah dalam **satu kali eksekusi** (contoh: *immediate upload* untuk `x`, *delayed upload* untuk `linkedin`, `facebook`, dan `website`).

---

### 4. Platform yang Didukung
Sistem harus menerima dan menangani daftar platform berikut secara tepat:
```javascript
[
  'x', 'linkedin', 'facebook', 'instagram', 'tiktok',
  'youtube', 'pinterest', 'reddit', 'threads', 'bluesky',
  'website' // CMS seperti WordPress / Next.js / Webflow via API/MCP
]
```

---

### 5. Struktur File & File Markdown Wajib
Implementasikan logika untuk membaca dan menulis ke tiga file Markdown spesifik ini:
1. `style_reference.md`: Berisi URL gambar referensi tunggal (atau daftar referensi) untuk gaya visual AI image generator.
2. `upload_config.md`: Berisi konfigurasi `upload-post` (API Key, managed user profile, platform default), konfigurasi Telegram Bot (Bot Token, Admin Chat ID), dan endpoint Website CMS. **Jangan meminta API key di tempat lain.**
3. `title_requirement.md`: Berisi aturan format, batasan *tone*, ketentuan hashtag, serta **template/aturan CTA** untuk setiap platform media sosial dan artikel website.

---

### 6. Spesifikasi Kode & Arsitektur Backend (Node.js)
Tolong buatkan struktur proyek dan skrip Node.js yang lengkap, mencakup:
1. **`package.json` dependencies:** `upload-post`, markdown parser (`gray-matter` / `marked`), scheduling library (`node-schedule`), Telegram bot library (`telegraf` / `node-telegram-bot-api`), web framework (`express` atau `fastify` untuk API backend & melayani frontend), autentikasi (`jsonwebtoken`, `bcryptjs`), dan database lokal (`better-sqlite3` atau `sqlite3`).
2. **Parser Markdown:** Logika untuk membaca dan memperbarui `style_reference.md`, `upload_config.md`, dan `title_requirement.md`.
3. **Generator Konten:** Logika memanggil *built-in image generation* (Nano Banana/Pro) yang menyimpan output secara lokal + *built-in text generation* untuk `aiGeneratedTitle`, `aiGeneratedCaption`, dan `aiGeneratedCTA`.
4. **Telegram Approval Module:** Mengirim pratinjau media & teks dengan tombol inline callback untuk approve/reject sebelum scheduler dijalankan.
5. **Scheduling Logic:** Parsing waktu bahasa alami (contoh: `"now"`, `"tomorrow 6pm"`) menjadi jadwal eksekusi per platform.
6. **Upload Execution Logic (`upload-post`):** Gunakan gaya integrasi API berikut secara persis dan adaptasikan:

```javascript
import { UploadPost } from 'upload-post';

// API key WAJIB di-parse dari upload_config.md, BUKAN dari process.env
const uploader = new UploadPost(configFromMd.apiKey);

async function uploadMyPhotos(imagePaths, platformsList, aiGeneratedTitle, aiGeneratedCaption) {
  try {
    const result = await uploader.uploadPhotos(
      imagePaths, // Array path file lokal hasil Nano Banana
      {
        user: configFromMd.profileUser, // Di-parse dari upload_config.md
        title: aiGeneratedTitle,
        caption: aiGeneratedCaption, // Harus menyertakan aturan dari title_requirement.md + CTA
        platforms: platformsList
      }
    );
    console.log('Photo upload successful:', result);
    return result;
  } catch (error) {
    console.error('Photo upload failed:', error.message);
    throw error;
  }
}
```

---

### 7. Spesifikasi Frontend Dashboard Admin (User-Friendly)
Buatkan antarmuka web modern dan responsif (menggunakan Tailwind CSS + Chart.js/Recharts) yang dilindungi oleh **Halaman Login Administrator** dengan menu berikut:
1. **Overview & Analitik Marketing:**
   - Statistik lengkap lintas platform: Total Post, Impressions/Reach, Engagement Rate, Klik CTA, Jumlah Prospek Baru, dan Rasio Konversi.
   - Grafik performa per platform media sosial & website.
2. **Content Studio & Antrean Approval:**
   - Form mudah untuk membuat konten baru (input topik, pilih platform, atur jadwal per platform, pilih jenis CTA).
   - Status antrean: *Draft*, *Menunggu Approval Telegram*, *Terjadwal*, *Terpublikasi*, *Ditolak*.
3. **CRM Prospek & Auto Follow-Up:**
   - Tabel data prospek yang rapi (Filter berdasarkan sumber platform, status: *New / Contacted / Qualified / Closed*, fitur pencarian, dan ekspor CSV).
   - Pengaturan template & aturan AI untuk balasan otomatis (*auto follow-up*) pertanyaan masuk.
4. **Pengaturan & Integrasi (No-Code / Mudah Digunakan):**
   - Form input visual untuk **API Key `upload-post`**, **User Profile**, **Telegram Bot Token & Chat ID**, dan **API Website/CMS** (otomatis tersimpan ke `upload_config.md`).
   - Form pengaturan **Style Reference Image URL** (tersimpan ke `style_reference.md`) dan **Aturan Tone/Hashtag/CTA** (tersimpan ke `title_requirement.md`).
   - Panel **Integrasi MCP (Model Context Protocol)** untuk mengaktifkan/menonaktifkan server MCP, mengatur endpoint/command MCP, dan melihat status koneksi *real-time*.

---

## BAGIAN 2: BOILERPLATE FILE MARKDOWN WAJIB

Salin teks berikut ke masing-masing file `.md` di direktori root proyek Anda.

### 1. `style_reference.md`
```markdown
---
style_image_url: "https://example.com/path-to-your-brand-style-reference.jpg"
brand_colors:
  primary: "#0F172A"
  accent: "#3B82F6"
visual_mood: "Modern, bersih, profesional, high-contrast, pencahayaan studio"
aspect_ratios:
  default: "1:1"
  story_reels: "9:16"
  linkedin_website: "16:9"
---

Gunakan URL gambar di atas sebagai referensi utama komposisi, pencahayaan, dan gaya warna saat menghasilkan gambar baru menggunakan Nano Banana / Pro.
```

### 2. `upload_config.md`
```markdown
---
upload_post:
  api_key: "MASUKKAN_API_KEY_UPLOAD_POST_ANDA_DI_SINI"
  profile_user: "NAMA_PROFILE_MANAGED_USER_ANDA"
  default_platforms:
    - x
    - linkedin
    - facebook
    - instagram

telegram:
  bot_token: "MASUKKAN_BOT_TOKEN_DARI_BOTFATHER"
  admin_chat_id: "MASUKKAN_CHAT_ID_TELEGRAM_ANDA"
  require_approval: true

website_cms:
  type: "wordpress" # opsi: wordpress | nextjs_webhook | webflow | custom
  endpoint_url: "https://websiteanda.com/wp-json/wp/v2/posts"
  api_token: "MASUKKAN_APP_PASSWORD_ATAU_API_TOKEN_WEBSITE"
---

Catatan: File ini dibaca langsung oleh sistem dan dapat diperbarui melalui menu Pengaturan di Dashboard Admin.
```

### 3. `title_requirement.md`
```markdown
---
global_rules:
  language: "Bahasa Indonesia"
  brand_voice: "Profesional, ramah, persuasif, dan berorientasi solusi"
  require_cta: true
  default_cta: "Pelajari selengkapnya & konsultasi gratis melalui link di bio / website kami!"

platforms:
  x:
    max_length: 280
    tone: "Ringkas, punchy, langsung ke inti"
    max_hashtags: 2
    cta_style: "Balas 'INFO' atau klik link berikut:"
  linkedin:
    max_length: 1500
    tone: "Thought leadership, analitis, profesional"
    max_hashtags: 5
    cta_style: "Bagaimana pendapat Anda? Diskusi di komentar atau kunjungi website kami:"
  instagram:
    max_length: 2200
    tone: "Visual, inspiratif, engaging dengan baris yang rapi"
    max_hashtags: 10
    cta_style: "Simpan postingan ini & klik link di bio untuk info lengkap!"
  facebook:
    max_length: 1000
    tone: "Informatif, bersahabat, mudah dibagikan"
    max_hashtags: 4
    cta_style: "Hubungi kami melalui pesan atau kunjungi:"
  website:
    format: "Artikel SEO (H1, H2, H3, paragraf pendek, bullet points)"
    min_words: 500
    cta_style: "Tombol/Banner CTA di akhir artikel menuju halaman kontak/produk."
---
```

---

## BAGIAN 3: PANDUAN INTEGRASI MCP & API KEYS

### A. Integrasi API Keys yang Dibutuhkan
1. **Upload Post (`upload-post`):**
   - Daftar/login ke dashboard penyedia layanan `upload-post`.
   - Buat **Managed User Profile** dan hubungkan seluruh akun media sosial Anda (`x`, `linkedin`, `facebook`, `instagram`, `tiktok`, dll.).
   - Salin **API Key** dan masukkan ke `upload_config.md` (atau lewat Dashboard Admin).
2. **Telegram Bot (Otorisasi):**
   - Buka Telegram, cari **@BotFather**, ketik `/newbot`, ikuti instruksi hingga mendapat **Bot Token**.
   - Cari **@userinfobot** di Telegram dan tekan *Start* untuk mendapatkan **Admin Chat ID** Anda.
   - Masukkan keduanya ke `upload_config.md`.
3. **Website / CMS:**
   - Untuk **WordPress**: Masuk ke *Users > Profile > Application Passwords*, buat password baru untuk agent AI.
   - Untuk **Website Custom (Next.js/Laravel/dll)**: Buat endpoint `POST /api/articles` yang dilindungi Bearer Token.

### B. Panduan Integrasi MCP (Model Context Protocol)
Tambahkan konfigurasi MCP di Antigravity (atau file `mcp_config.json`) agar agent AI dapat berinteraksi langsung dengan database prospek, Telegram, dan sistem file secara terstandar:

```json
{
  "mcpServers": {
    "filesystem-marketing": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "./"]
    },
    "sqlite-crm": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-sqlite", "--db-path", "./data/marketing_crm.db"]
    },
    "fetch-website-analytics": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-fetch"]
    }
  }
}
```
*Manfaat:* Dengan MCP di atas, agent AI dapat membaca/menulis data prospek di SQLite secara langsung, memeriksa file `.md`, dan menarik data analitik web secara otomatis.

---

## BAGIAN 4: CARA MENJALANKAN DARI TERMINAL (CLI)

### 1. Instalasi & Menjalankan Dashboard Admin + Bot Telegram
```bash
npm install
npm run start
```
Setelah berjalan, buka browser di `http://localhost:3000` dan login menggunakan kredensial administrator yang Anda atur pada saat inisialisasi pertama.

### 2. Menjalankan Pembuatan & Penjadwalan Konten via Argumen CLI
Anda tetap dapat memicu agent langsung dari terminal dengan melewatkan topik, platform, dan waktu sebagai argumen:

```bash
node agent.js \
  --topic "Tips Meningkatkan Efisiensi Bisnis dengan Otomatisasi AI 2026" \
  --platforms "x:now,linkedin:tomorrow 6pm,facebook:tomorrow 6pm,website:tomorrow 6pm" \
  --cta "Kunjungi website kami untuk demo gratis!"
```

*Alur yang terjadi:*
1. Agent membaca `style_reference.md`, `upload_config.md`, dan `title_requirement.md`.
2. Agent membuat gambar lokal (Nano Banana/Pro) + judul, caption, artikel website, dan CTA.
3. Agent mengirim pratinjau ke **Telegram Anda**.
4. Setelah Anda menekan **Approve**, `x` langsung terpublikasi saat itu juga, sementara `linkedin`, `facebook`, dan `website` masuk ke antrean `node-schedule` untuk besok pukul 18:00.