const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const logger = require('../../utils/logger');
const { generateScriptWithGemini, generateSEOWithGemini } = require('./geminiGenerator');
const { getBestMediaForTopic, generateFreeAiVisual } = require('./freeMediaFetcher');
const { generateVoiceOver } = require('../voiceover');
const { uploadVideo, getAuthenticatedOAuth2Client } = require('../scheduler/youtubeUploader');
const Video = require('../../models/Video');

/**
 * Escapes XML strings for SVG overlays
 */
const escapeXml = (str) => {
  if (!str) return '';
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

/**
 * Creates 1080x1920 SVG overlay for AI Trending Shorts
 */
const createTrendOverlaySvg = ({
  topic,
  source,
  category,
  captionText,
  sceneIndex,
  totalScenes
}) => {
  const progressPercent = Math.min(100, Math.round(((sceneIndex + 1) / totalScenes) * 100));

  const words = captionText.replace(/\[[A-Z_]+\]/g, '').trim().split(' ');
  let line1 = '';
  let line2 = '';
  if (words.length > 7) {
    line1 = words.slice(0, Math.ceil(words.length / 2)).join(' ');
    line2 = words.slice(Math.ceil(words.length / 2)).join(' ');
  } else {
    line1 = words.join(' ');
  }

  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <style>
      .badge-source { font-family: 'Impact', 'Arial Black', sans-serif; font-size: 32px; fill: #facc15; }
      .badge-title { font-family: 'Impact', 'Arial Black', sans-serif; font-size: 40px; fill: #ffffff; }
      .caption-main { font-family: 'Impact', 'Arial Black', sans-serif; font-size: 46px; fill: #ffffff; text-anchor: middle; }
    </style>

    <!-- Top Floating Trend Pill -->
    <g transform="translate(60, 110)">
      <rect x="0" y="0" width="960" height="130" rx="65" fill="#090d16" stroke="#38bdf8" stroke-width="5" opacity="0.92"/>
      <circle cx="70" cy="65" r="38" fill="#0284c7" />
      <text x="70" y="78" font-size="34" text-anchor="middle" fill="#ffffff">🌐</text>
      <text x="130" y="58" class="badge-source">${escapeXml(source.toUpperCase())} • ${escapeXml(category.toUpperCase())}</text>
      <text x="130" y="105" class="badge-title">${escapeXml(topic.substring(0, 36).toUpperCase())}</text>
    </g>

    <!-- Bottom Kinetic Subtitle Card -->
    <g transform="translate(60, 1500)">
      <rect x="0" y="0" width="960" height="260" rx="35" fill="#090d16" stroke="#f43f5e" stroke-width="6" opacity="0.94"/>
      <text x="480" y="105" class="caption-main">${escapeXml(line1)}</text>
      ${line2 ? `<text x="480" y="175" class="caption-main" fill="#facc15">${escapeXml(line2)}</text>` : ''}
      <!-- Progress Bar -->
      <rect x="30" y="235" width="900" height="12" rx="6" fill="rgba(255, 255, 255, 0.15)"/>
      <rect x="30" y="235" width="${Math.max(20, (900 * progressPercent) / 100)}" height="12" rx="6" fill="#f43f5e"/>
    </g>
  </svg>
  `;
};

/**
 * Main Generator for AI Trend Shorts
 */
const createAiTrendShort = async ({
  topic = 'Artificial Intelligence Breakthrough',
  source = 'Google Trends',
  category = 'Tech & AI',
  voice = 'en-IN-PrabhatNeural',
  autoUpload = true,
  privacyStatus = 'public'
}) => {
  const cycleId = Date.now();
  const tempDir = path.resolve('temp', `trend_short_${cycleId}`);
  fs.mkdirSync(tempDir, { recursive: true });

  logger.info(`[AiTrendShorts] Initiating generation for topic: "${topic}" (Source: ${source})`);

  try {
    // 1. Generate Script with Google Gemini
    const scriptResult = await generateScriptWithGemini({
      topic,
      style: 'viral_short',
      language: voice.includes('hi-IN') ? 'Hindi' : 'English'
    });

    const scriptText = scriptResult.script;
    logger.info(`[AiTrendShorts] Script ready (${scriptResult.generatedBy})`);

    // 2. Generate SEO Metadata with Gemini
    const seoMetadata = await generateSEOWithGemini(topic, scriptText);
    logger.info(`[AiTrendShorts] Generated SEO Title: ${seoMetadata.title}`);

    // 3. Generate Voiceover
    const voiceover = await generateVoiceOver(scriptText, {
      id: cycleId,
      voice: voice
    });
    const totalDuration = voiceover.duration || 20;

    // 4. Fetch Best Free Media (Pexels -> Pixabay -> Pollinations AI FLUX)
    const media = await getBestMediaForTopic(topic, tempDir);
    logger.info(`[AiTrendShorts] Media selected: ${media ? media.source : 'Fallback Procedural Canvas'}`);

    const outputFilename = `TREND_SHORT_${cycleId}.mp4`;
    const outputPath = path.resolve('uploads', outputFilename);

    // 5. Build Video based on Media Type
    if (media && media.type === 'video') {
      // Overlay SVG onto Stock Video Clip
      const overlaySvg = createTrendOverlaySvg({
        topic,
        source,
        category,
        captionText: scriptText.substring(0, 100),
        sceneIndex: 0,
        totalScenes: 1
      });
      const overlayPngPath = path.join(tempDir, 'overlay.png');
      await sharp(Buffer.from(overlaySvg)).png().toFile(overlayPngPath);

      await new Promise((resolve, reject) => {
        ffmpeg()
          .input(media.path)
          .inputOptions(['-stream_loop', '-1'])
          .input(overlayPngPath)
          .input(voiceover.audioPath)
          .complexFilter([
            '[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[bg]',
            '[bg][1:v]overlay=0:0[v_out]'
          ])
          .outputOptions([
            '-map [v_out]',
            '-map 2:a',
            '-pix_fmt yuv420p',
            '-r 30',
            `-t ${totalDuration}`,
            '-preset fast',
            '-crf 23',
            '-movflags +faststart'
          ])
          .output(outputPath)
          .on('end', resolve)
          .on('error', reject)
          .run();
      });
    } else {
      // Use AI Image / Kinetic Scene Sequence
      let bgImagePath = (media && media.path) ? media.path : null;
      if (!bgImagePath) {
        bgImagePath = path.join(tempDir, 'ai_visual.png');
        await generateFreeAiVisual(topic, bgImagePath);
      }

      // Render 2 fps dynamic frames with animated progress & captions
      const fps = 2;
      const totalFrames = Math.max(10, Math.ceil(totalDuration * fps));
      const sentences = scriptText.match(/[^.!?]+[.!?]+/g) || [scriptText];
      const sentenceDuration = totalDuration / sentences.length;

      for (let i = 0; i < totalFrames; i++) {
        const currentTime = i / fps;
        const currentSentenceIdx = Math.min(sentences.length - 1, Math.floor(currentTime / sentenceDuration));
        const currentSentence = sentences[currentSentenceIdx];

        const overlaySvg = createTrendOverlaySvg({
          topic,
          source,
          category,
          captionText: currentSentence,
          sceneIndex: i,
          totalScenes: totalFrames
        });

        const framePath = path.join(tempDir, `frame_${String(i).padStart(4, '0')}.png`);

        if (bgImagePath && fs.existsSync(bgImagePath)) {
          // Composite AI background with SVG graphics
          await sharp(bgImagePath)
            .resize(1080, 1920, { fit: 'cover' })
            .composite([{ input: Buffer.from(overlaySvg), top: 0, left: 0 }])
            .png()
            .toFile(framePath);
        } else {
          await sharp(Buffer.from(overlaySvg)).png().toFile(framePath);
        }
      }

      await new Promise((resolve, reject) => {
        ffmpeg()
          .input(path.join(tempDir, 'frame_%04d.png'))
          .inputFPS(fps)
          .input(voiceover.audioPath)
          .outputOptions([
            '-map 0:v',
            '-map 1:a',
            '-pix_fmt yuv420p',
            '-r 30',
            `-t ${totalDuration}`,
            '-preset fast',
            '-crf 22',
            '-movflags +faststart'
          ])
          .output(outputPath)
          .on('end', resolve)
          .on('error', reject)
          .run();
      });
    }

    logger.info(`[AiTrendShorts] Video generated successfully at: ${outputPath}`);

    // Cleanup temp
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {}

    // Save Video Record
    const videoRecordData = {
      videoId: `TREND_${cycleId}`,
      title: seoMetadata.title,
      description: seoMetadata.description,
      tags: seoMetadata.tags,
      videoPath: outputPath,
      duration: Math.round(totalDuration),
      category: 'internet_trends',
      status: 'generated',
      lastUpdated: new Date()
    };

    let savedVideo = null;
    try {
      savedVideo = new Video(videoRecordData);
      await savedVideo.save();
    } catch (dbE) {}

    // Auto-upload if authorized
    let uploadResult = null;
    if (autoUpload) {
      try {
        const ytAuth = await getAuthenticatedOAuth2Client();
        if (ytAuth) {
          uploadResult = await uploadVideo(outputPath, {
            title: seoMetadata.title,
            description: seoMetadata.description,
            tags: seoMetadata.tags,
            privacyStatus
          });
          if (savedVideo) {
            savedVideo.status = 'uploaded';
            savedVideo.youtubeId = uploadResult.id;
            savedVideo.shortsUrl = uploadResult.url;
            savedVideo.uploadedAt = new Date();
            await savedVideo.save();
          }
        }
      } catch (upErr) {
        logger.error('[AiTrendShorts] YouTube upload warning: %s', upErr.message);
      }
    }

    return {
      success: true,
      videoId: `TREND_${cycleId}`,
      title: seoMetadata.title,
      description: seoMetadata.description,
      duration: Math.round(totalDuration),
      videoPath: `/uploads/${outputFilename}`,
      uploadResult,
      scriptResult
    };
  } catch (err) {
    logger.error('[AiTrendShorts] Error: %s', err.message);
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {}
    throw err;
  }
};

module.exports = {
  createAiTrendShort
};
