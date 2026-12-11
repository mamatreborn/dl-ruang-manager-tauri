# DL Ruang Manager (Tauri 2 + Rust + TypeScript)

Aplikasi **Multi-AI Account Manager** dan **Personal AI Agent Workspace** dengan antarmuka penuh Bahasa Indonesia, siap dikompilasi menjadi **APK Android** maupun aplikasi Desktop.

## Fitur Utama yang Diimplementasikan
1. **Multi-Account Manager (8 Layanan)**: Muse (Meta), Hark, Cue, Xiaodou (Doubao), ChatGPT / Dot, API Kompatibel OpenAI, CLI Lokal, dan Situs Kustom (Claude, Gemini) dengan isolasi sesi.
2. **Quick Switcher**: Chip perpindahan cepat di bilah atas + filter akun + pintasan keyboard `Ctrl/⌘ + 1–9`.
3. **Grup Multi-AI**: Mendukung Mode **Paralel**, **Tinjauan (Review)**, dan **Relai A2A**, lengkap dengan `@anggota`, `@saluran`, `@semua`, serta Pintasan Prompt.
4. **Proxy Pool & Jalur Ganda**: VMess, VLESS, Shadowsocks, Trojan, Hysteria2, TUIC, impor Clash/Base64, uji latensi, dan Two-Hop Relay.
5. **Sinkronisasi Terenkripsi (AES-256-GCM)**: Ekspor & impor file cadangan `.dlam`, kode pairing LAN, WebDAV, dan Cloudflare Worker.
6. **Global Notebook & Browser Internal WebView**: Catatan Markdown dengan izin baca/tulis AI serta browser WebView dengan tombol Kembali, Maju, Muat Ulang, Tutup, dan penyimpanan unduhan ke folder `Download` Android.
7. **Ekstensi Pendamping Chrome**: Tersedia di folder `browser-extension/`.

## Cara Kompilasi Menjadi File APK Android
1. Pastikan **Node.js (v18+)**, **Rust (`rustup`)**, **Android Studio (SDK & NDK)**, dan **JDK 17** sudah terpasang.
2. Tambahkan target kompilasi Rust untuk Android:
   ```bash
   rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
   ```
3. Instal dependensi proyek dan inisialisasi proyek Android Tauri 2:
   ```bash
   npm install
   npm run android:init
   ```
4. Bangun file **APK Android**:
   ```bash
   npm run android:build
   ```
   File `.apk` hasil kompilasi akan tersedia di:
   `src-tauri/gen/android/app/build/outputs/apk/universal/release/`
