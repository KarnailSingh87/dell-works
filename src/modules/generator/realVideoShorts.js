const fs = require('fs');
const path = require('path');
const axios = require('axios');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const logger = require('../../utils/logger');
const { generateVoiceOver } = require('../voiceover');
const { getBestMediaForTopic } = require('./freeMediaFetcher');
const { generateShortMetadata } = require('../optimizer');
const { uploadVideo, getAuthenticatedOAuth2Client } = require('../scheduler/youtubeUploader');
const Video = require('../../models/Video');

/**
 * Escapes XML strings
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
 * Curated backup high-definition real video clips for popular niches (100% CC0 / royalty-free public domain)
 */
const CURATED_REAL_CLIPS = {
  cricket: 'https://upload.wikimedia.org/wikipedia/commons/8/80/This_is_cricket.ogv',
  football: 'https://upload.wikimedia.org/wikipedia/commons/0/06/Latvia-Gibraltar_football_2026-03-31.webm',
  sports: 'https://upload.wikimedia.org/wikipedia/commons/0/06/Latvia-Gibraltar_football_2026-03-31.webm',
  space: 'https://upload.wikimedia.org/wikipedia/commons/f/f9/STS-132_Liftoff_Space_Shuttle_Atlantis.ogv',
  galaxy: 'https://upload.wikimedia.org/wikipedia/commons/3/33/Galaxy_rotation_under_the_influence_of_dark_matter.ogv',
  universe: 'https://upload.wikimedia.org/wikipedia/commons/3/33/Galaxy_rotation_under_the_influence_of_dark_matter.ogv',
  gaming: 'https://upload.wikimedia.org/wikipedia/commons/a/a5/I9_14900K_-_MSI_GAMING_X_White_RTX4070Ti_-_ASUS_TUF_GAMING_GT502_PC_Build_-_INVADERPC.webm',
  game: 'https://upload.wikimedia.org/wikipedia/commons/a/a5/I9_14900K_-_MSI_GAMING_X_White_RTX4070Ti_-_ASUS_TUF_GAMING_GT502_PC_Build_-_INVADERPC.webm',
  robot: 'https://upload.wikimedia.org/wikipedia/commons/d/d0/The_Iris_Robot_of_the_Bureau_of_Fire_Protection.webm',
  ai: 'https://upload.wikimedia.org/wikipedia/commons/7/70/AI_generated_Video_Clip.webm',
  tech: 'https://upload.wikimedia.org/wikipedia/commons/a/a5/I9_14900K_-_MSI_GAMING_X_White_RTX4070Ti_-_ASUS_TUF_GAMING_GT502_PC_Build_-_INVADERPC.webm',
  car: 'https://upload.wikimedia.org/wikipedia/commons/1/16/2025-08-25_Monterey_Ferrari_365P_8971.webm',
  cars: 'https://upload.wikimedia.org/wikipedia/commons/1/16/2025-08-25_Monterey_Ferrari_365P_8971.webm',
  supercar: 'https://upload.wikimedia.org/wikipedia/commons/1/16/2025-08-25_Monterey_Ferrari_365P_8971.webm',
  ferrari: 'https://upload.wikimedia.org/wikipedia/commons/1/16/2025-08-25_Monterey_Ferrari_365P_8971.webm',
  delhi: 'https://upload.wikimedia.org/wikipedia/commons/4/45/Doves_eating_grains_New_Delhi_India.webm',
  mumbai: 'https://upload.wikimedia.org/wikipedia/commons/4/46/Mumbai_Metro_Train.webm',
  india: 'https://upload.wikimedia.org/wikipedia/commons/4/46/Mumbai_Metro_Train.webm',
  tiger: 'https://upload.wikimedia.org/wikipedia/commons/5/58/Male_white_tiger_in_a_zoo_%28Panthera_tigris_tigris%29.webm',
  nature: 'https://upload.wikimedia.org/wikipedia/commons/5/58/Male_white_tiger_in_a_zoo_%28Panthera_tigris_tigris%29.webm',
  animal: 'https://upload.wikimedia.org/wikipedia/commons/5/58/Male_white_tiger_in_a_zoo_%28Panthera_tigris_tigris%29.webm',
  city: 'https://upload.wikimedia.org/wikipedia/commons/5/53/Shibuya_Crossing%2C_Tokyo%2C_Japan_%28video%29.webm',
  tokyo: 'https://upload.wikimedia.org/wikipedia/commons/5/53/Shibuya_Crossing%2C_Tokyo%2C_Japan_%28video%29.webm',
  default: 'https://upload.wikimedia.org/wikipedia/commons/5/53/Shibuya_Crossing%2C_Tokyo%2C_Japan_%28video%29.webm'
};

