const axios = require('axios');
const config = require('../../config');
const logger = require('../../utils/logger');

/**
 * Fetches trending music videos from YouTube
 * @returns {Promise<Array>} Array of trending video objects
 */
const fetchYouTubeTrending = async () => {
  try {
    logger.info('Fetching YouTube trending music videos...');
    
    // categoryId 10 is Music
    const withRetry = require('../../utils/retry');

    const videos = await withRetry(async () => {
      const response = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
        params: {
          part: 'snippet,contentDetails,statistics',
          chart: 'mostPopular',
          regionCode: 'US',
          videoCategoryId: '10',
          maxResults: 10,
          key: config.youtube.apiKey
        }
      });

      return response.data.items.map(item => ({
        id: item.id,
        title: item.snippet.title,
        description: item.snippet.description,
        thumbnail: item.snippet.thumbnails.high.url,
        channelTitle: item.snippet.channelTitle,
        viewCount: item.statistics.viewCount,
        likeCount: item.statistics.likeCount,
        duration: item.contentDetails.duration,
        publishedAt: item.snippet.publishedAt,
        source: 'youtube'
      }));
    }, { taskName: 'YouTube Trend Fetch' });

    logger.info(`Successfully fetched ${videos.length} trending videos from YouTube.`);
    return videos;

  } catch (error) {
    logger.error('Error fetching YouTube trending:', error.message);
    return [];
  }
};

module.exports = {
  fetchYouTubeTrending
};
