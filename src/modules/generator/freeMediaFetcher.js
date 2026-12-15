const fs = require('fs');
const path = require('path');
const axios = require('axios');
const logger = require('../../utils/logger');
const config = require('../../config');

/**
 * Free Media & Visual Generation Fetcher
 * Aggregates:
 * 1. Pollinations.ai (100% Free AI Image Generation, Zero Key Required)
 * 2. Pexels Video API (Free 20k req/mo with API key)
 * 3. Pixabay Video/Image API (Free tier with API key)
 * 4. Wikimedia Commons Public Domain Video Library (Free, Zero Key)
 */

/**
 * 1. Generate AI Visual using Pollinations.ai (100% Free, No Key Required)
 * Produces crisp 1080x1920 vertical cinematic AI artwork using FLUX models
 */
const generateFreeAiVisual = async (prompt, outputPath) => {
  try {
    const encodedPrompt = encodeURIComponent(`${prompt}, high quality 8k wallpaper, vertical 9:16, vibrant cinematic lighting, masterpiece`);
    const url = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1080&height=1920&nologo=true&model=flux`;

    logger.info(`[FreeMediaFetcher] Generating free AI visual via Pollinations.ai: "${prompt.substring(0, 40)}..."`);

    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 18000,
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });

    fs.writeFileSync(outputPath, Buffer.from(response.data));
    logger.info(`[FreeMediaFetcher] Successfully saved AI visual to ${outputPath}`);
    return outputPath;
  } catch (err) {
    logger.warn('[FreeMediaFetcher] Pollinations.ai error: %s', err.message);
    return null;
  }
};

/**
 * 2. Search & Download Vertical Stock Footage from Pexels (Free API Key)
 */
const fetchPexelsVideo = async (query, outputPath) => {
  const apiKey = config.media.pexelsApiKey || process.env.PEXELS_API_KEY;
  if (!apiKey) return null;

  try {
    logger.info(`[FreeMediaFetcher] Searching Pexels Video API for: "${query}"...`);
    const res = await axios.get('https://api.pexels.com/videos/search', {
      params: {
        query,
        orientation: 'portrait',
        per_page: 3
      },
      headers: {
        Authorization: apiKey
      },
      timeout: 8000
    });

    if (res.data && res.data.videos && res.data.videos.length > 0) {
      const video = res.data.videos[0];
      // Pick best portrait video file
      const videoFile = video.video_files.find(f => f.width === 1080 || f.quality === 'hd') || video.video_files[0];
      if (videoFile && videoFile.link) {
        logger.info(`[FreeMediaFetcher] Downloading Pexels video: ${videoFile.link.substring(0, 60)}...`);
        const dlRes = await axios.get(videoFile.link, { responseType: 'stream', timeout: 25000 });
        const writer = fs.createWriteStream(outputPath);
        dlRes.data.pipe(writer);

        return new Promise((resolve, reject) => {
          writer.on('finish', () => resolve(outputPath));
          writer.on('error', reject);
        });
      }
    }
    return null;
  } catch (err) {
    logger.warn('[FreeMediaFetcher] Pexels API error: %s', err.message);
    return null;
  }
};

/**
 * 3. Search & Download Stock Footage from Pixabay (Free API Key)
 */
const fetchPixabayVideo = async (query, outputPath) => {
  const apiKey = config.media.pixabayApiKey || process.env.PIXABAY_API_KEY;
  if (!apiKey) return null;

  try {
    logger.info(`[FreeMediaFetcher] Searching Pixabay Video API for: "${query}"...`);
    const res = await axios.get('https://pixabay.com/api/videos/', {
      params: {
        key: apiKey,
        q: query,
        video_type: 'film',
        per_page: 3
      },
      timeout: 8000
    });

    if (res.data && res.data.hits && res.data.hits.length > 0) {
      const hit = res.data.hits[0];
      const videoUrl = (hit.videos.medium || hit.videos.small || hit.videos.large || {}).url;
      if (videoUrl) {
        logger.info(`[FreeMediaFetcher] Downloading Pixabay video clip...`);
        const dlRes = await axios.get(videoUrl, { responseType: 'stream', timeout: 25000 });
        const writer = fs.createWriteStream(outputPath);
        dlRes.data.pipe(writer);

        return new Promise((resolve, reject) => {
          writer.on('finish', () => resolve(outputPath));
          writer.on('error', reject);
        });
      }
    }
    return null;
  } catch (err) {
    logger.warn('[FreeMediaFetcher] Pixabay API error: %s', err.message);
    return null;
  }
};

/**
 * Fetches real gameplay / trailer / real footage from YouTube via yt-dlp.
 * Downloads a 25-second clip so it's fast and ready for Shorts.
 */
const fetchYouTubeFootage = (query, outputPath) => {
  return new Promise((resolve) => {
    const { execFile } = require('child_process');
    const searchQuery = `ytsearch1:${query} gameplay no copyright`;
    logger.info(`[FreeMediaFetcher] Searching YouTube (no-copyright, video-only) for: "${query}"...`);

    const args = [
      searchQuery,
      '-f', 'bestvideo[height<=1080][ext=mp4]/best[height<=1080][ext=mp4]',
      '--download-sections', '*0:05-0:20',
      '--postprocessor-args', 'ffmpeg:-an',
      '--force-overwrites',
      '--merge-output-format', 'mp4',
      '--no-playlist',
      '--quiet',
      '--no-warnings',
      '-o', outputPath
    ];

    const ytdlpBin = process.env.YTDLP_PATH || '/opt/homebrew/bin/yt-dlp';
    const env = { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ''}` };
    execFile(ytdlpBin, args, { timeout: 90000, env }, (err) => {
      if (err || !fs.existsSync(outputPath)) {
        logger.warn('[FreeMediaFetcher] yt-dlp failed for "%s": %s', query, err?.message || 'file missing');
        return resolve(null);
      }
      logger.info('[FreeMediaFetcher] Downloaded real YouTube footage: %s', outputPath);
      resolve(outputPath);
    });
  });
};

