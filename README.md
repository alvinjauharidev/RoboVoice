# RoboVoice

> **Voice-Controlled Browser Extension** — Navigate the web hands-free with natural language commands.

[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-blue?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)](https://developer.chrome.com/docs/extensions/reference/manifest)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

<p align="center">
  <img src="assets/icons/icon128.png" alt="RoboVoice Logo" width="100">
</p>

---

## Overview

**RoboVoice** is a Chrome/Edge browser extension that enables hands-free browsing through voice commands in **Bahasa Indonesia**. Built on Manifest V3 with a security-first architecture, it combines Push-to-Talk voice interaction, AI-powered intent parsing, and a layered destination resolver — all wrapped in a sleek, monochrome UI.

### Key Highlights

- **Push-to-Talk Voice Control** — Hold the mic button and speak naturally
- **AI Intent Parser** — Understands Indonesian commands with multi-action support
- **5-Layer Destination Resolver** — Intelligent URL resolution with zero-guess policy
- **Custom Macros** — Create workflows like "Mode Coding" to open multiple sites at once
- **Minimal Permissions** — Only `storage`, `tabs`, and `activeTab`

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    RoboVoice Architecture                │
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

### Processing Pipeline

1. **Voice Capture** — Web Speech API with Content Script bridge
2. **Intent Parsing** — Pattern matching + custom command lookup
3. **Action Validation** — Whitelist-only execution (no arbitrary code)
4. **Destination Resolution** — 5-layer URL resolver
5. **Browser Execution** — Chrome Tabs/Windows API

---

## Features

### Voice Control

| Feature | Description |
|---------|-------------|
| Push-to-Talk | Hold mic button to record, release to process |
| Real-time Feedback | Visual state indicators (Idle → Listening → Processing → Executing → Success/Error) |
| Text Fallback | Type commands when voice isn't available |
| Language Support | Bahasa Indonesia (default) & English |

### 5-Layer Destination Resolver

| Priority | Layer | Description |
|----------|-------|-------------|
| 1 | **User Alias** | Custom aliases from chrome.storage |
| 2 | **Built-in Registry** | 17+ pre-configured websites |
| 3 | **Exact URL** | Direct http:// or https:// links |
| 4 | **Verified Domain** | Valid TLD detection (e.g., example.com) |
| 5 | **Search Fallback** | Google search for unknown terms |

> **Safety Rule:** Never guesses domains — always falls back to search for unrecognized terms.

### Built-in Website Registry

| Website | Aliases | URL |
|---------|---------|-----|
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

### Voice Commands

| Command | Action |
|---------|--------|
| `"Buka Gemini"` | Opens gemini.google.com |
| `"Buka YouTube"` | Opens youtube.com |
| `"Buka Gemini sebagai window"` | Opens in new window |
| `"Buka tab baru"` | Creates new tab |
| `"Buka window baru"` | Creates new window |
| `"Tutup tab"` | Closes current tab |
| `"Pindah ke tab sebelumnya"` | Switch to previous tab |
| `"Pindah ke tab berikutnya"` | Switch to next tab |
| `"Reload halaman"` | Refreshes current page |
| `"Kembali"` / `"Maju"` | Navigate back/forward |
| `"Cari kalkulus"` | Google search for "kalkulus" |
| `"Buka Gemini dan cari kalkulus"` | Multi-action: open + search |
| `"Mode Coding"` | Execute custom macro |

### Custom Commands (Macros)

Create powerful automation workflows:

- **"Mode Coding"** — Opens GitHub, Stack Overflow, and localhost:5173 in a new window
- **"Mode Meeting"** — Opens Zoom, Google Calendar, and Notion
- **"Mode Social"** — Opens Instagram, Twitter, and TikTok

---

## Installation

### From Source (Developer Mode)

1. Clone the repository:
   ```bash
   git clone https://github.com/malvinjauhari/RoboVoice.git
   cd RoboVoice
   ```

2. Open Chrome/Edge and navigate to `chrome://extensions/`

3. Enable **Developer Mode** (toggle in top-right corner)

4. Click **Load unpacked** and select the `RoboVoice` folder

5. Pin the extension and click the icon or press `Alt+Shift+V`

### Quick Start

1. Click the RoboVoice icon in your browser toolbar
2. Click and hold the microphone button
3. Say "Buka Gemini" (Opens Gemini AI)
4. Release the button to process the command

---

## Configuration

### Voice Settings

- **Language**: Switch between Bahasa Indonesia (`id-ID`) and English (`en-US`)
- **Keyboard Shortcut**: `Alt+Shift+V` (default, configurable in Chrome)

### User Aliases

Add custom shortcuts via the **Aliases** tab:

| Field | Description | Example |
|-------|-------------|---------|
| Name | Shortcut identifier | `yt` |
| URL | Target destination | `youtube.com` |
| Keywords | Alternative triggers (comma-separated) | `yt, utub` |

### Custom Commands

Create macros via the **Commands** tab:

| Field | Description | Example |
|-------|-------------|---------|
| Name | Display name | `Mode Coding` |
| Trigger | Voice phrase | `mode coding` |
| Mode | Open in new window/tab | `new_window` |
| Targets | List of sites (one per line) | `github`, `stackoverflow` |

---

## Security

RoboVoice follows a **zero arbitrary code execution** policy:

- **Whitelist Validation** — Only pre-approved actions can execute
- **No External Code** — AI parser outputs structured objects only
- **Minimal Permissions** — No access to browsing history, bookmarks, or network
- **Content Script Isolation** — Voice recognition runs in isolated context

### Allowed Actions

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

## Project Structure

```
RoboVoice/
├── manifest.json              # Chrome Extension Manifest V3
├── README.md                  # English documentation
├── README.id.md               # Bahasa Indonesia documentation
├── LICENSE                    # MIT License
├── data/
│   └── websites.json          # Built-in Website Registry
├── assets/
│   └── icons/                 # Extension icons (16, 48, 128px)
└── src/
    ├── background/
    │   └── background.js      # Service Worker & command routing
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
    │   ├── popup.html         # UI Interface
    │   ├── popup.css          # Monochrome Design System
    │   └── popup.js           # UI Controller
    ├── storage/
    │   └── store.js           # Storage Manager
    ├── content/
    │   └── content.js         # Content Script Bridge
    └── permissions/
        ├── permission.html    # Permission Request UI
        └── permission.js      # Permission Handler
```

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| Platform | Chrome Extension (Manifest V3) |
| Voice Recognition | Web Speech API |
| UI | Vanilla HTML/CSS/JS |
| Storage | chrome.storage.local |
| Design | Apple-inspired Monochrome |
| Module System | ES Modules |

---

## Development

### Prerequisites

- Google Chrome or Microsoft Edge (Chromium-based)
- Basic knowledge of Chrome Extension APIs

### Running Locally

1. Clone the repository
2. Make changes to the source files
3. Go to `chrome://extensions/`
4. Click the refresh icon on the RoboVoice extension card
5. Test your changes

### Adding New Websites

Edit `data/websites.json`:

```json
{
  "sitename": {
    "name": "Display Name",
    "url": "https://example.com",
    "aliases": ["alias1", "alias2"]
  }
}
```

---

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## Roadmap

- [ ] Multi-language voice support (English, Javanese, Sundanese)
- [ ] Offline mode with local speech recognition
- [ ] Website categorization and folder macros
- [ ] Voice feedback (text-to-speech responses)
- [ ] Cross-browser support (Firefox, Safari)
- [ ] AI-powered command suggestions

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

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
  <sub>Built with ❤️ for hands-free browsing</sub>
</p>
