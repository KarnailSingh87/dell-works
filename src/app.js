const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const schedule = require('node-schedule');
const { google } = require('googleapis');

const logger = require('./utils/logger');
const config = require('./config');
const { fetchWeatherReport, DEFAULT_CITIES, REGIONAL_CITIES } = require('./modules/analyzer/weather');
const { fetchTrendingTopics, createTrendingReport } = require('./modules/analyzer/trends');
const { getUniversalTrendingReport, CATEGORIES } = require('./modules/analyzer/universalTrends');
const { generateVoiceOver } = require('./modules/voiceover');
const { generateShortVideo } = require('./modules/generator/shortsGenerator');
const { generateShortMetadata } = require('./modules/optimizer');
const { createRealVideoShort } = require('./modules/generator/realVideoShorts');
const { createDocumentaryShort } = require('./modules/generator/docVisuals');
const { CARTOON_SAGAS, getAllSagas, getSagaById, getPart } = require('./modules/generator/cartoonStories');
const { createCartoonShort } = require('./modules/generator/cartoonEngine');
const { getUnifiedLiveTrends } = require('./modules/analyzer/multiSourceTrends');
const { searchPublicApis, getPublicApiLiveFeed } = require('./modules/analyzer/publicApiFetcher');
const { generateScriptWithGemini, generateSEOWithGemini, isGeminiConfigured } = require('./modules/generator/geminiGenerator');
const { createAiTrendShort } = require('./modules/generator/aiTrendShorts');
const { checkYouTubeConnection, uploadVideo, getAuthenticatedOAuth2Client } = require('./modules/scheduler/youtubeUploader');

const Video = require('./models/Video');
const Auth = require('./models/Auth');

const app = express();
app.use(express.json());
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));
app.get('/', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.use('/uploads', express.static(path.resolve('uploads')));

// Ensure required directories exist (skip/ignore on read-only serverless filesystems like Vercel)
if (!process.env.VERCEL) {
  ['uploads', 'temp', 'logs'].forEach(dir => {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    } catch (_) {}
  });
}

// Settings file persistence
const SETTINGS_FILE = path.resolve('automation_settings.json');
const getSettings = () => {
  const defaults = {
    mode: 'viral_mix', // 'viral_mix' (Gaming, Tech, Sports, Entertainment, Facts, News) | 'weather'
    region: 'india',  // 'india' | 'global' | 'us'
    city: '',        // empty for auto-rotate, or city name
    autoUpload: true,
    privacyStatus: 'public', // 'public' | 'unlisted' | 'private'
    voice: 'en-IN-PrabhatNeural',
    intervalHours: 6
  };
  if (fs.existsSync(SETTINGS_FILE)) {
    try {
      return { ...defaults, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) };
    } catch (e) {}
  }
  return defaults;
};

const saveSettings = (newSettings) => {
  const merged = { ...getSettings(), ...newSettings };
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(merged, null, 2));
  return merged;
};

// Database Connection with graceful fallback
let isDbConnected = false;
mongoose.connect(config.database.uri)
  .then(() => {
    isDbConnected = true;
    logger.info('Connected to MongoDB');
  })
  .catch(err => {
    logger.warn('MongoDB connection issue: %s. Using file-backed storage fallback.', err.message);
  });

// OAuth2 Client Setup
const getOAuth2Client = () => {
  return new google.auth.OAuth2(
    config.youtube.clientId,
    config.youtube.clientSecret,
    config.youtube.redirectUri
  );
};

/**
 * Main Shorts Creation & Upload Pipeline
 */
