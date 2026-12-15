const axios = require('axios');
const config = require('../../config');
const logger = require('../../utils/logger');

/**
 * Searches YouTube for a song and returns the first video ID
 * @param {string} query - Search query (e.g., "Song Name Artist")
 * @returns {Promise<string>} YouTube Video ID
 */
const searchYouTube = async (query) => {
  try {
    logger.info('Searching YouTube for: %s', query);
    
    const response = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        part: 'snippet',
        q: query,
        type: 'video',
        maxResults: 1,
        key: config.youtube.apiKey
      }
    });

    if (response.data.items && response.data.items[0]) {
      const videoId = response.data.items[0].id.videoId;
      logger.info('Found YouTube video ID: %s', videoId);
      return videoId;
    }
    
    return null;
  } catch (error) {
    logger.error('Error searching YouTube:', error.message);
    return null;
  }
};

module.exports = {
  searchYouTube
};
