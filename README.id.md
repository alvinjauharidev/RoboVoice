# RoboVoice

> **Ekstensi Browser Terkontrol Suara** — Navigasi web tanpa tangan dengan perintah bahasa alami.

[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-blue?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)](https://developer.chrome.com/docs/extensions/reference/manifest)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

<p align="center">
  <img src="assets/icons/icon128.png" alt="RoboVoice Logo" width="100">
</p>

---

## Tentang RoboVoice

**RoboVoice** adalah ekstensi browser Chrome/Edge yang memungkinkan navigasi web tanpa tangan menggunakan perintah suara dalam **Bahasa Indonesia**. Dibangun dengan arsitektur Manifest V3 yang mengutamakan keamanan, menggabungkan interaksi suara Push-to-Talk, parsing intent bertenaga AI, dan resolver tujuan berlapis — semuanya dengan antarmuka monokrom yang elegan.

### Keunggulan Utama

- **Kontrol Suara Push-to-Talk** — Tahan tombol mikrofon dan berbicara secara natural
- **AI Intent Parser** — Memahami perintah bahasa Indonesia dengan dukungan multi-aksi
- **5-Layer Destination Resolver** — Resolusi URL cerdas tanpa kebijakan tebakan
- **Custom Macros** — Buat workflow seperti "Mode Coding" untuk membuka banyak situs sekaligus
- **Izin Minimal** — Hanya menggunakan `storage`, `tabs`, dan `activeTab`

---

## Arsitektur

```
┌─────────────────────────────────────────────────────────┐
│              Arsitektur RoboVoice                       │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐         │
│  │  Voice   │───▶│  AI      │───▶│ Actions  │         │
│  │  STT     │    │  Parser  │    │ Executor │         │
│  └──────────┘    └──────────┘    └──────────┘         │
│       │               │               │                │
│       ▼               ▼               ▼                │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐         │
│  │ Content  │    │ Resolver │    │ Storage  │         │
│  │ Script   │    │ (5-Layer)│    │ Manager  │         │
│  └──────────┘    └──────────┘    └──────────┘         │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Pipeline Pemrosesan

1. **Voice Capture** — Web Speech API dengan Content Script bridge
2. **Intent Parsing** — Pattern matching + pencarian custom command
3. **Action Validation** — Eksekusi whitelist-only (tanpa kode acak)
4. **Destination Resolution** — Resolver URL 5-lapis
5. **Browser Execution** — API Chrome Tabs/Windows

---

## Fitur

### Kontrol Suara

| Fitur | Deskripsi |
|-------|-----------|
| Push-to-Talk | Tahan tombol mikrofon untuk merekam, lepas untuk memproses |
| Real-time Feedback | Indikator status visual (Idle → Listening → Processing → Executing → Success/Error) |
| Text Fallback | Ketik perintah saat suara tidak tersedia |
| Dukungan Bahasa | Bahasa Indonesia (default) & English |

### 5-Layer Destination Resolver

| Prioritas | Lapis | Deskripsi |
|-----------|-------|-----------|
| 1 | **User Alias** | Alias kustom dari chrome.storage |
| 2 | **Built-in Registry** | 17+ website pra-konfigurasi |
| 3 | **Exact URL** | Link langsung http:// atau https:// |
| 4 | **Verified Domain** | Deteksi TLD valid (contoh: example.com) |
| 5 | **Search Fallback** | Pencarian Google untuk istilah tidak dikenal |

> **Aturan Keamanan:** Tidak pernah menebak domain — selalu jatuhkan ke pencarian untuk istilah yang tidak dikenal.

### Daftar Website Bawaan

| Website | Alias | URL |
|---------|-------|-----|
| Gemini AI | gemini, google gemini, gemini ai | gemini.google.com |
| YouTube | youtube, yt | youtube.com |
| GitHub | github, git hub, git | github.com |
| ChatGPT | chatgpt, chat gpt, openai | chatgpt.com |
| WhatsApp | whatsapp, wa, wa web | web.whatsapp.com |
| Gmail | gmail, email, mail | mail.google.com |
| TikTok | tiktok, tik tok, tt | tiktok.com |
| Instagram | instagram, ig, insta | instagram.com |
| Telegram | telegram, tele, tg | web.telegram.org |
| Facebook | facebook, fb | facebook.com |
| LinkedIn | linkedin | linkedin.com |
| Spotify | spotify | open.spotify.com |
| Canva | canva | canva.com |
| Stack Overflow | stackoverflow, stack overflow, so | stackoverflow.com |
| Wikipedia | wikipedia, wiki | wikipedia.org |
| Twitter/X | twitter, x | x.com |
| Google | google, gugle | google.com |

### Perintah Suara

| Perintah | Aksi |
|----------|------|
| `"Buka Gemini"` | Membuka gemini.google.com |
| `"Buka YouTube"` | Membuka youtube.com |
| `"Buka Gemini sebagai window"` | Membuka di window baru |
| `"Buka tab baru"` | Membuat tab baru |
| `"Buka window baru"` | Membuat window baru |
| `"Tutup tab"` | Menutup tab aktif |
| `"Pindah ke tab sebelumnya"` | Beralih ke tab sebelumnya |
| `"Pindah ke tab berikutnya"` | Beralih ke tab berikutnya |
| `"Reload halaman"` | Memuat ulang halaman |
| `"Kembali"` / `"Maju"` | Navigasi back/forward |
| `"Cari kalkulus"` | Pencarian Google "kalkulus" |
| `"Buka Gemini dan cari kalkulus"` | Multi-aksi: buka + cari |
| `"Mode Coding"` | Jalankan macro kustom |

### Custom Commands (Macros)

Buat workflow otomasi yang kuat:

- **"Mode Coding"** — Membuka GitHub, Stack Overflow, dan localhost:5173 di window baru
- **"Mode Meeting"** — Membuka Zoom, Google Calendar, dan Notion
- **"Mode Social"** — Membuka Instagram, Twitter, dan TikTok

---

## Instalasi

### Dari Sumber (Developer Mode)

1. Clone repository:
   ```bash
   git clone https://github.com/malvinjauhari/RoboVoice.git
   cd RoboVoice
   ```

2. Buka Chrome/Edge dan navigasi ke `chrome://extensions/`

3. Aktifkan **Developer Mode** (toggle di pojok kanan atas)

4. Klik **Load unpacked** dan pilih folder `RoboVoice`

5. Pin ekstensi dan klik ikon atau tekan `Alt+Shift+V`

### Mulai Cepat

1. Klik ikon RoboVoice di toolbar browser
2. Klik dan tahan tombol mikrofon
3. Ucapkan "Buka Gemini" (Membuka Gemini AI)
4. Lepas tombol untuk memproses perintah

---

## Konfigurasi

### Pengaturan Suara

- **Bahasa**: Beralih antara Bahasa Indonesia (`id-ID`) dan English (`en-US`)
- **Keyboard Shortcut**: `Alt+Shift+V` (default, bisa dikonfigurasi di Chrome)

### User Aliases

Tambahkan shortcut kustom melalui tab **Aliases**:

| Field | Deskripsi | Contoh |
|-------|-----------|--------|
| Name | Identifier shortcut | `yt` |
| URL | Tujuan target | `youtube.com` |
| Keywords | Pemicu alternatif (pisahkan koma) | `yt, utub` |

### Custom Commands

Buat macro melalui tab **Commands**:

| Field | Deskripsi | Contoh |
|-------|-----------|--------|
| Name | Nama tampilan | `Mode Coding` |
| Trigger | Frasa suara | `mode coding` |
| Mode | Buka di window/tab baru | `new_window` |
| Targets | Daftar situs (satu per baris) | `github`, `stackoverflow` |

---

## Keamanan

RoboVoice menerapkan kebijakan **zero arbitrary code execution**:

- **Whitelist Validation** — Hanya aksi yang sudah disetujui yang dapat dieksekusi
- **Tanpa Kode Eksternal** — Parser AI hanya menghasilkan objek terstruktur
- **Izin Minimal** — Tidak ada akses ke riwayat browsing, bookmark, atau jaringan
- **Content Script Isolation** — Pengenalan suara berjalan dalam konteks terisolasi

### Aksi yang Diizinkan

```javascript
const ALLOWED_ACTIONS = new Set([
  'open_website',
  'open_new_tab',
  'open_new_window',
  'close_tab',
  'switch_tab',
  'reload_page',
  'navigate',
  'search',
  'execute_custom_command'
]);
```

---

## Struktur Proyek

```
RoboVoice/
├── manifest.json              # Chrome Extension Manifest V3
├── README.md                  # Dokumentasi Bahasa Inggris
├── README.id.md               # Dokumentasi Bahasa Indonesia
├── LICENSE                    # Lisensi MIT
├── data/
│   └── websites.json          # Daftar Website Bawaan
├── assets/
│   └── icons/                 # Ikon ekstensi (16, 48, 128px)
└── src/
    ├── background/
    │   └── background.js      # Service Worker & routing perintah
    ├── voice/
    │   └── stt.js             # Push-to-Talk STT wrapper
    ├── ai/
    │   └── parser.js          # AI Intent Parser
    ├── resolver/
    │   └── resolver.js        # 5-Layer Destination Resolver
    ├── actions/
    │   ├── validator.js       # Whitelist Validator
    │   └── executor.js        # Chrome API Executor
    ├── popup/
    │   ├── popup.html         # Antarmuka UI
    │   ├── popup.css          # Sistem Desain Monokrom
    │   └── popup.js           # UI Controller
    ├── storage/
    │   └── store.js           # Storage Manager
    ├── content/
    │   └── content.js         # Content Script Bridge
    └── permissions/
        ├── permission.html    # UI Permintaan Izin
        └── permission.js      # Handler Izin
```

---

## Tech Stack

| Komponen | Teknologi |
|----------|-----------|
| Platform | Chrome Extension (Manifest V3) |
| Pengenalan Suara | Web Speech API |
| UI | Vanilla HTML/CSS/JS |
| Storage | chrome.storage.local |
| Desain | Apple-inspired Monochrome |
| Module System | ES Modules |

---

## Pengembangan

### Prasyarat

- Google Chrome atau Microsoft Edge (berbasis Chromium)
- Pengetahuan dasar tentang Chrome Extension APIs

### Menjalankan Lokal

1. Clone repository
2. Lakukan perubahan pada file sumber
3. Buka `chrome://extensions/`
4. Klik ikon refresh pada kartu ekstensi RoboVoice
5. Uji perubahan Anda

### Menambah Website Baru

Edit `data/websites.json`:

```json
{
  "namasitus": {
    "name": "Nama Tampilan",
    "url": "https://contoh.com",
    "aliases": ["alias1", "alias2"]
  }
}
```

---

## Kontribusi

Kontribusi sangat diterima! Silakan ikuti langkah-langkah berikut:

1. Fork repository
2. Buat branch fitur (`git checkout -b feature/fitur-luar-biasa`)
3. Commit perubahan Anda (`git commit -m 'Tambah fitur luar biasa'`)
4. Push ke branch (`git push origin feature/fitur-luar-biasa`)
5. Buka Pull Request

---

## Roadmap

- [ ] Dukungan multi-bahasa suara (English, Jawa, Sunda)
- [ ] Mode offline dengan pengenalan suara lokal
- [ ] Kategorisasi website dan folder macro
- [ ] Feedback suara (text-to-speech responses)
- [ ] Dukungan lintas-browser (Firefox, Safari)
- [ ] Saran perintah bertenaga AI

---

## Lisensi

Proyek ini dilisensikan di bawah Lisensi MIT — lihat file [LICENSE](LICENSE) untuk detail.

---

## Author

**Alvin Jauhari** — Full Stack Developer

<p align="center">
  <a href="https://github.com/malvinjauhari">
    <img src="https://github.com/malvinjauhari.png" width="80" style="border-radius:50%">
  </a>
</p>

---

<p align="center">
  <sub>Dibuat dengan ❤️ untuk browsing tanpa tangan</sub>
</p>