const runShortsCycle = async (customOptions = {}) => {
  const settings = { ...getSettings(), ...customOptions };
  const cycleId = Date.now();
  logger.info('=== Starting YouTube Shorts Cycle #%s ===', cycleId);
  logger.info('Settings: Mode=%s, City=%s, AutoUpload=%s, Privacy=%s', 
    settings.mode, settings.city || 'Auto-Rotate', settings.autoUpload, settings.privacyStatus);

  try {
    // 1. Fetch Topic Data (Universal Mixed Trending: Gaming, Tech, Sports, Cinema, Facts, News)
    const currentRegion = settings.region || 'india';
    let reportData;
    if (settings.mode === 'weather') {
      reportData = await fetchWeatherReport(settings.city, currentRegion);
    } else {
      // Default: Universal Mixed Viral Trends (Gaming, Tech, Sports, Entertainment, Facts, News)
      reportData = await getUniversalTrendingReport({ region: currentRegion, mode: settings.mode });
    }

    logger.info('Topic ready: %s', reportData.type === 'weather' ? `${reportData.city} Weather` : reportData.title);

    // 2. Generate Optimized Metadata
    const metadata = await generateShortMetadata(reportData);
    logger.info('Generated SEO Title: %s', metadata.title);

    // 3. Generate VoiceOver (10-15s speech)
    const voiceover = await generateVoiceOver(reportData.script, {
      id: cycleId,
      voice: settings.voice
    });

    // 4. Generate 9:16 Vertical Short Video (1080x1920)
    const videoResult = await generateShortVideo(reportData, voiceover, { id: cycleId });

    // 5. Create Video Record
    const videoRecordData = {
      videoId: `SHORT_${cycleId}`,
      title: metadata.title,
      description: metadata.description,
      tags: metadata.tags,
      videoPath: videoResult.videoPath,
      duration: videoResult.duration,
      category: reportData.type,
      status: 'generated',
      lastUpdated: new Date()
    };

    let savedVideo = null;
    if (isDbConnected) {
      savedVideo = new Video(videoRecordData);
      await savedVideo.save();
    }

    // 6. Automatic Upload to YouTube if enabled
    let uploadResult = null;
    if (settings.autoUpload) {
      try {
        const ytAuth = await getAuthenticatedOAuth2Client();
        if (ytAuth) {
          logger.info('YouTube authorization detected. Automatically uploading Short...');
          uploadResult = await uploadVideo(videoResult.videoPath, {
            title: metadata.title,
            description: metadata.description,
            tags: metadata.tags,
            privacyStatus: settings.privacyStatus
          });

          if (savedVideo) {
            savedVideo.status = 'uploaded';
            savedVideo.youtubeId = uploadResult.id;
            savedVideo.shortsUrl = uploadResult.url;
            savedVideo.uploadedAt = new Date();
            await savedVideo.save();
          }
          logger.info('AUTOMATION COMPLETE! Live Short URL: %s', uploadResult.url);
        } else {
          logger.warn('YouTube channel not authorized yet. Video saved locally at %s. Link channel via /auth/youtube to enable direct upload.', videoResult.videoPath);
        }
      } catch (uploadError) {
        logger.error('Automatic YouTube upload failed: %s', uploadError.message);
        if (savedVideo) {
          savedVideo.status = 'failed';
          await savedVideo.save();
        }
      }
    }

    return {
      success: true,
      videoId: `SHORT_${cycleId}`,
      title: metadata.title,
      duration: videoResult.duration,
      videoPath: `/uploads/${path.basename(videoResult.videoPath)}`,
      uploadResult,
      reportData
    };
  } catch (err) {
    logger.error('Shorts cycle error: %s', err.message);
    return {
      success: false,
      error: err.message
    };
  }
};

// Scheduler: Run at 4 peak viral times daily (08:00, 12:30, 17:30, 21:00)
let scheduledJobs = [];
const setupScheduler = () => {
  scheduledJobs.forEach(job => job && job.cancel());
  scheduledJobs = [];

  const viralCronSlots = [
    { name: 'Morning Peak (08:00)', cron: '0 8 * * *' },
    { name: 'Lunch Peak (12:30)', cron: '30 12 * * *' },
    { name: 'Evening Peak (17:30)', cron: '30 17 * * *' },
    { name: 'Night Peak (21:00)', cron: '0 21 * * *' }
  ];

  viralCronSlots.forEach((slot, idx) => {
    const job = schedule.scheduleJob(slot.cron, () => {
      logger.info('Triggering %s viral Shorts automation cycle...', slot.name);
      runShortsCycle();
    });
    if (job) scheduledJobs.push(job);
  });

  logger.info('4 daily viral upload slots active: 08:00, 12:30, 17:30, 21:00');
};
setupScheduler();

