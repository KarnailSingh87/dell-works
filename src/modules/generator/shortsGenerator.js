const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const logger = require('../../utils/logger');

/**
 * Escapes XML/SVG special characters
 */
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
 * Weather icon SVG snippets
 */
const getWeatherIconSvg = (iconType, color = '#f59e0b') => {
  switch (iconType) {
    case 'sunny':
      return `
        <circle cx="540" cy="620" r="100" fill="${color}" filter="url(#glow)"/>
        <g stroke="${color}" stroke-width="12" stroke-linecap="round" opacity="0.9">
          <line x1="540" y1="460" x2="540" y2="490" />
          <line x1="540" y1="750" x2="540" y2="780" />
          <line x1="380" y1="620" x2="410" y2="620" />
          <line x1="670" y1="620" x2="700" y2="620" />
          <line x1="427" y1="507" x2="448" y2="528" />
          <line x1="632" y1="712" x2="653" y2="733" />
          <line x1="427" y1="733" x2="448" y2="712" />
          <line x1="632" y1="528" x2="653" y2="507" />
        </g>
      `;
    case 'rain':
      return `
        <path d="M420,630 a60,60 0 0,1 110,-30 a80,80 0 0,1 150,20 a60,60 0 0,1 -20,110 l-220,0 a50,50 0 0,1 -20,-100 z" fill="#60a5fa" filter="url(#glow)"/>
        <g stroke="#38bdf8" stroke-width="10" stroke-linecap="round">
          <line x1="460" y1="760" x2="440" y2="810" />
          <line x1="530" y1="760" x2="510" y2="810" />
          <line x1="600" y1="760" x2="580" y2="810" />
        </g>
      `;
    case 'thunder':
      return `
        <path d="M420,600 a60,60 0 0,1 110,-30 a80,80 0 0,1 150,20 a60,60 0 0,1 -20,110 l-220,0 a50,50 0 0,1 -20,-100 z" fill="#475569"/>
        <polygon points="530,680 500,750 540,750 520,830 580,730 540,730" fill="#facc15" filter="url(#glow)"/>
      `;
    case 'snow':
      return `
        <circle cx="540" cy="620" r="70" fill="#bae6fd" filter="url(#glow)"/>
        <g stroke="#ffffff" stroke-width="8" stroke-linecap="round">
          <line x1="540" y1="510" x2="540" y2="730" />
          <line x1="430" y1="620" x2="650" y2="620" />
          <circle cx="480" cy="780" r="8" fill="#e0f2fe"/>
          <circle cx="540" cy="800" r="10" fill="#e0f2fe"/>
          <circle cx="600" cy="780" r="8" fill="#e0f2fe"/>
        </g>
      `;
    default: // cloudy
      return `
        <path d="M430,630 a70,70 0 0,1 120,-30 a90,90 0 0,1 160,20 a70,70 0 0,1 -20,120 l-240,0 a60,60 0 0,1 -20,-110 z" fill="#38bdf8" filter="url(#glow)"/>
        <circle cx="620" cy="550" r="50" fill="#f59e0b" opacity="0.8"/>
      `;
  }
};

/**
 * Builds SVG frame buffer for Weather Shorts
 */
