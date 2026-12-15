# ShortsForge AI • Automated YouTube Shorts Generator & Uploader

ShortsForge AI is a fully automated system for creating and uploading **10 to 15-second YouTube Shorts** featuring live weather forecasts and viral trending topics.

It synthesizes broadcast-quality neural voiceovers, procedurally generated 1080×1920 vertical canvas cards, and synchronized kinetic subtitles—with **100% original, copyright-free content** and **hands-free automated YouTube uploads**.

---

## ⚡️ Key Features

- **10–15s YouTube Shorts Engine**: Strict 1080×1920 (9:16 vertical) resolution tailored for the YouTube Shorts algorithm.
- **100% Original & Copyright-Free**:
  - **No copyright risk**: Zero audio scraping or unauthorized video clipping.
  - **Studio Neural VoiceOver**: High-clarity synthesized narration via Microsoft Edge Neural TTS or OpenAI TTS.
  - **Dynamic Visual Graphics**: High-DPI procedural weather cards, live atmospheric gauges, and bold kinetic captions.
- **Multi-Niche Topic Automation**:
  - **🌤 Live Weather Flash**: Real-time temperatures (°C/°F), conditions, wind, and forecasts for rotating global capitals or user-selected cities (Open-Meteo API).
  - **🔥 Viral Trending Topics**: Real-time Google Trends RSS integration for breaking news and search volume insights.
- **Hands-Free Automated Uploading**:
  - Authorize your YouTube channel **once** via Google OAuth (`/auth/youtube`).
  - The background scheduler automatically generates and publishes Shorts on schedule without needing manual confirmation every time.
  - Automatically tags videos with `#Shorts`, `#weather`, and high-CTR metadata.
- **Cyberpunk Control Dashboard**:
  - Live 9:16 video player for instant previews.
  - One-click "Generate & Auto-Upload Short Now" action button.
  - YouTube connection status indicator.
  - City selector, voice picker, and privacy controls (`public`, `unlisted`, `private`).

---

## 🚀 Quick Start

### 1. Install Dependencies & FFmpeg
Ensure `ffmpeg` and `node` (v18+) are installed:
```bash
# macOS
brew install ffmpeg

# Clone & install dependencies
npm install
```

### 2. Configure Environment (`.env`)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Fill in your Google/YouTube OAuth Credentials:
```env
# Google Cloud Console (APIs & Services > Credentials > OAuth 2.0 Client ID)
YOUTUBE_CLIENT_ID=your_client_id_here.apps.googleusercontent.com
YOUTUBE_CLIENT_SECRET=your_client_secret_here
YOUTUBE_REDIRECT_URI=http://localhost:3000/oauth2callback

# Database (Optional, defaults to localhost:27017)
MONGODB_URI=mongodb://localhost:27017/yt-automation

# Server Port
PORT=3000
```

> **Note on Google Cloud Setup**:
> 1. In Google Cloud Console, enable **YouTube Data API v3**.
> 2. Create an **OAuth 2.0 Client ID** (Application type: *Web application*).
> 3. Add `http://localhost:3000/oauth2callback` under **Authorized redirect URIs**.

### 3. Start the Server
```bash
npm start
```
Open your browser at: **[http://localhost:3000](http://localhost:3000)**

### 4. Authorize Your YouTube Channel Once
1. On the dashboard header, click **"Connect Channel"** (or open `http://localhost:3000/auth/youtube`).
2. Log in with your Google account and grant YouTube upload permissions.
3. Once linked, the status badge turns **🟢 Connected**.
4. From now on, the scheduler will automatically upload shorts directly to your channel without prompting for permission!

---

## 📂 Architecture

```
├── public/
│   └── index.html               # Sleek glassmorphism studio dashboard
├── src/
│   ├── app.js                   # Express server, scheduler & API endpoints
│   ├── config/                  # Configuration & environment variables
│   ├── models/                  # MongoDB schemas (Video, Auth)
│   ├── modules/
│   │   ├── analyzer/
│   │   │   ├── weather.js       # Open-Meteo live weather data & script generation
│   │   │   └── trends.js        # Google Trends RSS fetcher
│   │   ├── voiceover/
│   │   │   └── index.js         # MsEdgeTTS neural speech & duration measurement
│   │   ├── generator/
│   │   │   └── shortsGenerator.js # 1080x1920 9:16 Sharp + FFmpeg synthesis
│   │   ├── optimizer/
│   │   │   └── index.js         # AI SEO titles, tags, and description generator
│   │   └── scheduler/
│   │       └── youtubeUploader.js # YouTube Data API v3 OAuth2 automatic uploader
│   └── utils/
│       └── logger.js            # Winston logging system
├── uploads/                     # Output directory for rendered shorts (.mp4)
└── temp/                        # Working directory for audio & frames
```

---

## 🛡 Copyright & Originality Guarantee
- All narration audio is synthesized on-demand via neural TTS.
- All visual cards and typography are procedurally drawn with Sharp SVG rendering.
- Ambient sounds are generated via procedural harmonic synthesis or pure voice narration.
- Zero copyrighted music, zero Content ID matches, 100% channel safety.
