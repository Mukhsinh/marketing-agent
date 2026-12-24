---
supabase:
  project_ref: "wbwabxsnkgepqdknfxho"
  url: "https://wbwabxsnkgepqdknfxho.supabase.co"
  anon_key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indid2FieHNua2dlcHFka25meGhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwNzU0MzEsImV4cCI6MjExMzY1MTQzMX0.1__q0tZ3z7NSFxbfdBOy386N0guvHTKlTreJLc46ylQ"
  service_role_key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indid2FieHNua2dlcHFka25meGhvIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5ODA3NTQzMSwiZXhwIjoyMTEzNjUxNDMxfQ.a5TVY2xqDIIV8ovDtSvfw9DjK7BP1xOnA0CuHtGKFvw"
  access_token: "MASUKKAN_SUPABASE_PERSONAL_ACCESS_TOKEN_DI_PENGATURAN"
  mcp_url: "https://mcp.supabase.com/mcp?project_ref=wbwabxsnkgepqdknfxho&features=docs%2Caccount%2Cdatabase%2Cdebugging%2Cdevelopment%2Cfunctions%2Cbranching%2Cfeedback%2Cnotebooks"

google_drive:
  enabled: false
  folder_id: "MASUKKAN_FOLDER_ID_GOOGLE_DRIVE_ANDA"
  webhook_url: "MASUKKAN_APPS_SCRIPT_WEBHOOK_ATAU_OAUTH_TOKEN_GDRIVE"
  access_token: ""

ai_agent:
  provider: "gemini"
  api_key: "MASUKKAN_GEMINI_API_KEY_NABIL_DI_SINI"
  model: "gemini-2.5-flash"

anjani_creative:
  provider: "gemini" # opsi: gemini | openrouter | openai
  gemini_api_key: "MASUKKAN_GEMINI_API_KEY_ANJANI_ATAU_KOSONGKAN_UNTUK_SHARE_NABIL"
  openrouter_api_key: "MASUKKAN_OPENROUTER_API_KEY_DI_SINI"
  openai_api_key: "MASUKKAN_OPENAI_CHATGPT_API_KEY_DI_SINI"
  model: "gemini-2.5-flash"

nano_banana:
  api_key: "MASUKKAN_NANO_BANANA_API_KEY_DI_SINI"
  model: "nano-banana-pro"
  endpoint_url: "https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict"

hasan_crm_ai:
  provider: "gemini" # opsi: gemini | openrouter | openai
  gemini_api_key: "MASUKKAN_GEMINI_API_KEY_HASAN_ATAU_SHARE_NABIL"
  openrouter_api_key: "MASUKKAN_OPENROUTER_API_KEY_HASAN"
  openai_api_key: "MASUKKAN_OPENAI_API_KEY_HASAN"
  model: "gemini-2.5-flash"
  whatsapp_enabled: false
  whatsapp_provider: "fonnte" # opsi: fonnte | wablas | wa_cloud_api | custom_webhook
  whatsapp_number: "085726112001"
  whatsapp_api_token: "MASUKKAN_TOKEN_WHATSAPP_GATEWAY_HASAN"
  whatsapp_endpoint: "https://api.fonnte.com/send"
  email_enabled: false
  email_from: "hasan@akapro.id"
  email_api_key: "MASUKKAN_RESEND_API_KEY_ATAU_WEBHOOK_EMAIL"

upload_post:
  api_key: "MASUKKAN_API_KEY_UPLOAD_POST_SARAH_DI_SINI"
  profile_user: "NAMA_PROFILE_MANAGED_USER_ANDA"
  default_platforms:
    - x
    - linkedin
    - facebook
    - instagram
    - tiktok
    - youtube
    - website

telegram:
  bot_token: "MASUKKAN_BOT_TOKEN_DIREKTUR_MUKHSIN"
  admin_chat_id: "MASUKKAN_CHAT_ID_TELEGRAM_MUKHSIN"
  require_approval: true

website_cms:
  type: "akapro_cms" # opsi: akapro_cms | wordpress | nextjs_webhook | webflow | custom
  endpoint_url: "https://www.akapro.id/api/articles"
  target_section_url: "https://www.akapro.id/#artikel"
  api_token: "MASUKKAN_API_TOKEN_AKAPRO_WEBSITE"
---

Catatan: Konfigurasi Mini Office AI PT. Akademi Profesional Indonesia (Nabil -> Anjani + Nano Banana -> Direktur Mukhsin -> Sarah). Semua indikator status Merah/Hijau diperbarui otomatis di Dashboard Admin.