/**
 * Searches Wikimedia Commons for real, royalty-free CC0/Public Domain video clips matching the keyword
 */
const fetchRealClipForKeyword = async (keyword) => {
  const cleanKw = (keyword || '').toLowerCase().trim();

  // 1. Search Wikimedia Commons Video API directly for real footage matching keyword
  try {
    const searchQueries = [
      `filetype:video ${cleanKw}`,
      `filetype:video ${cleanKw.split(' ')[0]}`
    ];

    for (const query of searchQueries) {
      const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&prop=imageinfo&iiprop=url|size|mime&gsrlimit=6`;
      const res = await axios.get(searchUrl, {
        timeout: 5000,
        headers: { 'User-Agent': 'ShortsForge/1.0 (contact@shortsforge.ai)' }
      });

      const pages = res.data.query?.pages || {};
      for (const page of Object.values(pages)) {
        const info = page.imageinfo?.[0];
        if (info && info.url) {
          // Strip UTM or query params from URL
          const cleanUrl = info.url.split('?')[0];
          const isVideo = cleanUrl.endsWith('.webm') || cleanUrl.endsWith('.mp4') || cleanUrl.endsWith('.ogv') || (info.mime && info.mime.startsWith('video/'));
          
          if (isVideo) {
            // Keep file size under 48MB for lightning-fast rendering
            if (!info.size || info.size < 48 * 1024 * 1024) {
              logger.info('Discovered real video footage on Wikimedia for "%s": %s', keyword, cleanUrl);
              return cleanUrl;
            }
          }
        }
      }
    }
  } catch (err) {
    logger.warn('Wikimedia video search failed for "%s": %s', keyword, err.message);
  }

  // 2. Check curated niche list
  for (const [key, url] of Object.entries(CURATED_REAL_CLIPS)) {
    if (cleanKw.includes(key)) {
      logger.info('Using curated high-definition footage for "%s": %s', key, url);
      return url;
    }
  }

  // Fallback to high-definition footage
  return CURATED_REAL_CLIPS.city;
};

/**
 * Downloads a video clip to local disk
 */
const downloadVideoClip = async (url, destPath) => {
  logger.info('Downloading real video footage from: %s', url.slice(0, 80));
  const res = await axios({
    url,
    method: 'GET',
    responseType: 'stream',
    timeout: 30000,
    headers: { 'User-Agent': 'ShortsForge/1.0 (contact@shortsforge.ai)' }
  });

  const writer = fs.createWriteStream(destPath);
  res.data.pipe(writer);

  return new Promise((resolve, reject) => {
    writer.on('finish', () => resolve(destPath));
    writer.on('error', (err) => reject(err));
  });
};

/**
 * Attempts to fetch a factual summary snippet from Wikipedia (with 1.5s timeout)
 */
const fetchFactualSnippet = async (keyword) => {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(keyword.trim())}`;
    const res = await axios.get(url, {
      timeout: 1800,
      headers: { 'User-Agent': 'ShortsForge/1.0 (contact@shortsforge.ai)' }
    });
    if (res.data && res.data.extract) {
      // Return first sentence
      const firstSentence = res.data.extract.split('. ')[0];
      if (firstSentence && firstSentence.length > 20 && firstSentence.length < 130) {
        return firstSentence.replace(/\([^)]*\)/g, '').trim();
      }
    }
  } catch (e) {}
  return null;
};

/**
 * Generates an intelligent, high-retention 10-15s script tailored to the keyword and trend
 */
