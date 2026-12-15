const Video = require('../../models/Video');
const logger = require('../../utils/logger');
const axios = require('axios');
const config = require('../../config');

/**
 * Updates metrics for all uploaded videos
 */
const updateAllMetrics = async () => {
  try {
    logger.info('Updating performance metrics for uploaded videos...');
    
    const videos = await Video.find({ status: { $in: ['uploaded', 'published'] } });
    
    for (const video of videos) {
      if (!video.youtubeId) continue;

      // Fetch latest stats from YouTube
      const response = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
        params: {
          part: 'statistics',
          id: video.youtubeId,
          key: config.youtube.apiKey
        }
      });

      if (response.data.items && response.data.items[0]) {
        const stats = response.data.items[0].statistics;
        video.views = parseInt(stats.viewCount || 0);
        video.likes = parseInt(stats.likeCount || 0);
        video.comments = parseInt(stats.commentCount || 0);
        video.lastUpdated = new Date();
        await video.save();
        logger.info(`Updated metrics for video: ${video.youtubeId}`);
      }
    }
  } catch (error) {
    logger.error('Error updating metrics:', error.message);
  }
};

module.exports = {
  updateAllMetrics
};
