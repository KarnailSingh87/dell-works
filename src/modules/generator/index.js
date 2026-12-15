const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const logger = require('../../utils/logger');
const fs = require('fs');

/**
 * Generates a simple video with audio and a background image
 * @param {Object} options - Video generation options
 * @param {string} options.audioPath - Path to the audio file
 * @param {string} options.imagePath - Path to the background image
 * @param {string} options.outputPath - Path to save the final video
 * @param {string} options.text - Text overlay (optional)
 * @returns {Promise<string>} Path to the generated video
 */
const generateVideo = (options) => {
  return new Promise((resolve, reject) => {
    const { audioPath, imagePath, outputPath, text } = options;

    logger.info('Starting video generation for: %s', outputPath);

    let command = ffmpeg()
      .input(imagePath)
      .loop(1)
      .input(audioPath)
      .videoCodec('libx264')
      .audioCodec('aac')
      .audioBitrate('192k')
      .size('1920x1080')
      .format('mp4')
      .options('-shortest');

    // Add a subtle zoom-in effect (Ken Burns)
    command = command.videoFilters([
      {
        filter: 'zoompan',
        options: {
          z: 'zoom+0.001',
          d: 25*60, // 60 seconds at 25fps
          s: '1920x1080',
          x: 'iw/2-(iw/zoom/2)',
          y: 'ih/2-(ih/zoom/2)'
        }
      }
    ]);

    if (text) {

      // Basic text overlay using drawtext filter
      // Note: This requires ffmpeg to be compiled with libfreetype
      command = command.videoFilters({
        filter: 'drawtext',
        options: {
          text: text,
          fontcolor: 'white',
          fontsize: 60,
          x: '(w-text_w)/2',
          y: '(h-text_h)/2',
          box: 1,
          boxcolor: 'black@0.5',
          boxborderw: 5
        }
      });
    }

    command
      .on('start', (commandLine) => {
        logger.info('FFmpeg started with command: %s', commandLine);
      })
      .on('progress', (progress) => {
        logger.info('Processing: %d% done', progress.percent);
      })
      .on('error', (err) => {
        logger.error('FFmpeg error: %s', err.message);
        reject(err);
      })
      .on('end', () => {
        logger.info('Video generation finished: %s', outputPath);
        resolve(outputPath);
      })
      .save(outputPath);
  });
};

module.exports = {
  generateVideo
};