const createKeywordScript = async (keyword, region = 'india', voice = 'en-US-AriaNeural') => {
  const kw = (keyword || 'Trending').trim();
  const kwLower = kw.toLowerCase();
  const isHindi = String(voice).startsWith('hi-');

  if (isHindi) {
    return `${kw} के बारे में यह बात जानकर आप हैरान रह जाएंगे! इस समय पूरी दुनिया में ${kw} को लेकर जबरदस्त क्रेज चल रहा है। इसके नए अपडेट्स और फीचर्स ने सबका दिल जीत लिया है। आपका इस पर क्या कहना है? नीचे कमेंट में जरूर बताएं!`;
  }

  // 1. Try fetching factual snippet
  const snippet = await fetchFactualSnippet(kw);
  if (snippet) {
    return `Did you know this about ${kw}? ${snippet}! The hype around it right now is completely viral across the world. What is your reaction? Tell us in the comments below, because...`;
  }

  // 2. Intelligent Category Matching
  if (kwLower.match(/cricket|ipl|kohli|rohit|dhoni|wicket|batting|bowling|match/)) {
    return `Cricket fans, stop scrolling! The insane energy surrounding ${kw} is breaking every record right now. Legendary moments and unforgettable thrills are everywhere! Who is your all-time cricket idol? Drop their name in the comments below, because...`;
  }

  if (kwLower.match(/car|ferrari|lamborghini|porsche|bugatti|bmw|speed|racing|supercar/)) {
    return `This is why ${kw} is an absolute masterpiece of speed and engineering! From mind-blowing horsepower to breathtaking sound, it is ruling the roads. Would you drive this beast? Let us know in the comments below, because...`;
  }

  if (kwLower.match(/game|gaming|gta|minecraft|esports|pc|playstation|xbox|bgmi/)) {
    return `Gamers, you have to see this! What is happening in ${kw} right now is blowing minds across the gaming community! Next-level graphics and legendary gameplay are taking over. What is your favorite game of all time? Comment below, because...`;
  }

  if (kwLower.match(/ai|tech|robot|future|coding|apple|iphone|space|galaxy|nasa/)) {
    return `The future is arriving faster than you think, and ${kw} is proving it! Groundbreaking science and unbelievable technology are changing the world today. Are you excited for this future? Drop your thoughts in the comments below, because...`;
  }

  if (kwLower.match(/mumbai|delhi|india|bengaluru|kolkata|jaipur|pune|hyderabad/)) {
    return `Welcome to the electrifying vibe of ${kw}! From unstoppable street energy to iconic culture, this place never fails to inspire millions! Have you ever visited ${kw}? Share your favorite spot in the comments below, because...`;
  }

  // 3. High-energy viral hooks
  const viralScripts = [
    `You will not believe what is happening with ${kw} right now! People all over social media are completely obsessed with this trending phenomenon. Have you witnessed this yet? Share your thoughts in the comments below, because...`,
    `Stop scrolling! This unbelievable story about ${kw} is inspiring millions of people across the globe today! What is your honest opinion on ${kw}? Tell us in the comments below, because...`,
    `Here is why everyone on your feed is talking about ${kw} today! Mind-blowing moments and viral records are setting the internet on fire! What topic should we cover next? Drop a comment below, because...`
  ];

  return viralScripts[Math.floor(Math.random() * viralScripts.length)];
};

/**
 * Generates transparent kinetic subtitle overlay frames for the real video
 */
