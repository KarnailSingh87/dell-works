const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const logger = require('../../utils/logger');
const { getPart, getSagaById } = require('./cartoonStories');

// Helper: Escape XML special characters for SVG
const escapeXml = (unsafe) => {
  if (!unsafe) return '';
  return unsafe.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

/**
 * 100% Original Vector Character "Chiku" Rigs
 * Handcrafted SVG geometry in 'Not Your Type' minimalist 2D style.
 * Zero external copyrighted assets.
 */
const renderChikuAvatar = (emotion, bounceY = 0) => {
  // Center is X: 540, Base Y: 1050 + bounceY
  const baseY = 1050 + bounceY;

  // Common Hoodie / Body (Electric Cyan with Coral Accents)
  const bodySvg = `
    <!-- Hoodie Shoulders & Body -->
    <path d="M 280,${baseY + 360} Q 400,${baseY + 230} 540,${baseY + 240} Q 680,${baseY + 230} 800,${baseY + 360} L 820,1850 L 260,1850 Z" fill="#0284c7" stroke="#0f172a" stroke-width="10" stroke-linejoin="round"/>
    
    <!-- Hoodie Pocket / Details -->
    <path d="M 380,${baseY + 480} Q 540,${baseY + 520} 700,${baseY + 480} L 670,${baseY + 620} Q 540,${baseY + 660} 410,${baseY + 620} Z" fill="#0369a1" stroke="#0f172a" stroke-width="8"/>
    
    <!-- Hoodie Drawstrings -->
    <path d="M 470,${baseY + 260} Q 460,${baseY + 380} 450,${baseY + 440}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
    <circle cx="450" cy="${baseY + 445}" r="7" fill="#f43f5e" />
    <path d="M 610,${baseY + 260} Q 620,${baseY + 380} 630,${baseY + 440}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
    <circle cx="630" cy="${baseY + 445}" r="7" fill="#f43f5e" />

    <!-- Neck -->
    <rect x="490" y="${baseY + 160}" width="100" height="90" rx="10" fill="#ffffff" stroke="#0f172a" stroke-width="9"/>
  `;

  // Base Head: Round clean minimalist white face
  const headBase = `
    <!-- Head Outline -->
    <circle cx="540" cy="${baseY}" r="210" fill="#ffffff" stroke="#0f172a" stroke-width="11" />
    
    <!-- Iconic Hair (Messy Spiky Cartoon Fringe) -->
    <path d="M 340,${baseY - 70} Q 360,${baseY - 210} 520,${baseY - 230} Q 640,${baseY - 240} 730,${baseY - 90} Q 710,${baseY - 140} 660,${baseY - 170} Q 630,${baseY - 110} 590,${baseY - 180} Q 550,${baseY - 120} 480,${baseY - 180} Q 420,${baseY - 130} 370,${baseY - 160} Z" fill="#1e293b" stroke="#0f172a" stroke-width="10"/>
    
    <!-- Left & Right Cute Cartoon Ears -->
    <circle cx="330" cy="${baseY + 20}" r="32" fill="#ffffff" stroke="#0f172a" stroke-width="9"/>
    <path d="M 330,${baseY + 10} Q 320,${baseY + 25} 335,${baseY + 35}" fill="none" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
    <circle cx="750" cy="${baseY + 20}" r="32" fill="#ffffff" stroke="#0f172a" stroke-width="9"/>
    <path d="M 750,${baseY + 10} Q 760,${baseY + 25} 745,${baseY + 35}" fill="none" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
  `;

  // Expression Specifics
  let faceFeatures = '';

  switch (emotion) {
    case 'SHOCKED':
      faceFeatures = `
        <!-- Tiny Shrunk Shocked Pupils -->
        <circle cx="450" cy="${baseY - 20}" r="75" fill="#ffffff" stroke="#0f172a" stroke-width="8"/>
        <circle cx="450" cy="${baseY - 20}" r="12" fill="#0f172a"/>
        <circle cx="630" cy="${baseY - 20}" r="75" fill="#ffffff" stroke="#0f172a" stroke-width="8"/>
        <circle cx="630" cy="${baseY - 20}" r="12" fill="#0f172a"/>

        <!-- High Shocked Eyebrows -->
        <path d="M 400,${baseY - 120} Q 450,${baseY - 150} 500,${baseY - 120}" fill="none" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>
        <path d="M 580,${baseY - 120} Q 630,${baseY - 150} 680,${baseY - 120}" fill="none" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>

        <!-- Jaw Dropped Open Mouth with Tongue -->
        <path d="M 460,${baseY + 60} Q 540,${baseY + 40} 620,${baseY + 60} Q 630,${baseY + 190} 540,${baseY + 210} Q 450,${baseY + 190} 460,${baseY + 60} Z" fill="#b91c1c" stroke="#0f172a" stroke-width="9"/>
        <path d="M 500,${baseY + 160} Q 540,${baseY + 130} 580,${baseY + 160} Q 540,${baseY + 200} 500,${baseY + 160} Z" fill="#f43f5e"/>

        <!-- Giant Anime Sweat Drop -->
        <path d="M 720,${baseY - 90} C 700,${baseY - 50} 690,${baseY - 30} 690,${baseY - 10} A 25,25 0 0,0 740,${baseY - 10} C 740,${baseY - 30} 730,${baseY - 50} 720,${baseY - 90} Z" fill="#38bdf8" stroke="#0f172a" stroke-width="5"/>
      `;
      break;

    case 'CRYING':
      faceFeatures = `
        <!-- Squinting Crying Eyes (>< shapes) -->
        <path d="M 410,${baseY - 30} L 450,${baseY - 10} L 410,${baseY + 10}" fill="none" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
        <path d="M 670,${baseY - 30} L 630,${baseY - 10} L 670,${baseY + 10}" fill="none" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>

        <!-- Torrential Waterfall Tears Gushing Out -->
        <path d="M 430,${baseY} Q 360,${baseY + 100} 260,${baseY + 160} Q 180,${baseY + 280} 140,${baseY + 450} Q 220,${baseY + 360} 380,${baseY + 220} Z" fill="#38bdf8" opacity="0.85" stroke="#0284c7" stroke-width="6"/>
        <path d="M 650,${baseY} Q 720,${baseY + 100} 820,${baseY + 160} Q 900,${baseY + 280} 940,${baseY + 450} Q 860,${baseY + 360} 700,${baseY + 220} Z" fill="#38bdf8" opacity="0.85" stroke="#0284c7" stroke-width="6"/>

        <!-- Wailing Trembling Mouth -->
        <path d="M 460,${baseY + 90} Q 500,${baseY + 60} 540,${baseY + 80} Q 580,${baseY + 60} 620,${baseY + 90} Q 540,${baseY + 160} 460,${baseY + 90} Z" fill="#991b1b" stroke="#0f172a" stroke-width="9"/>
      `;
      break;

    case 'SMIRK':
      faceFeatures = `
        <!-- Mischievous Half-lidded Eyes -->
        <path d="M 410,${baseY - 20} Q 450,${baseY - 60} 490,${baseY - 20}" fill="none" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
        <circle cx="450" cy="${baseY - 10}" r="15" fill="#0f172a"/>
        <path d="M 590,${baseY - 20} Q 630,${baseY - 60} 670,${baseY - 20}" fill="none" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
        <circle cx="630" cy="${baseY - 10}" r="15" fill="#0f172a"/>

        <!-- Raised Scheming Eyebrows -->
        <path d="M 400,${baseY - 80} Q 440,${baseY - 110} 490,${baseY - 70}" fill="none" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>
        <path d="M 590,${baseY - 60} Q 640,${baseY - 90} 680,${baseY - 70}" fill="none" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>

        <!-- Sneaky Asymmetric Smirk with Gold Gleam -->
        <path d="M 470,${baseY + 70} Q 530,${baseY + 75} 630,${baseY + 35}" fill="none" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
        <!-- Gleam Star on Tooth -->
        <polygon points="630,${baseY + 25} 635,${baseY + 35} 645,${baseY + 35} 637,${baseY + 42} 640,${baseY + 52} 630,${baseY + 45} 620,${baseY + 52} 623,${baseY + 42} 615,${baseY + 35} 625,${baseY + 35}" fill="#facc15"/>
      `;
      break;

    case 'PANIC':
      faceFeatures = `
        <!-- Huge Spiral / Dizzy Eyes -->
        <circle cx="450" cy="${baseY - 15}" r="50" fill="#ffffff" stroke="#0f172a" stroke-width="8"/>
        <path d="M 450,${baseY - 15} m -25, 0 a 25,25 0 1,0 50,0 a 20,20 0 1,0 -40,0 a 12,12 0 1,0 24,0" fill="none" stroke="#0f172a" stroke-width="5"/>
        <circle cx="630" cy="${baseY - 15}" r="50" fill="#ffffff" stroke="#0f172a" stroke-width="8"/>
        <path d="M 630,${baseY - 15} m -25, 0 a 25,25 0 1,0 50,0 a 20,20 0 1,0 -40,0 a 12,12 0 1,0 24,0" fill="none" stroke="#0f172a" stroke-width="5"/>

        <!-- Wavy Trembling Mouth -->
        <path d="M 460,${baseY + 80} Q 490,${baseY + 110} 520,${baseY + 75} Q 550,${baseY + 110} 580,${baseY + 75} Q 610,${baseY + 105} 630,${baseY + 80}" fill="none" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>

        <!-- Multiple Sweat Beads Flying Off -->
        <circle cx="340" cy="${baseY - 60}" r="12" fill="#38bdf8"/>
        <circle cx="730" cy="${baseY - 70}" r="14" fill="#38bdf8"/>
        <circle cx="750" cy="${baseY - 20}" r="10" fill="#38bdf8"/>
      `;
      break;

    case 'VICTORY':
      faceFeatures = `
        <!-- Thug Life / Cool 8-bit Sunglasses -->
        <rect x="380" y="${baseY - 50}" width="140" height="70" rx="10" fill="#0f172a"/>
        <rect x="560" y="${baseY - 50}" width="140" height="70" rx="10" fill="#0f172a"/>
        <rect x="520" y="${baseY - 30}" width="40" height="15" fill="#0f172a"/>
        <!-- Glasses Glare White Lines -->
        <line x1="400" y1="${baseY - 40}" x2="430" y2="${baseY + 10}" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
        <line x1="580" y1="${baseY - 40}" x2="610" y2="${baseY + 10}" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>

        <!-- Confident Grin -->
        <path d="M 470,${baseY + 80} Q 540,${baseY + 140} 610,${baseY + 80} Z" fill="#ffffff" stroke="#0f172a" stroke-width="8"/>
        <line x1="470" y1="${baseY + 80}" x2="610" y2="${baseY + 80}" stroke="#0f172a" stroke-width="6"/>
      `;
      break;

    default: // TALK_NEUTRAL / LAUGH
      faceFeatures = `
        <!-- Cheerful Wide Open Eyes with Sparkles -->
        <circle cx="450" cy="${baseY - 15}" r="45" fill="#ffffff" stroke="#0f172a" stroke-width="8"/>
        <circle cx="450" cy="${baseY - 15}" r="22" fill="#0f172a"/>
        <circle cx="440" cy="${baseY - 22}" r="7" fill="#ffffff"/>

        <circle cx="630" cy="${baseY - 15}" r="45" fill="#ffffff" stroke="#0f172a" stroke-width="8"/>
        <circle cx="630" cy="${baseY - 15}" r="22" fill="#0f172a"/>
        <circle cx="620" cy="${baseY - 22}" r="7" fill="#ffffff"/>

        <!-- Animated Talking Open Mouth -->
        <path d="M 470,${baseY + 60} Q 540,${baseY + 40} 610,${baseY + 60} Q 620,${baseY + 140} 540,${baseY + 150} Q 460,${baseY + 140} 470,${baseY + 60} Z" fill="#991b1b" stroke="#0f172a" stroke-width="8"/>
        <path d="M 500,${baseY + 120} Q 540,${baseY + 100} 580,${baseY + 120} Q 540,${baseY + 145} 500,${baseY + 120} Z" fill="#fb7185"/>
      `;
      break;
  }

  return `
    <g id="chiku-avatar">
      ${bodySvg}
      ${headBase}
      ${faceFeatures}
    </g>
  `;
};

/**
 * Procedural Dynamic Comic Background
 */
const renderComicBackground = (emotion, sceneIndex = 0) => {
  if (emotion === 'SHOCKED' || emotion === 'PANIC') {
    // High-tension Manga/Anime Speedlines & Red Alert
    return `
      <defs>
        <radialGradient id="alertGrad" cx="50%" cy="50%" r="70%">
          <stop offset="0%" stop-color="#ef4444" />
          <stop offset="60%" stop-color="#991b1b" />
          <stop offset="100%" stop-color="#450a0a" />
        </radialGradient>
      </defs>
      <rect width="1080" height="1920" fill="url(#alertGrad)" />
      
      <!-- Dramatic Speedline Rays -->
      <g stroke="rgba(255, 255, 255, 0.22)" stroke-width="14" stroke-linecap="round">
        <line x1="540" y1="960" x2="0" y2="100" />
        <line x1="540" y1="960" x2="0" y2="400" />
        <line x1="540" y1="960" x2="0" y2="800" />
        <line x1="540" y1="960" x2="0" y2="1300" />
        <line x1="540" y1="960" x2="0" y2="1700" />
        <line x1="540" y1="960" x2="1080" y2="100" />
        <line x1="540" y1="960" x2="1080" y2="400" />
        <line x1="540" y1="960" x2="1080" y2="800" />
        <line x1="540" y1="960" x2="1080" y2="1300" />
        <line x1="540" y1="960" x2="1080" y2="1700" />
        <line x1="540" y1="960" x2="200" y2="0" />
        <line x1="540" y1="960" x2="540" y2="0" />
        <line x1="540" y1="960" x2="880" y2="0" />
      </g>
    `;
  }

  if (emotion === 'CRYING') {
    // Somber Blue & Rain Stream pattern
    return `
      <defs>
        <linearGradient id="cryBg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#1e1b4b" />
          <stop offset="50%" stop-color="#1e3a8a" />
          <stop offset="100%" stop-color="#0f172a" />
        </linearGradient>
      </defs>
      <rect width="1080" height="1920" fill="url(#cryBg)" />
      <!-- Rain Strips -->
      <g stroke="#38bdf8" stroke-width="4" opacity="0.35" stroke-dasharray="20 40">
        <line x1="120" y1="0" x2="100" y2="1920" />
        <line x1="280" y1="0" x2="260" y2="1920" />
        <line x1="440" y1="0" x2="420" y2="1920" />
        <line x1="640" y1="0" x2="620" y2="1920" />
        <line x1="820" y1="0" x2="800" y2="1920" />
        <line x1="980" y1="0" x2="960" y2="1920" />
      </g>
    `;
  }

  if (emotion === 'VICTORY') {
    // Pop Art Celebration (Gold / Magenta Burst)
    return `
      <defs>
        <linearGradient id="vicBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#4c1d95" />
          <stop offset="50%" stop-color="#be185d" />
          <stop offset="100%" stop-color="#f59e0b" />
        </linearGradient>
      </defs>
      <rect width="1080" height="1920" fill="url(#vicBg)" />
      <!-- Confetti Stars -->
      <g fill="#fde047" opacity="0.8">
        <polygon points="180,250 190,275 215,275 195,290 205,315 180,300 155,315 165,290 145,275 170,275" />
        <polygon points="900,280 910,305 935,305 915,320 925,345 900,330 875,345 885,320 865,305 890,305" />
        <polygon points="260,820 270,845 295,845 275,860 285,885 260,870 235,885 245,860 225,845 250,845" />
        <polygon points="860,820 870,845 895,845 875,860 885,885 860,870 835,885 845,860 825,845 850,845" />
      </g>
    `;
  }

  // Default: Relatable Comic Pop-Art Gradient with Halftone Dots
  return `
    <defs>
      <linearGradient id="comicBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1e1b4b" />
        <stop offset="60%" stop-color="#312e81" />
        <stop offset="100%" stop-color="#0f172a" />
      </linearGradient>
      <pattern id="dotPattern" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
        <circle cx="20" cy="20" r="3.5" fill="rgba(255, 255, 255, 0.08)" />
      </pattern>
    </defs>
    <rect width="1080" height="1920" fill="url(#comicBg)" />
    <rect width="1080" height="1920" fill="url(#dotPattern)" />
  `;
};

/**
 * Builds Full 1080x1920 SVG Frame for Cartoon Short
 */
const createCartoonFrameSvg = ({
  sagaTitle,
  partNumber,
  totalParts,
  emotion,
  captionText,
  sceneIndex,
  totalScenes
}) => {
  // Bounce animation on avatar based on scene
  const bounceY = (sceneIndex % 2 === 0) ? -20 : 15;
  const bgSvg = renderComicBackground(emotion, sceneIndex);
  const avatarSvg = renderChikuAvatar(emotion, bounceY);

  // Calculate Progress Percent
  const progressPercent = Math.min(100, Math.round(((sceneIndex + 1) / totalScenes) * 100));

  // Clean caption text for display (split into 2 readable lines if long)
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
      .header-title { font-family: 'Impact', 'Arial Black', sans-serif; font-size: 42px; font-weight: 900; fill: #ffffff; letter-spacing: 1px; }
      .header-part { font-family: 'Impact', 'Arial Black', sans-serif; font-size: 50px; font-weight: 900; fill: #facc15; }
      .caption-text { font-family: 'Impact', 'Arial Black', sans-serif; font-size: 46px; font-weight: 900; fill: #ffffff; text-anchor: middle; }
      .caption-highlight { fill: #facc15; }
    </style>

    <!-- Background -->
    ${bgSvg}

    <!-- Series & Part Top Header Pill (Crucial for Binge-Watching & Retention) -->
    <g id="header-badge" transform="translate(60, 110)">
      <!-- Pill Container -->
      <rect x="0" y="0" width="960" height="130" rx="65" fill="#090d16" stroke="#f43f5e" stroke-width="6" opacity="0.95"/>
      
      <!-- Flame Icon -->
      <circle cx="70" cy="65" r="38" fill="#f43f5e" />
      <text x="70" y="78" font-size="34" text-anchor="middle" fill="#ffffff">🔥</text>

      <!-- Series Title -->
      <text x="130" y="58" class="header-title">${escapeXml(sagaTitle.toUpperCase())}</text>
      
      <!-- Serial Part Badge: Highlights PART 1/5, PART 2/5, etc. -->
      <text x="130" y="105" class="header-part">PART ${partNumber} OF ${totalParts} • CHIKU KAAND</text>
    </g>

    <!-- Character Avatar -->
    ${avatarSvg}

    <!-- Bottom Kinetic Comic Subtitle Box -->
    <g id="caption-card" transform="translate(60, 1500)">
      <!-- Comic Card Backdrop -->
      <rect x="0" y="0" width="960" height="260" rx="35" fill="#090d16" stroke="#38bdf8" stroke-width="8" opacity="0.96"/>
      
      <!-- Subtitle Text Lines -->
      <text x="480" y="105" class="caption-text">
        ${escapeXml(line1)}
      </text>
      ${line2 ? `
        <text x="480" y="175" class="caption-text" fill="#facc15">
          ${escapeXml(line2)}
        </text>
      ` : ''}

      <!-- Bottom Progress Bar -->
      <rect x="30" y="235" width="900" height="12" rx="6" fill="rgba(255, 255, 255, 0.15)"/>
      <rect x="30" y="235" width="${Math.max(20, (900 * progressPercent) / 100)}" height="12" rx="6" fill="#f43f5e"/>
    </g>

    <!-- Watermark / Channel Brand Pill -->
    <g transform="translate(730, 260)">
      <rect x="0" y="0" width="280" height="50" rx="25" fill="rgba(0, 0, 0, 0.6)" stroke="rgba(255, 255, 255, 0.2)" stroke-width="2"/>
      <text x="140" y="33" font-family="'Arial', sans-serif" font-size="20" font-weight="700" fill="#38bdf8" text-anchor="middle">@CHIKU_ANIMATION</text>
    </g>
  </svg>
  `;
};

/**
 * Procedural Strike-Proof Audio Cue Synthesizer using FFmpeg Filter Graphs
 * Generates comic sound cues without relying on external copyrighted audio!
 */
const synthesizeProceduralSfx = (outputPath, sfxType = 'boom') => {
  return new Promise((resolve, reject) => {
    let filter = 'sine=frequency=80:duration=0.6,afade=t=out:st=0.2:d=0.4';
    let duration = 0.6;

    if (sfxType === 'boing') {
      filter = 'sine=frequency=250:duration=0.5,afade=t=out:st=0.2:d=0.3';
      duration = 0.5;
    } else if (sfxType === 'sting') {
      filter = 'sine=frequency=440:duration=0.5,afade=t=out:st=0.1:d=0.4';
      duration = 0.5;
    }

    ffmpeg()
      .input(filter)
      .inputOptions(['-f', 'lavfi'])
      .duration(duration)
      .output(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err))
      .run();
  });
};

/**
 * Generate Voiceover using Edge-TTS with Cartoon Comedic Modulation
 * Voices: hi-IN-MadhurNeural (energetic boy) or en-IN-PrabhatNeural
 */
const generateCartoonVoiceover = async (cleanScript, outputPath, voice = 'hi-IN-MadhurNeural') => {
  return new Promise(async (resolve, reject) => {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      // Rate +14% and pitch slightly elevated for punchy cartoon comedic timing
      const { audioStream } = tts.toStream(cleanScript, { rate: '+14%', pitch: '+6Hz' });
      const fileStream = fs.createWriteStream(outputPath);

      audioStream.pipe(fileStream);

      fileStream.on('finish', () => resolve(outputPath));
      fileStream.on('error', (err) => reject(err));
      audioStream.on('error', (err) => reject(err));
    } catch (err) {
      reject(err);
    }
  });
};

/**
 * Parse script into emotion beats
 */
const parseScriptBeats = (script) => {
  // Matches tags like [SHOCKED], [PANIC], [CRY], [SMIRK], [VICTORY], [LAUGH], [TALK_NEUTRAL]
  const regex = /\[([A-Z_]+)\]\s*([^\[]+)/g;
  const beats = [];
  let match;

  while ((match = regex.exec(script)) !== null) {
    beats.push({
      emotion: match[1],
      text: match[2].trim()
    });
  }

  // Fallback if no tags found
  if (beats.length === 0) {
    beats.push({ emotion: 'TALK_NEUTRAL', text: script });
  }

  return beats;
};

/**
 * Main Cartoon Short Generator Function
 * Produces a full 1080x1920 9:16 vertical MP4 video with serial Part branding.
 */
const createCartoonShort = async ({
  sagaId = 'saga-01',
  partNumber = 1,
  voice = 'hi-IN-MadhurNeural'
}) => {
  const saga = getSagaById(sagaId);
  if (!saga) {
    throw new Error(`Saga not found: ${sagaId}`);
  }

  const part = getPart(sagaId, partNumber);
  if (!part) {
    throw new Error(`Part ${partNumber} not found for ${sagaId}`);
  }

  const timestamp = Date.now();
  const tempDir = path.resolve('temp', `cartoon_${sagaId}_p${partNumber}_${timestamp}`);
  fs.mkdirSync(tempDir, { recursive: true });

  logger.info(`[CartoonEngine] Starting generation: ${saga.sagaTitle} (Part ${partNumber}/5)`);

  try {
    // 1. Prepare Speech Script (strip bracketed tags for speech generation)
    const cleanSpeechText = part.script.replace(/\[[A-Z_]+\]/g, ' ').replace(/\s+/g, ' ').trim();
    const voiceAudioPath = path.join(tempDir, 'voice.mp3');

    // 2. Generate Voiceover
    logger.info(`[CartoonEngine] Synthesizing comedic voiceover (${voice})...`);
    await generateCartoonVoiceover(cleanSpeechText, voiceAudioPath, voice);

    // Probe voiceover duration
    const getDuration = (filePath) => {
      try {
        const out = require('child_process').execSync(
          `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`,
          { encoding: 'utf-8' }
        );
        return parseFloat(out.trim()) || 20;
      } catch (e) {
        return 20;
      }
    };
    const totalDuration = getDuration(voiceAudioPath);
    logger.info(`[CartoonEngine] Voiceover ready: duration = ${totalDuration.toFixed(1)}s`);

    // 3. Break Script into Visual Beats
    const beats = parseScriptBeats(part.script);
    const beatDuration = totalDuration / beats.length;

    // 4. Render Sharp Frames at 2 fps key-poses across duration
    const fps = 2;
    const totalFrames = Math.max(10, Math.ceil(totalDuration * fps));
    const frameFiles = [];

    logger.info(`[CartoonEngine] Rendering ${totalFrames} vector frames for 1080x1920 vertical format...`);

    for (let i = 0; i < totalFrames; i++) {
      const currentTime = i / fps;
      const currentBeatIndex = Math.min(beats.length - 1, Math.floor(currentTime / beatDuration));
      const currentBeat = beats[currentBeatIndex];

      const svgContent = createCartoonFrameSvg({
        sagaTitle: saga.sagaTitle,
        partNumber: part.partNumber,
        totalParts: 5,
        emotion: currentBeat.emotion,
        captionText: currentBeat.text,
        sceneIndex: i,
        totalScenes: totalFrames
      });

      const framePath = path.join(tempDir, `frame_${String(i).padStart(4, '0')}.png`);
      await sharp(Buffer.from(svgContent))
        .png({ quality: 90 })
        .toFile(framePath);

      frameFiles.push(framePath);
    }

    // 5. Synthesize 100% Strike-Proof Comedic Audio Cue
    const sfxPath = path.join(tempDir, 'sfx.wav');
    try {
      await synthesizeProceduralSfx(sfxPath, 'boom');
    } catch (sfxErr) {
      logger.warn('[CartoonEngine] SFX synthesis warning: %s', sfxErr.message);
    }

    // 6. Assemble Video with FFmpeg
    const outputFilename = `CARTOON_${saga.sagaId}_P${part.partNumber}_${timestamp}.mp4`;
    const outputPath = path.resolve('uploads', outputFilename);

    logger.info(`[CartoonEngine] Encoding final 9:16 vertical video with FFmpeg...`);

    await new Promise((resolve, reject) => {
      const command = ffmpeg()
        .input(path.join(tempDir, 'frame_%04d.png'))
        .inputFPS(fps)
        .input(voiceAudioPath);

      // Mix audio: voice + optional procedural sfx
      if (fs.existsSync(sfxPath)) {
        command
          .input(sfxPath)
          .complexFilter([
            '[1:a]volume=1.0[v_speech]',
            '[2:a]adelay=1500|1500,volume=0.4[v_sfx]',
            '[v_speech][v_sfx]amix=inputs=2:duration=first[a_out]'
          ])
          .outputOptions(['-map 0:v', '-map [a_out]']);
      } else {
        command.outputOptions(['-map 0:v', '-map 1:a']);
      }

      command
        .videoCodec('libx264')
        .outputOptions([
          '-pix_fmt yuv420p',
          '-r 30',
          `-t ${totalDuration}`,
          '-preset fast',
          '-crf 22',
          '-movflags +faststart'
        ])
        .output(outputPath)
        .on('end', () => resolve(outputPath))
        .on('error', (err) => reject(err))
        .run();
    });

    logger.info(`[CartoonEngine] Successfully created Cartoon Short: ${outputPath}`);

    // Clean up temporary frames
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (cleanupErr) {}

    // Generate Complete SEO Metadata for YouTube
    const seoTitle = `${saga.sagaTitle} (Part ${part.partNumber}/5) 😱 #Shorts #Cartoon #NotYourType`;
    const seoDescription = `PART ${part.partNumber} OF 5: ${saga.hindiTitle}!\n\n` +
      `🔥 Episode Summary: ${part.hook}\n\n` +
      `👉 ${part.cliffhanger}\n\n` +
      `📺 Watch All Parts in the Chiku Animation Series!\n` +
      `⏮️ Previous: ${part.partNumber > 1 ? `Part ${part.partNumber - 1}` : 'First Episode'}\n` +
      `⏭️ Next: ${part.partNumber < 5 ? `Part ${part.partNumber + 1} (Coming Next!)` : 'Grand Finale!'}\n\n` +
      `#shorts #notyourtype #animation #cartoon #indiananimation #storytime #hindi #relatable #comedy`;

    const seoTags = [
      'shorts',
      'not your type',
      'cartoon',
      'animation',
      'hindi animation',
      'storytime animation',
      'chiku animation',
      'indian cartoon',
      `part ${part.partNumber}`,
      'funny shorts',
      'school life'
    ];

    return {
      success: true,
      sagaId,
      sagaTitle: saga.sagaTitle,
      partNumber: part.partNumber,
      totalParts: 5,
      videoPath: outputPath,
      webVideoPath: `/uploads/${outputFilename}`,
      duration: Math.round(totalDuration),
      metadata: {
        title: seoTitle,
        description: seoDescription,
        tags: seoTags
      }
    };
  } catch (err) {
    logger.error(`[CartoonEngine] Generation failed: %s`, err.message);
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {}
    throw err;
  }
};

module.exports = {
  createCartoonShort,
  createCartoonFrameSvg,
  renderChikuAvatar
};