const createWeatherFrameSvg = (data, captionText, sceneIndex = 0) => {
  const [bg1, bg2, bg3] = data.bgGradient || ['#0f172a', '#1e293b', '#0284c7'];
  const iconSvg = getWeatherIconSvg(data.conditionIcon, data.conditionColor);

  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}" />
        <stop offset="50%" stop-color="${bg2}" />
        <stop offset="100%" stop-color="${bg3}" />
      </linearGradient>
      
      <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="rgba(255, 255, 255, 0.12)" />
        <stop offset="100%" stop-color="rgba(255, 255, 255, 0.04)" />
      </linearGradient>

      <linearGradient id="textGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="100%" stop-color="${data.conditionColor || '#38bdf8'}" />
      </linearGradient>

      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="24" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>

      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="16" stdDeviation="20" flood-color="#000000" flood-opacity="0.5"/>
      </filter>
    </defs>

    <!-- Background -->
    <rect width="1080" height="1920" fill="url(#bg)" />

    <!-- Ambient glowing orbs -->
    <circle cx="200" cy="300" r="280" fill="${data.conditionColor || '#38bdf8'}" opacity="0.15" filter="url(#glow)" />
    <circle cx="880" cy="1100" r="320" fill="${bg3}" opacity="0.25" filter="url(#glow)" />

    <!-- TOP HEADER -->
    <g transform="translate(540, 160)" text-anchor="middle">
      <rect x="-240" y="-35" width="480" height="70" rx="35" fill="rgba(0,0,0,0.4)" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>
      <circle cx="-180" cy="0" r="10" fill="#ef4444">
        <animate attributeName="opacity" values="1;0.4;1" dur="1.5s" repeatCount="indefinite"/>
      </circle>
      <text x="15" y="10" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="26" font-weight="800" fill="#ffffff" letter-spacing="3">LIVE WEATHER FLASH</text>
    </g>

    <!-- CITY & COUNTRY -->
    <g transform="translate(540, 320)" text-anchor="middle">
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="78" font-weight="900" fill="url(#textGrad)" letter-spacing="2">${escapeXml(data.city.toUpperCase())}</text>
      <text x="0" y="55" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="30" font-weight="600" fill="#94a3b8" letter-spacing="4">${escapeXml(data.country ? data.country.toUpperCase() : 'GLOBAL FORECAST')} • ${escapeXml(data.date)}</text>
    </g>

    <!-- HERO WEATHER CARD -->
    <rect x="90" y="440" width="900" height="570" rx="40" fill="url(#cardGrad)" stroke="rgba(255,255,255,0.15)" stroke-width="3" filter="url(#shadow)" />

    <!-- Weather Graphic Icon -->
    ${iconSvg}

    <!-- Huge Temperature readout -->
    <g transform="translate(540, 870)" text-anchor="middle">
      <text x="-40" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="140" font-weight="900" fill="#ffffff" letter-spacing="-2">${data.tempC}°C</text>
      <text x="170" y="-30" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="52" font-weight="700" fill="#cbd5e1">/ ${data.tempF}°F</text>
      
      <!-- Condition pill badge -->
      <rect x="-180" y="35" width="360" height="54" rx="27" fill="${data.conditionColor || '#38bdf8'}" opacity="0.25" />
      <text x="0" y="72" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="800" fill="#ffffff" letter-spacing="1">${escapeXml(data.conditionName.toUpperCase())}</text>
    </g>

    <!-- 3-PILL METRICS GRID -->
    <g transform="translate(90, 1050)">
      <!-- Card 1: High / Low -->
      <g transform="translate(0, 0)">
        <rect width="280" height="170" rx="28" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" stroke-width="2" />
        <text x="140" y="55" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="22" font-weight="700" fill="#94a3b8">MAX / MIN</text>
        <text x="140" y="115" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="40" font-weight="900" fill="#f87171">${data.maxTempC}° <tspan fill="#60a5fa">/ ${data.minTempC}°</tspan></text>
      </g>

      <!-- Card 2: Wind Speed -->
      <g transform="translate(310, 0)">
        <rect width="280" height="170" rx="28" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" stroke-width="2" />
        <text x="140" y="55" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="22" font-weight="700" fill="#94a3b8">WIND</text>
        <text x="140" y="115" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="38" font-weight="900" fill="#38bdf8">${data.windSpeed} <tspan font-size="24" font-weight="600">km/h</tspan></text>
      </g>

      <!-- Card 3: Humidity -->
      <g transform="translate(620, 0)">
        <rect width="280" height="170" rx="28" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" stroke-width="2" />
        <text x="140" y="55" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="22" font-weight="700" fill="#94a3b8">HUMIDITY</text>
        <text x="140" y="115" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="38" font-weight="900" fill="#a78bfa">${data.humidity}%</text>
      </g>
    </g>

    <!-- TOP RETENTION PROGRESS BAR (Encourages complete watch-through) -->
    <rect x="0" y="0" width="1080" height="12" fill="rgba(255,255,255,0.1)" />
    <rect x="0" y="0" width="${(sceneIndex + 1) * 360}" height="12" fill="url(#textGrad)" />

    <!-- KINETIC CAPTIONS CARD (LOWER THIRD FOR HIGH RETENTION) -->
    <g transform="translate(540, 1380)" text-anchor="middle">
      <rect x="-470" y="-70" width="940" height="180" rx="32" fill="rgba(10, 15, 30, 0.88)" stroke="#fbbf24" stroke-width="3" filter="url(#shadow)"/>
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="38" font-weight="900" fill="#fde047" letter-spacing="1">
        ${escapeXml(captionText.line1 || '')}
      </text>
      <text x="0" y="55" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="36" font-weight="800" fill="#ffffff" letter-spacing="1">
        ${escapeXml(captionText.line2 || '')}
      </text>
    </g>

    <!-- COMMENT MAGNET INTERACTION BADGE (Algorithm Booster) -->
    <g transform="translate(540, 1640)" text-anchor="middle">
      <rect x="-440" y="-30" width="880" height="64" rx="20" fill="rgba(245, 158, 11, 0.22)" stroke="#f59e0b" stroke-width="2"/>
      <text x="0" y="12" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="28" font-weight="900" fill="#fef08a" letter-spacing="1">💬 WHICH CITY NEXT? COMMENT BELOW!</text>
    </g>

    <!-- FOOTER BRANDING -->
    <g transform="translate(540, 1790)" text-anchor="middle">
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="24" font-weight="700" fill="#64748b" letter-spacing="3">100% ORIGINAL • WEATHER SHORTS</text>
      <text x="0" y="35" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="600" fill="#38bdf8">SUBSCRIBE FOR DAILY UPDATES</text>
    </g>
  </svg>
  `;
};

/**
 * Builds SVG frame buffer for Trending Topics Shorts
 */
const createTrendFrameSvg = (data, captionText, sceneIndex = 0) => {
  const [bg1, bg2, bg3] = data.bgGradient || ['#090d16', '#1e112a', '#3b0764'];
  const themeColor = data.color || '#f43f5e';
  const badgeText = data.categoryBadge || '🔥 VIRAL TREND ALERT';
  const icon = data.categoryIcon || '🚀';

  return `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="trendBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}" />
        <stop offset="50%" stop-color="${bg2}" />
        <stop offset="100%" stop-color="${bg3}" />
      </linearGradient>

      <linearGradient id="fireGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="100%" stop-color="${themeColor}" />
      </linearGradient>

      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="16" stdDeviation="20" flood-color="#000000" flood-opacity="0.5"/>
      </filter>
    </defs>

    <!-- Background -->
    <rect width="1080" height="1920" fill="url(#trendBg)" />

    <!-- TOP RETENTION PROGRESS BAR -->
    <rect x="0" y="0" width="1080" height="12" fill="rgba(255,255,255,0.1)" />
    <rect x="0" y="0" width="${(sceneIndex + 1) * 360}" height="12" fill="${themeColor}" />

    <!-- TOP BADGE -->
    <g transform="translate(540, 160)" text-anchor="middle">
      <rect x="-300" y="-35" width="600" height="70" rx="35" fill="rgba(0, 0, 0, 0.4)" stroke="${themeColor}" stroke-width="2"/>
      <text x="0" y="10" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="26" font-weight="800" fill="#ffffff" letter-spacing="2">${escapeXml(badgeText)}</text>
    </g>

    <!-- SEARCH VOLUME / STATS PILL -->
    <g transform="translate(540, 270)" text-anchor="middle">
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="30" font-weight="700" fill="#38bdf8">${escapeXml(data.traffic || 'Breaking viral records today!')}</text>
    </g>

    <!-- HERO CARD -->
    <rect x="90" y="340" width="900" height="720" rx="40" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="3" filter="url(#shadow)" />

    <!-- ICON -->
    <text x="540" y="520" text-anchor="middle" font-size="130">${icon}</text>

    <!-- TOPIC TITLE & SUBJECT -->
    <g transform="translate(540, 670)" text-anchor="middle">
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="56" font-weight="900" fill="url(#fireGrad)">
        ${escapeXml((data.subject || data.title || '').slice(0, 32))}
      </text>
      <text x="0" y="85" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="32" font-weight="600" fill="#cbd5e1">
        ${escapeXml((data.description || 'Positive highlights breaking the internet today!').slice(0, 75))}
      </text>
    </g>

    <!-- STATS TAG PILL -->
    <g transform="translate(540, 890)" text-anchor="middle">
      <rect x="-240" y="-25" width="480" height="50" rx="25" fill="${themeColor}" opacity="0.25" />
      <text x="0" y="8" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="24" font-weight="800" fill="#ffffff" letter-spacing="1">✨ 100% POSITIVE NEWS</text>
    </g>

    <!-- KINETIC CAPTIONS -->
    <g transform="translate(540, 1380)" text-anchor="middle">
      <rect x="-470" y="-70" width="940" height="180" rx="32" fill="rgba(10, 15, 30, 0.88)" stroke="${themeColor}" stroke-width="3" filter="url(#shadow)"/>
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="38" font-weight="900" fill="#fde047" letter-spacing="1">
        ${escapeXml(captionText.line1 || '')}
      </text>
      <text x="0" y="55" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="36" font-weight="800" fill="#ffffff">
        ${escapeXml(captionText.line2 || '')}
      </text>
    </g>

    <!-- COMMENT MAGNET INTERACTION BADGE -->
    <g transform="translate(540, 1640)" text-anchor="middle">
      <rect x="-440" y="-30" width="880" height="64" rx="20" fill="rgba(245, 158, 11, 0.22)" stroke="#f59e0b" stroke-width="2"/>
      <text x="0" y="12" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="900" fill="#fef08a" letter-spacing="1">💬 WHAT DO YOU THINK? COMMENT BELOW!</text>
    </g>

    <!-- FOOTER -->
    <g transform="translate(540, 1790)" text-anchor="middle">
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="24" font-weight="700" fill="#64748b" letter-spacing="3">100% ORIGINAL • VIRAL SHORTS</text>
      <text x="0" y="35" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="600" fill="${themeColor}">SUBSCRIBE FOR POSITIVE DAILY HIGHLIGHTS</text>
    </g>
  </svg>
  `;
};

/**
 * Splits a script into 3 chronological caption beats for the 10-15s duration
 */
const splitScriptToCaptions = (script) => {
  const sentences = script.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length >= 3) {
    return [
      { line1: sentences[0].slice(0, 42), line2: sentences[0].slice(42, 85) },
      { line1: sentences[1].slice(0, 42), line2: sentences[1].slice(42, 85) },
      { line1: sentences.slice(2).join(' ').slice(0, 42), line2: sentences.slice(2).join(' ').slice(42, 85) }
    ];
  }

  const words = script.split(' ');
  const third = Math.ceil(words.length / 3);
  const p1 = words.slice(0, third).join(' ');
  const p2 = words.slice(third, third * 2).join(' ');
  const p3 = words.slice(third * 2).join(' ');

  return [
    { line1: p1.slice(0, 40), line2: p1.slice(40, 80) },
    { line1: p2.slice(0, 40), line2: p2.slice(40, 80) },
    { line1: p3.slice(0, 40), line2: p3.slice(40, 80) }
  ];
};

/**
 * Generates synthesized copyright-free ambient drone/beat
 */
const generateAmbientSound = async (durationSec, outputPath) => {
  return new Promise((resolve, reject) => {
    // Generates a soft, pleasant chord (F - A - C - E ambient lofi pad) using ffmpeg lavfi aevalsrc
    ffmpeg()
      .input('aevalsrc=0.018*sin(2*PI*174.61*t)+0.014*sin(2*PI*220.00*t)+0.012*sin(2*PI*261.63*t)+0.010*sin(2*PI*329.63*t):s=44100:d=' + durationSec)
      .inputFormat('lavfi')
      .audioCodec('aac')
      .output(outputPath)
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err))
      .run();
  });
};

/**
 * Main Shorts Video Generator
 * Renders 1080x1920 9:16 vertical video of 10 to 15 seconds
 */
const generateShortVideo = async (reportData, voiceoverData, options = {}) => {
  const id = options.id || Date.now();
  const duration = Math.max(10, Math.min(15, Math.ceil(voiceoverData.duration || 12)));
  const outputPath = path.resolve('uploads', `short_${id}.mp4`);

  logger.info('Generating 9:16 Short video (1080x1920), duration %ds: %s', duration, outputPath);

  const captions = splitScriptToCaptions(reportData.script);

  // Generate 3 PNG slide frames with sharp
  const framePaths = [];
  const slideDuration = duration / 3;

  for (let i = 0; i < 3; i++) {
    const frameFile = path.resolve('temp', `frame_${id}_${i}.png`);
    const svgContent = reportData.type === 'weather'
      ? createWeatherFrameSvg(reportData, captions[i], i)
      : createTrendFrameSvg(reportData, captions[i], i);

    await sharp(Buffer.from(svgContent))
      .png({ quality: 95 })
      .toFile(frameFile);

    framePaths.push(frameFile);
  }

  // Generate ambient audio
  const ambientAudioPath = path.resolve('temp', `ambient_${id}.m4a`);
  try {
    await generateAmbientSound(duration, ambientAudioPath);
  } catch (ambErr) {
    logger.warn('Could not generate ambient audio: %s', ambErr.message);
  }

  // Create concat file for slides
  const concatListPath = path.resolve('temp', `concat_${id}.txt`);
  const concatContent = framePaths.map(p => `file '${p}'\nduration ${slideDuration}`).join('\n') + `\nfile '${framePaths[framePaths.length - 1]}'`;
  fs.writeFileSync(concatListPath, concatContent);

  // Mix slides + VoiceOver + Ambient sound using FFmpeg
  return new Promise((resolve, reject) => {
    let command = ffmpeg()
      .input(concatListPath)
      .inputOptions(['-f concat', '-safe 0'])
      .input(voiceoverData.audioPath);

    if (fs.existsSync(ambientAudioPath)) {
      command = command
        .input(ambientAudioPath)
        .complexFilter([
          // Mix voiceover (input 1) with ambient (input 2 at 15% volume)
          '[1:a]volume=1.0[v_voice]',
          '[2:a]volume=0.25[v_amb]',
          '[v_voice][v_amb]amix=inputs=2:duration=first[a_out]'
        ])
        .outputOptions(['-map 0:v', '-map [a_out]']);
    } else {
      command = command.outputOptions(['-map 0:v', '-map 1:a']);
    }

    command
      .videoCodec('libx264')
      .audioCodec('aac')
      .size('1080x1920')
      .fps(30)
      .outputOptions([
        '-pix_fmt yuv420p',
        `-t ${duration}`,
        '-movflags +faststart'
      ])
      .output(outputPath)
      .on('start', (cmdLine) => {
        logger.info('FFmpeg Shorts render command started: %s', cmdLine);
      })
      .on('error', (err) => {
        logger.error('Shorts FFmpeg render failed: %s', err.message);
        reject(err);
      })
      .on('end', () => {
        logger.info('YouTube Short generated successfully at %s', outputPath);

        // Clean up temp files
        try {
          framePaths.forEach(f => { if (fs.existsSync(f)) fs.unlinkSync(f); });
          if (fs.existsSync(concatListPath)) fs.unlinkSync(concatListPath);
          if (fs.existsSync(ambientAudioPath)) fs.unlinkSync(ambientAudioPath);
        } catch (cleanupErr) {
          logger.warn('Temp cleanup notice: %s', cleanupErr.message);
        }

        resolve({
          videoPath: outputPath,
          duration,
          width: 1080,
          height: 1920
        });
      })
      .run();
  });
};

module.exports = {
  generateShortVideo
};
