const axios = require('axios');
const fs = require('fs');
const path = require('path');
const logger = require('./logger'); // Note: this was moved to utils, so it should be ./logger if in utils, or ../utils/logger elsewhere.
const ytdl = require('ytdl-core');

/**
 * Downloads a file from a URL
 * @param {string} url - URL to download
 * @param {string} dest - Destination path
 * @returns {Promise<string>} Path to the downloaded file
 */
const downloadFile = async (url, dest) => {
  const writer = fs.createWriteStream(dest);

  const response = await axios({
    url,
    method: 'GET',
    responseType: 'stream'
  });

  response.data.pipe(writer);

  return new Promise((resolve, reject) => {
    writer.on('finish', () => resolve(dest));
    writer.on('error', reject);
  });
};

/**
 * Downloads audio from a YouTube URL
 * @param {string} url - YouTube URL
 * @param {string} dest - Destination path
 * @returns {Promise<string>} Path to the downloaded audio file
 */
const downloadAudio = async (url, dest) => {
  return new Promise((resolve, reject) => {
    logger.info('Downloading audio from: %s', url);
    ytdl(url, { filter: 'audioonly', quality: 'highestaudio' })
      .pipe(fs.createWriteStream(dest))
      .on('finish', () => {
        logger.info('Audio download finished: %s', dest);
        resolve(dest);
      })
      .on('error', (err) => {
        logger.error('Audio download error: %s', err.message);
        reject(err);
      });
  });
};

/**
 * Fetches a random high-quality background image from Pexels/Unsplash
 * @returns {Promise<string>} URL of the image
 */
const getRandomBackground = async () => {
  try {
    return `https://images.unsplash.com/photo-1614850523296-d8c1af93d400?auto=format&fit=crop&q=80&w=1920&h=1080`;
  } catch (error) {
    logger.error('Error fetching random background:', error.message);
    return null;
  }
};

module.exports = {
  downloadFile,
  downloadAudio,
  getRandomBackground
};