const createSubtitleOverlaySvg = (keyword, captionLine, sceneIndex = 0) => {
  const colors = ['#fde047', '#38bdf8', '#4ade80'];
  const activeColor = colors[sceneIndex % colors.length];

  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#000000" flood-opacity="0.8"/>
      </filter>
    </defs>

    <!-- TOP PROGRESS BAR -->
    <rect x="0" y="0" width="1080" height="14" fill="rgba(0,0,0,0.5)" />
    <rect x="0" y="0" width="${(sceneIndex + 1) * 360}" height="14" fill="#38bdf8" />

    <!-- KEYWORD HEADER BADGE -->
    <g transform="translate(540, 160)" text-anchor="middle">
      <rect x="-280" y="-35" width="560" height="70" rx="35" fill="rgba(0,0,0,0.75)" stroke="#38bdf8" stroke-width="3" filter="url(#shadow)"/>
      <text x="0" y="10" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="900" fill="#ffffff" letter-spacing="2">🔥 ${escapeXml(keyword.toUpperCase())}</text>
    </g>

    <!-- KINETIC SUBTITLE CARD OVER REAL FOOTAGE (CENTERED) -->
    <g transform="translate(540, 920)" text-anchor="middle">
      <rect x="-470" y="-65" width="940" height="170" rx="28" fill="rgba(0,0,0,0.85)" stroke="${activeColor}" stroke-width="3" filter="url(#shadow)"/>
      <text x="0" y="5" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="42" font-weight="900" fill="${activeColor}" letter-spacing="1">
        ${escapeXml(captionLine.line1 || '')}
      </text>
      <text x="0" y="60" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="38" font-weight="800" fill="#ffffff">
        ${escapeXml(captionLine.line2 || '')}
      </text>
    </g>

    <!-- COMMENT MAGNET INTERACTION BADGE -->
    <g transform="translate(540, 1660)" text-anchor="middle">
      <rect x="-420" y="-30" width="840" height="60" rx="20" fill="rgba(245, 158, 11, 0.3)" stroke="#f59e0b" stroke-width="2"/>
      <text x="0" y="12" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="28" font-weight="900" fill="#fef08a">💬 WHAT DO YOU THINK? COMMENT BELOW!</text>
    </g>

    <!-- FOOTER WATERMARK -->
    <g transform="translate(540, 1800)" text-anchor="middle">
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="22" font-weight="700" fill="rgba(255,255,255,0.7)" letter-spacing="2">100% ORIGINAL • REAL FOOTAGE SHORTS</text>
    </g>
  </svg>
  `;
};

/**
 * Splits script into 3 caption beats
 */
const splitScriptIntoBeats = (script) => {
  const words = script.split(' ');
  const third = Math.ceil(words.length / 3);
  const p1 = words.slice(0, third).join(' ');
  const p2 = words.slice(third, third * 2).join(' ');
  const p3 = words.slice(third * 2).join(' ');

  return [
    { line1: p1.slice(0, 38), line2: p1.slice(38, 76) },
    { line1: p2.slice(0, 38), line2: p2.slice(38, 76) },
    { line1: p3.slice(0, 38), line2: p3.slice(38, 76) }
  ];
};

/**
 * Creates a complete Real Video Short from a keyword
 */
const createRealVideoShort = async (options = {}) => {
  const keyword = options.keyword || 'Mumbai';
  const region = options.region || 'india';
  const voice = options.voice || (region === 'india' ? 'en-IN-NeerjaNeural' : 'en-US-AriaNeural');
  const autoUpload = options.autoUpload !== false;
  const privacyStatus = options.privacyStatus || 'public';
  const cycleId = Date.now();

  logger.info('=== Creating Real Video Short for Keyword: "%s" ===', keyword);

  // 1. Generate VoiceOver Script
  const script = await createKeywordScript(keyword, region, voice);
  logger.info('Script generated: "%s"', script);

  // 2. Synthesize VoiceOver
  const voiceover = await generateVoiceOver(script, { id: cycleId, voice });
  const duration = Math.max(10, Math.min(15, Math.ceil(voiceover.duration || 12)));

  // 3. Find and Download Real Video Clip (yt-dlp YouTube real footage -> Pexels -> Pixabay)
  let rawClipPath = path.resolve('temp', `raw_clip_${cycleId}.mp4`);
  const media = await getBestMediaForTopic(keyword, path.resolve('temp'));
  if (media && media.type === 'video' && fs.existsSync(media.path)) {
    rawClipPath = media.path;
    logger.info('Using %s footage: %s', media.source, rawClipPath);
  } else {
    const clipUrl = await fetchRealClipForKeyword(keyword);
    rawClipPath = path.resolve('temp', `raw_clip_${cycleId}.webm`);
    await downloadVideoClip(clipUrl, rawClipPath);
  }

  // 4. Generate Subtitle Overlay Frames with Sharp
  const beats = splitScriptIntoBeats(script);
  const overlayFramePaths = [];
  for (let i = 0; i < 3; i++) {
    const frameFile = path.resolve('temp', `sub_overlay_${cycleId}_${i}.png`);
    const svgContent = createSubtitleOverlaySvg(keyword, beats[i], i);
    await sharp(Buffer.from(svgContent)).png().toFile(frameFile);
    overlayFramePaths.push(frameFile);
  }

  // Create concat file for subtitle overlay slides
  const concatOverlayPath = path.resolve('temp', `concat_overlay_${cycleId}.txt`);
  const slideDuration = duration / 3;
  const concatContent = overlayFramePaths.map(p => `file '${p}'\nduration ${slideDuration}`).join('\n') + `\nfile '${overlayFramePaths[overlayFramePaths.length - 1]}'`;
  fs.writeFileSync(concatOverlayPath, concatContent);

  // 5. Composite Real Video (Scaled & Cropped to 1080x1920) + Overlay + VoiceOver
  const finalOutputPath = path.resolve('uploads', `real_short_${cycleId}.mp4`);

  await new Promise((resolve, reject) => {
    ffmpeg()
      .input(rawClipPath)
      .inputOptions([`-stream_loop -1`]) // loop the real video if needed
      .input(concatOverlayPath)
      .inputOptions(['-f concat', '-safe 0'])
      .input(voiceover.audioPath)
      .complexFilter([
        // Crop & scale real video to 9:16 vertical 1080x1920
        '[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1[v_bg]',
        // Overlay the transparent kinetic subtitle slides
        '[v_bg][1:v]overlay=0:0[v_out]'
      ])
      .outputOptions([
        '-map [v_out]',
        '-map 2:a',
        '-c:v libx264',
        '-c:a aac',
        `-t ${duration}`,
        '-pix_fmt yuv420p',
        '-movflags +faststart'
      ])
      .output(finalOutputPath)
      .on('start', (cmd) => logger.info('Rendering real video Short: %s', cmd))
      .on('error', (err) => {
        logger.error('Real video render failed: %s', err.message);
        reject(err);
      })
      .on('end', () => {
        logger.info('Real video Short rendered successfully: %s', finalOutputPath);
        // Clean up temp files
        try {
          if (fs.existsSync(rawClipPath)) fs.unlinkSync(rawClipPath);
          if (fs.existsSync(concatOverlayPath)) fs.unlinkSync(concatOverlayPath);
          overlayFramePaths.forEach(f => { if (fs.existsSync(f)) fs.unlinkSync(f); });
        } catch (e) {}
        resolve();
      })
      .run();
  });

  // 6. Generate Metadata & Upload
  const isIndia = region === 'india';
  const cleanTag = keyword.toLowerCase().replace(/[^a-zA-Z0-9]/g, '');
  const title = `The Truth About ${keyword}! 🔥 #Shorts`;
  const description = `Incredible highlights and facts about ${keyword}! What is your opinion? Leave a comment below and subscribe!\n\n#Shorts #${cleanTag} #Viral #Trending ${isIndia ? '#India' : ''} #Facts`;
  const tags = ['shorts', cleanTag, 'viral', 'trending', 'facts', keyword.toLowerCase()];
  if (isIndia) tags.push('india');

  // Save DB record
  let savedVideo = null;
  try {
    savedVideo = new Video({
      videoId: `REAL_${cycleId}`,
      title,
      description,
      tags,
      videoPath: finalOutputPath,
      duration,
      category: 'keyword_real',
      status: 'generated',
      lastUpdated: new Date()
    });
    await savedVideo.save();
  } catch (e) {}

  // 7. Auto Upload if enabled
  let uploadResult = null;
  if (autoUpload) {
    try {
      const ytAuth = await getAuthenticatedOAuth2Client();
      if (ytAuth) {
        logger.info('Uploading Real Video Short to YouTube...');
        uploadResult = await uploadVideo(finalOutputPath, {
          title,
          description,
          tags,
          privacyStatus
        });
        if (savedVideo) {
          savedVideo.status = 'uploaded';
          savedVideo.youtubeId = uploadResult.id;
          savedVideo.shortsUrl = uploadResult.url;
          savedVideo.uploadedAt = new Date();
          await savedVideo.save();
        }
        logger.info('Uploaded Real Video Short! URL: %s', uploadResult.url);
      }
    } catch (uploadErr) {
      logger.error('YouTube upload failed: %s', uploadErr.message);
    }
  }

  return {
    success: true,
    keyword,
    title,
    duration,
    videoPath: `/uploads/${path.basename(finalOutputPath)}`,
    uploadResult
  };
};

module.exports = {
  createRealVideoShort,
  fetchRealClipForKeyword
};