// =================== ROUTES ===================

// YouTube OAuth Routes
app.get('/auth/youtube', (req, res) => {
  if (!config.youtube.clientId || !config.youtube.clientSecret) {
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Configure YouTube API Credentials</title>
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
          body { background: #090d16; color: #f8fafc; font-family: 'Plus Jakarta Sans', sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
          .card { background: #111827; border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 36px; max-width: 560px; width: 100%; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
          h2 { margin-top: 0; color: #38bdf8; font-size: 22px; display: flex; align-items: center; gap: 10px; }
          p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin: 12px 0 24px; }
          .step { background: rgba(15,23,42,0.6); border: 1px solid rgba(255,255,255,0.06); padding: 14px 18px; border-radius: 12px; margin-bottom: 12px; font-size: 13px; }
          .step strong { color: #fff; }
          .input-group { margin-bottom: 16px; text-align: left; }
          label { display: block; font-size: 12px; font-weight: 700; color: #cbd5e1; margin-bottom: 6px; text-transform: uppercase; }
          input { width: 100%; box-sizing: border-box; background: #0f172a; border: 1px solid rgba(255,255,255,0.15); padding: 12px 14px; border-radius: 10px; color: #fff; font-size: 14px; font-family: inherit; }
          input:focus { border-color: #38bdf8; outline: none; }
          .btn { width: 100%; background: #38bdf8; color: #090d16; border: none; padding: 14px; border-radius: 12px; font-weight: 700; font-size: 15px; cursor: pointer; margin-top: 10px; transition: 0.2s; }
          .btn:hover { background: #7dd3fc; }
          .btn-back { display: block; text-align: center; margin-top: 16px; color: #94a3b8; text-decoration: none; font-size: 13px; }
        </style>
      </head>
      <body>
        <div class="card">
          <h2>⚡️ Connect YouTube Channel</h2>
          <p>To allow automated uploads without asking each time, enter your Google OAuth credentials from the Google Cloud Console:</p>
          
          <div class="step">
            <strong>1. Redirect URI to add in Google Console:</strong><br>
            <code style="color:#38bdf8;background:#090d16;padding:2px 6px;border-radius:4px;display:inline-block;margin-top:4px;">http://localhost:3000/oauth2callback</code>
          </div>

          <form action="/api/youtube/credentials" method="POST">
            <div class="input-group">
              <label>YouTube Client ID</label>
              <input type="text" name="clientId" placeholder="12345...apps.googleusercontent.com" required />
            </div>
            <div class="input-group">
              <label>YouTube Client Secret</label>
              <input type="password" name="clientSecret" placeholder="GOCSPX-..." required />
            </div>
            <button type="submit" class="btn">Save & Proceed to Authorize</button>
          </form>
          <a href="/" class="btn-back">← Back to Dashboard</a>
        </div>
      </body>
      </html>
    `);
  }

  const oauth2Client = getOAuth2Client();
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly'
    ]
  });
  res.redirect(url);
});

// Save credentials dynamically
app.post('/api/youtube/credentials', express.urlencoded({ extended: true }), (req, res) => {
  const { clientId, clientSecret } = req.body;
  if (!clientId || !clientSecret) {
    return res.status(400).send('Client ID and Client Secret are required.');
  }

  config.youtube.clientId = clientId.trim();
  config.youtube.clientSecret = clientSecret.trim();

  // Persist to .env
  let envContent = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
  if (envContent.includes('YOUTUBE_CLIENT_ID=')) {
    envContent = envContent.replace(/YOUTUBE_CLIENT_ID=.*/, `YOUTUBE_CLIENT_ID=${config.youtube.clientId}`);
    envContent = envContent.replace(/YOUTUBE_CLIENT_SECRET=.*/, `YOUTUBE_CLIENT_SECRET=${config.youtube.clientSecret}`);
  } else {
    envContent += `\nYOUTUBE_CLIENT_ID=${config.youtube.clientId}\nYOUTUBE_CLIENT_SECRET=${config.youtube.clientSecret}\n`;
  }
  fs.writeFileSync('.env', envContent);

  logger.info('Saved updated YouTube OAuth credentials to .env');
  res.redirect('/auth/youtube');
});

app.get('/oauth2callback', async (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.status(400).send('Authorization code missing');
  }

  try {
    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);

    const tokenData = {
      service: 'youtube',
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expiry_date: tokens.expiry_date,
      updatedAt: new Date()
    };

    if (isDbConnected) {
      await Auth.findOneAndUpdate({ service: 'youtube' }, tokenData, { upsert: true });
    }
    fs.writeFileSync('.youtube_token.json', JSON.stringify(tokenData, null, 2));

    logger.info('YouTube OAuth authorization completed successfully!');
    res.send(`
      <html>
        <head><title>Authentication Successful</title></head>
        <body style="background:#0f172a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;flex-direction:column;">
          <h1 style="color:#4ade80;">YouTube Channel Connected!</h1>
          <p>Your channel is now authorized for automated YouTube Shorts uploading.</p>
          <a href="/" style="background:#38bdf8;color:#000;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;margin-top:20px;">Return to Dashboard</a>
        </body>
      </html>
    `);
  } catch (error) {
    logger.error('OAuth callback error: %s', error.message);
    res.status(500).send(`Authentication failed: ${error.message}`);
  }
});

// API: YouTube Channel Status
app.get('/api/youtube/status', async (req, res) => {
  try {
    const status = await checkYouTubeConnection();
    res.json(status);
  } catch (err) {
    res.json({ connected: false, error: err.message });
  }
});

// API: Settings
app.get('/api/settings', (req, res) => {
  res.json(getSettings());
});

app.post('/api/settings', (req, res) => {
  const updated = saveSettings(req.body);
  setupScheduler();
  res.json({ success: true, settings: updated });
});

// API: Available Cities
app.get('/api/cities', (req, res) => {
  res.json(REGIONAL_CITIES);
});

// API: Generate Short on Demand
app.post('/api/generate-short', async (req, res) => {
  try {
    const options = {
      mode: req.body.mode,
      region: req.body.region || 'india',
      city: req.body.city,
      autoUpload: req.body.autoUpload !== undefined ? req.body.autoUpload : true,
      privacyStatus: req.body.privacyStatus || 'public',
      voice: req.body.voice || 'en-US-ChristopherNeural'
    };
    const result = await runShortsCycle(options);
    res.json(result);
  } catch (err) {
    logger.error('Short generation failed: %s', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Generate Short from Any Custom Keyword with Real Video Clips
app.post('/api/generate-keyword-short', async (req, res) => {
  try {
    const { enrichTopicWithPublicApis } = require('./modules/analyzer/publicApiEnricher');
    const keyword = req.body.keyword || 'Space';
    const viralContext = await enrichTopicWithPublicApis(keyword);
    const options = {
      keyword,
      region: req.body.region || 'india',
      voice: req.body.voice,
      autoUpload: req.body.autoUpload !== undefined ? req.body.autoUpload : true,
      privacyStatus: req.body.privacyStatus || 'public',
      viralContext
    };
    const result = await createRealVideoShort(options);
    res.json(result);
  } catch (err) {
    logger.error('Keyword short generation failed: %s', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Storage Pruner: Keeps only the 5 latest videos in uploads/ to conserve local disk space
const pruneOldUploads = () => {
  try {
    const uploadDir = path.resolve('uploads');
    if (!fs.existsSync(uploadDir)) return;
    const files = fs.readdirSync(uploadDir)
      .filter(f => f.endsWith('.mp4'))
      .map(f => ({ name: f, time: fs.statSync(path.join(uploadDir, f)).mtime.getTime() }))
      .sort((a, b) => b.time - a.time);

    if (files.length > 5) {
      files.slice(5).forEach(f => {
        try {
          fs.unlinkSync(path.join(uploadDir, f.name));
          logger.info('Auto-pruned older video to conserve disk: %s', f.name);
        } catch (e) {}
      });
    }
  } catch (err) {
    logger.warn('Storage pruning warning: %s', err.message);
  }
};

// API: Generate Investigative Documentary Short (1-2 Min)
const handleDocShortGeneration = async (req, res) => {
  try {
    const options = {
      topic: req.body.topic || '',
      voice: req.body.voice || 'hi-IN-SwaraNeural',
      autoUpload: req.body.autoUpload !== undefined ? req.body.autoUpload : true,
      privacyStatus: req.body.privacyStatus || 'public'
    };
    const result = await createDocumentaryShort(options);
    pruneOldUploads();
    res.json(result);
  } catch (err) {
    logger.error('Documentary short generation failed: %s', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

app.post('/api/generate-doc-short', handleDocShortGeneration);

// =================== MULTI-SOURCE FREE INTERNET TRENDS & GEMINI APIS ===================

// API: Live Multi-Source Internet Trends (Google Trends, Reddit, Hacker News, Wikipedia, News)
app.get('/api/live-internet-trends', async (req, res) => {
  try {
    const region = req.query.region || 'india';
    const data = await getUnifiedLiveTrends({ region });
    res.json(data);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Search & Browse 800+ Free APIs from github.com/public-api-lists/public-api-lists
app.get('/api/public-apis', async (req, res) => {
  try {
    const { query = '', category = 'all', auth = 'all' } = req.query;
    const result = await searchPublicApis({ query, category, auth });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Live Content Feed from Public-API-Lists endpoints (Jokes, Space, Anime, Facts)
app.get('/api/public-api-feed', async (req, res) => {
  try {
    const feed = await getPublicApiLiveFeed();
    res.json(feed);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Generate Script with Google Gemini (Free Tier)
app.post('/api/ai-script-generate', async (req, res) => {
  try {
    const { topic = '', style = 'viral_short', language = 'Hinglish' } = req.body;
    const result = await generateScriptWithGemini({ topic, style, language });
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// =================== VIRAL SHORTS STRATEGY GENERATOR ===================
const { generateStrategy, toPlainText, toHashtagText, isConfigured: isStrategyAiConfigured } = require('./modules/strategy/strategyEngine');
const { REGIONS, FORMATS } = require('./modules/strategy/regions');

// API: Regions + Formats served to the strategy dashboard controls
app.get('/api/strategy/options', (req, res) => {
  res.json({
    success: true,
    aiConfigured: isStrategyAiConfigured(),
    regions: REGIONS.map(({ id, flag, label }) => ({ id, flag, label })),
    formats: FORMATS.map(({ id, label, sublabel, aspect }) => ({ id, label, sublabel, aspect }))
  });
});

// API: Generate Viral Short Strategy (streams live stage updates over SSE)
app.post('/api/generate-strategy', async (req, res) => {
  const topic = String(req.body?.topic || '').trim();
  if (!topic) return res.status(400).json({ success: false, error: 'Topic is required.' });

  const region = String(req.body?.region || 'global');
  const format = String(req.body?.format || 'vertical');

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  // Guard on the response, not the request: `req`'s close event fires as soon as
  // the POST body has been consumed, which is before generation finishes.
  const canWrite = () => !res.writableEnded && !res.destroyed;
  const send = (event, data) => {
    if (canWrite()) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const strategy = await generateStrategy({ topic, region, format, onStage: send.bind(null, 'stage') });
    send('result', {
      ...strategy,
      plainTextScript: toPlainText(strategy),
      hashtagString: toHashtagText(strategy)
    });
  } catch (err) {
    logger.error(`[Strategy] Fatal: ${err.message}`);
    send('error', { message: err.message });
  } finally {
    if (!res.writableEnded) res.end();
  }
});

// API: One-Click AI Short from Any Live Internet Trend
app.post('/api/generate-ai-trend-short', async (req, res) => {
  try {
    const {
      topic = 'Artificial Intelligence Breakthrough',
      source = 'Google Trends',
      category = 'Tech & AI',
      voice = 'en-IN-PrabhatNeural',
      autoUpload = true,
      privacyStatus = 'public'
    } = req.body;

    const result = await createAiTrendShort({
      topic,
      source,
      category,
      voice,
      autoUpload,
      privacyStatus
    });

    pruneOldUploads();
    res.json(result);
  } catch (err) {
    logger.error('Failed to generate AI Trend Short: %s', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: API Keys Status Hub
app.get('/api/keys-status', (req, res) => {
  const mask = (key) => key ? `${key.substring(0, 4)}...${key.substring(key.length - 4)}` : null;

  res.json({
    gemini: {
      configured: isGeminiConfigured(),
      keyMasked: mask(config.gemini.apiKey || process.env.GEMINI_API_KEY),
      provider: 'Google AI Studio',
      freeTierUrl: 'https://aistudio.google.com/'
    },
    pexels: {
      configured: Boolean(config.media.pexelsApiKey || process.env.PEXELS_API_KEY),
      keyMasked: mask(config.media.pexelsApiKey || process.env.PEXELS_API_KEY),
      provider: 'Pexels Video API (Free 20k/mo)',
      freeTierUrl: 'https://www.pexels.com/api/'
    },
    pixabay: {
      configured: Boolean(config.media.pixabayApiKey || process.env.PIXABAY_API_KEY),
      keyMasked: mask(config.media.pixabayApiKey || process.env.PIXABAY_API_KEY),
      provider: 'Pixabay Video API (Free)',
      freeTierUrl: 'https://pixabay.com/api/docs/'
    },
    huggingface: {
      configured: Boolean(config.media.huggingFaceApiKey || process.env.HUGGINGFACE_API_KEY),
      keyMasked: mask(config.media.huggingFaceApiKey || process.env.HUGGINGFACE_API_KEY),
      provider: 'Hugging Face Inference (Free)',
      freeTierUrl: 'https://huggingface.co/settings/tokens'
    },
    zeroKeyApis: [
      { name: 'Google Trends Realtime RSS', status: 'Active ✅', free: true },
      { name: 'Reddit Viral Frontpage (r/all, r/india)', status: 'Active ✅', free: true },
      { name: 'Hacker News Live Tech Firebase', status: 'Active ✅', free: true },
      { name: 'Wikipedia Live Feeds', status: 'Active ✅', free: true },
      { name: 'Pollinations.ai Visual AI (FLUX)', status: 'Active ✅', free: true },
      { name: 'Open-Meteo Weather API', status: 'Active ✅', free: true },
      { name: 'Microsoft Edge Neural TTS', status: 'Active ✅', free: true }
    ]
  });
});

// API: Save or Update API Keys directly from Dashboard
app.post('/api/save-api-keys', (req, res) => {
  try {
    const { geminiApiKey, pexelsApiKey, pixabayApiKey, huggingFaceApiKey } = req.body;
    const envPath = path.resolve('.env');
    let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

    const updateOrAdd = (key, value) => {
      if (value === undefined) return;
      const regex = new RegExp(`^${key}=.*$`, 'm');
      if (regex.test(envContent)) {
        envContent = envContent.replace(regex, `${key}=${value.trim()}`);
      } else {
        envContent += `\n${key}=${value.trim()}`;
      }
      process.env[key] = value.trim();
    };

    if (geminiApiKey !== undefined) {
      updateOrAdd('GEMINI_API_KEY', geminiApiKey);
      updateOrAdd('GOOGLE_AI_API_KEY', geminiApiKey);
      config.gemini.apiKey = geminiApiKey.trim();
    }
    if (pexelsApiKey !== undefined) {
      updateOrAdd('PEXELS_API_KEY', pexelsApiKey);
      config.media.pexelsApiKey = pexelsApiKey.trim();
    }
    if (pixabayApiKey !== undefined) {
      updateOrAdd('PIXABAY_API_KEY', pixabayApiKey);
      config.media.pixabayApiKey = pixabayApiKey.trim();
    }
    if (huggingFaceApiKey !== undefined) {
      updateOrAdd('HUGGINGFACE_API_KEY', huggingFaceApiKey);
      config.media.huggingFaceApiKey = huggingFaceApiKey.trim();
    }

    fs.writeFileSync(envPath, envContent);
    logger.info('API keys successfully updated from Dashboard.');

    res.json({ success: true, message: 'API keys saved successfully!' });
  } catch (err) {
    logger.error('Failed to save API keys: %s', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});


// =================== CARTOON STORYTIME ANIMATION APIS ===================

// API: List all 20 Cartoon Sagas & Parts
app.get('/api/cartoon-sagas', (req, res) => {
  try {
    const sagas = getAllSagas();
    res.json({ success: true, count: sagas.length, sagas });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Generate Specific Cartoon Short Episode (Part X)
app.post('/api/generate-cartoon-part', async (req, res) => {
  try {
    const { sagaId = 'saga-01', partNumber = 1, voice = 'hi-IN-MadhurNeural', autoUpload = true, privacyStatus = 'public' } = req.body;

    logger.info(`Generating Cartoon Episode: Saga ${sagaId} - Part ${partNumber}`);
    const result = await createCartoonShort({ sagaId, partNumber: parseInt(partNumber, 10), voice });

    // Save Video Record
    const videoRecordData = {
      videoId: `CARTOON_${sagaId}_P${partNumber}_${Date.now()}`,
      title: result.metadata.title,
      description: result.metadata.description,
      tags: result.metadata.tags,
      videoPath: result.videoPath,
      duration: result.duration,
      category: 'cartoon_storytime',
      status: 'generated',
      lastUpdated: new Date()
    };

    let savedVideo = null;
    if (isDbConnected) {
      savedVideo = new Video(videoRecordData);
      await savedVideo.save();
    }

    // Auto-upload to YouTube if enabled
    let uploadResult = null;
    if (autoUpload) {
      try {
        const ytAuth = await getAuthenticatedOAuth2Client();
        if (ytAuth) {
          logger.info(`YouTube authorization verified. Uploading Cartoon Short (Part ${partNumber})...`);
          uploadResult = await uploadVideo(result.videoPath, {
            title: result.metadata.title,
            description: result.metadata.description,
            tags: result.metadata.tags,
            privacyStatus
          });

          if (savedVideo) {
            savedVideo.status = 'uploaded';
            savedVideo.youtubeId = uploadResult.id;
            savedVideo.shortsUrl = uploadResult.url;
            savedVideo.uploadedAt = new Date();
            await savedVideo.save();
          }
          logger.info('Cartoon Episode LIVE on YouTube: %s', uploadResult.url);
        } else {
          logger.warn('YouTube not linked yet. Video saved locally in uploads/.');
        }
      } catch (upErr) {
        logger.error('YouTube upload failed for Cartoon Short: %s', upErr.message);
        if (savedVideo) {
          savedVideo.status = 'failed';
          await savedVideo.save();
        }
      }
    }

    pruneOldUploads();

    res.json({
      success: true,
      result,
      uploadResult
    });
  } catch (err) {
    logger.error('Failed to generate cartoon part: %s', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Batch Generate All 5 Parts of a Saga (Queued)
app.post('/api/generate-cartoon-batch', async (req, res) => {
  try {
    const { sagaId = 'saga-01', voice = 'hi-IN-MadhurNeural', autoUpload = true, privacyStatus = 'public' } = req.body;
    const saga = getSagaById(sagaId);
    if (!saga) return res.status(404).json({ success: false, error: 'Saga not found' });

    logger.info(`Starting Batch Generation for 5-part Saga: ${saga.sagaTitle}`);
    
    // Asynchronously run through all 5 parts
    (async () => {
      for (let p = 1; p <= 5; p++) {
        try {
          logger.info(`[Batch Progress] Generating Saga ${sagaId} - Part ${p}/5...`);
          const partResult = await createCartoonShort({ sagaId, partNumber: p, voice });
          
          if (autoUpload) {
            const ytAuth = await getAuthenticatedOAuth2Client();
            if (ytAuth) {
              await uploadVideo(partResult.videoPath, {
                title: partResult.metadata.title,
                description: partResult.metadata.description,
                tags: partResult.metadata.tags,
                privacyStatus
              });
              logger.info(`[Batch Progress] Uploaded Part ${p}/5 to YouTube!`);
            }
          }
          // Brief pause between video generations
          await new Promise(r => setTimeout(r, 2000));
        } catch (partErr) {
          logger.error(`Batch item failed (Part ${p}): %s`, partErr.message);
        }
      }
      pruneOldUploads();
      logger.info(`[Batch Complete] All 5 parts of ${saga.sagaTitle} finished processing!`);
    })();

    res.json({
      success: true,
      message: `Batch generation started for ${saga.sagaTitle} (Parts 1 to 5). Processing in background!`
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


// API: Trigger Background Cycle
app.post('/trigger-cycle', (req, res) => {
  runShortsCycle(req.body || {});
  res.json({ message: 'Automation cycle triggered in background' });
});

// API: List Videos
app.get('/videos', async (req, res) => {
  try {
    if (isDbConnected) {
      const dbVideos = await Video.find().sort({ lastUpdated: -1 }).limit(30);
      const normalized = dbVideos.map(v => {
        const item = v.toObject();
        if (item.videoPath) {
          item.videoPath = `/uploads/${path.basename(item.videoPath)}`;
        }
        return item;
      });
      return res.json(normalized);
    }

    // Fallback: list from uploads directory
    const files = fs.readdirSync('uploads')
      .filter(f => f.endsWith('.mp4'))
      .map(f => ({
        videoId: f.replace('.mp4', ''),
        title: f.replace('.mp4', '').replace(/_/g, ' '),
        videoPath: `/uploads/${f}`,
        status: 'generated',
        lastUpdated: fs.statSync(path.join('uploads', f)).mtime
      }))
      .sort((a, b) => b.lastUpdated - a.lastUpdated);

    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API: Upload any saved video on demand
app.post('/api/upload-video/:id', async (req, res) => {
  try {
    const video = await Video.findOne({ videoId: req.params.id });
    if (!video) {
      return res.status(404).json({ success: false, error: 'Video not found' });
    }
    const filename = path.basename(video.videoPath);
    const filePath = path.resolve('uploads', filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'Video file missing from uploads' });
    }

    const uploadResult = await uploadVideo(filePath, {
      title: video.title,
      description: video.description,
      tags: video.tags || [],
      privacyStatus: req.body.privacyStatus || 'public'
    });

    video.status = 'uploaded';
    video.youtubeId = uploadResult.id;
    video.shortsUrl = uploadResult.url;
    video.uploadedAt = new Date();
    await video.save();

    res.json({ success: true, uploadResult });
  } catch (err) {
    logger.error('Manual YouTube upload failed: %s', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Live Trends & Weather
app.get('/trends', async (req, res) => {
  try {
    const weather = await fetchWeatherReport();
    const trends = await fetchTrendingTopics();
    res.json({ weather, trends });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Overall Status
app.get('/status', async (req, res) => {
  const ytStatus = await checkYouTubeConnection();
  res.json({
    status: 'operational',
    dbConnected: isDbConnected,
    youtubeConnected: ytStatus.connected,
    youtubeChannel: ytStatus.title || null,
    timestamp: new Date()
  });
});

const PORT = config.port || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    logger.info(`YouTube Shorts Automation Server running on port ${PORT}`);
    logger.info(`Dashboard available at: http://localhost:${PORT}`);
  });
}

module.exports = app;
module.exports.app = app;
module.exports.runShortsCycle = runShortsCycle;
