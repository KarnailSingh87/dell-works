const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const logger = require('../../utils/logger');
const config = require('../../config');

/**
 * Gets exact duration of an audio file using ffprobe
 */
const getAudioDuration = (filePath) => {
  try {
    const output = execSync(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`,
      { encoding: 'utf-8' }
    );
    const duration = parseFloat(output.trim());
    return isNaN(duration) ? 12 : duration;
  } catch (err) {
    logger.warn('Failed to probe audio duration, assuming 12s: %s', err.message);
    return 12;
  }
};

/**
 * Generates VoiceOver using Microsoft Edge Neural TTS
 */
const generateEdgeTTS = async (text, outputPath, voice = 'en-US-ChristopherNeural', rate = '+14%') => {
  return new Promise(async (resolve, reject) => {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate });
      const fileStream = fs.createWriteStream(outputPath);

      audioStream.pipe(fileStream);

      fileStream.on('finish', () => {
        resolve(outputPath);
      });

      fileStream.on('error', (err) => {
        reject(err);
      });

      audioStream.on('error', (err) => {
        reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
};

/**
 * Fallback to OpenAI TTS if API key configured
 */
const generateOpenAITTS = async (text, outputPath, voice = 'alloy') => {
  if (!config.openai || !config.openai.apiKey) {
    throw new Error('OpenAI API key not configured');
  }

  const OpenAI = require('openai');
  const openai = new OpenAI({ apiKey: config.openai.apiKey });

  const mp3Response = await openai.audio.speech.create({
    model: 'tts-1',
    voice: voice,
    input: text,
    speed: 1.05
  });

  const buffer = Buffer.from(await mp3Response.arrayBuffer());
  await fs.promises.writeFile(outputPath, buffer);
  return outputPath;
};

/**
 * macOS native `say` fallback
 */
const generateSystemSayTTS = async (text, outputPath) => {
  const tempAiff = outputPath.replace(/\.mp3$/, '.aiff');
  // Sanitize text
  const clean = text.replace(/["']/g, '');
  execSync(`say -v Samantha -o "${tempAiff}" "${clean}"`);
  execSync(`ffmpeg -y -i "${tempAiff}" -acodec libmp3lame -ab 128k "${outputPath}"`);
  if (fs.existsSync(tempAiff)) fs.unlinkSync(tempAiff);
  return outputPath;
};

/**
 * Master VoiceOver function
 * Generates natural spoken audio and returns path and duration in seconds
 */
const generateVoiceOver = async (text, options = {}) => {
  const id = options.id || Date.now();
  const voice = options.voice || 'en-US-ChristopherNeural';
  const outputPath = path.resolve('temp', `vo_${id}.mp3`);

  logger.info('Synthesizing VoiceOver for: "%s..." using voice %s', text.slice(0, 30), voice);

  let success = false;

  // 1. Try Microsoft Edge Neural TTS
  try {
    const rate = options.rate || '+14%';
    await generateEdgeTTS(text, outputPath, voice, rate);
    success = true;
    logger.info('Generated speech via Edge Neural TTS');
  } catch (edgeErr) {
    logger.warn('Edge TTS failed: %s, attempting fallback', edgeErr.message);
  }

  // 2. Try OpenAI TTS if configured
  if (!success && config.openai && config.openai.apiKey) {
    try {
      await generateOpenAITTS(text, outputPath);
      success = true;
      logger.info('Generated speech via OpenAI TTS');
    } catch (openAiErr) {
      logger.warn('OpenAI TTS failed: %s', openAiErr.message);
    }
  }

  // 3. Fallback to Mac system TTS
  if (!success) {
    try {
      await generateSystemSayTTS(text, outputPath);
      success = true;
      logger.info('Generated speech via System TTS');
    } catch (sysErr) {
      logger.error('System TTS failed: %s', sysErr.message);
      throw new Error('All TTS engines failed to synthesize voiceover');
    }
  }

  const exactDuration = getAudioDuration(outputPath);
  logger.info('VoiceOver complete. File: %s, Duration: %ss', outputPath, exactDuration.toFixed(2));

  const minDur = options.minDuration !== undefined ? options.minDuration : 10;
  const maxDur = options.maxDuration !== undefined ? options.maxDuration : 180;
  const clampedDuration = Math.max(minDur, Math.min(maxDur, Math.ceil(exactDuration)));

  return {
    audioPath: outputPath,
    duration: clampedDuration,
    exactDuration
  };
};

module.exports = {
  generateVoiceOver,
  getAudioDuration
};