/**
 * Universal Multi-API Video Fetcher:
 * Tries YouTube Real Footage (yt-dlp) -> Pexels -> Pixabay -> Pollinations AI Image
 */
const getBestMediaForTopic = async (topic, tempDir) => {
  const ytOut = path.join(tempDir, `yt_footage_${Date.now()}.mp4`);
  const ytResult = await fetchYouTubeFootage(topic, ytOut);
  if (ytResult && fs.existsSync(ytResult)) {
    return { type: 'video', path: ytResult, source: 'YouTube Real Footage' };
  }

  const pexelsOut = path.join(tempDir, 'pexels_clip.mp4');
  const pexelsResult = await fetchPexelsVideo(topic, pexelsOut);
  if (pexelsResult && fs.existsSync(pexelsResult)) {
    return { type: 'video', path: pexelsResult, source: 'Pexels HD' };
  }

  const pixabayOut = path.join(tempDir, 'pixabay_clip.mp4');
  const pixabayResult = await fetchPixabayVideo(topic, pixabayOut);
  if (pixabayResult && fs.existsSync(pixabayResult)) {
    return { type: 'video', path: pixabayResult, source: 'Pixabay HD' };
  }

  // Generate Free AI Visual using Pollinations.ai
  const aiVisualOut = path.join(tempDir, 'ai_visual.png');
  const aiResult = await generateFreeAiVisual(topic, aiVisualOut);
  if (aiResult && fs.existsSync(aiResult)) {
    return { type: 'image', path: aiResult, source: 'Pollinations.ai Free FLUX' };
  }

  return null;
};

module.exports = {
  generateFreeAiVisual,
  fetchPexelsVideo,
  fetchPixabayVideo,
  getBestMediaForTopic
};
