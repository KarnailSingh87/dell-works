const axios = require('axios');
const logger = require('../../utils/logger');

/**
 * Fetches real-time trending topics from Google Trends RSS
 */
const fetchTrendingTopics = async (geo = 'US') => {
  try {
    const res = await axios.get(`https://trends.google.com/trending/rss?geo=${geo}`, {
      timeout: 8000,
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });

    const xml = res.data;
    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;

    while ((match = itemRegex.exec(xml)) !== null && items.length < 10) {
      const itemXml = match[1];
      const titleMatch = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) || itemXml.match(/<title>(.*?)<\/title>/);
      const approxTrafficMatch = itemXml.match(/<ht:approx_traffic>(.*?)<\/ht:approx_traffic>/);
      const descMatch = itemXml.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/) || itemXml.match(/<description>(.*?)<\/description>/);

      const title = titleMatch ? titleMatch[1].replace(/&amp;/g, '&') : '';
      const traffic = approxTrafficMatch ? approxTrafficMatch[1] : '100K+ searches';
      const desc = descMatch ? descMatch[1].replace(/<[^>]+>/g, '').trim() : '';

      if (title) {
        items.push({
          title,
          traffic,
          description: desc
        });
      }
    }

    return items;
  } catch (err) {
    logger.error('Error fetching Google Trends:', err.message);
    return [
      {
        title: 'Artificial Intelligence Breakthroughs',
        traffic: '500K+ searches',
        description: 'New AI models are breaking benchmarks across coding and robotics.'
      },
      {
        title: 'Space Exploration Discovery',
        traffic: '200K+ searches',
        description: 'Astronomers discover potentially habitable atmospheric markers in deep space.'
      }
    ];
  }
};

/**
 * Creates a 10-15s script for a trending topic
 */
const createTrendingReport = async (geo = 'US') => {
  const trends = await fetchTrendingTopics(geo);
  const trend = trends[Math.floor(Math.random() * trends.length)];

  const script = `Breaking trend alert! ${trend.title} is exploding online right now with over ${trend.traffic} searches! Everyone is talking about it. Drop your thoughts in the comments and subscribe for instant updates!`;

  return {
    type: 'trend',
    title: trend.title,
    traffic: trend.traffic,
    description: trend.description,
    script,
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    bgGradient: ['#0f172a', '#311042', '#701a75'],
    conditionColor: '#f43f5e'
  };
};

module.exports = {
  fetchTrendingTopics,
  createTrendingReport
};
