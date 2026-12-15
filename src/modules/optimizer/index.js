const OpenAI = require('openai');
const config = require('../../config');
const logger = require('../../utils/logger');
const withRetry = require('../../utils/retry');

let openai = null;
if (config.openai && config.openai.apiKey) {
  openai = new OpenAI({ apiKey: config.openai.apiKey });
}

/**
 * Generates SEO optimized metadata for a 10-15s YouTube Short
 * @param {Object} itemData - Weather or Trending data
 * @returns {Promise<Object>} Title, description, and tags
 */
const generateShortMetadata = async (itemData) => {
  const isWeather = itemData.type === 'weather' || !!itemData.city;
  const topic = isWeather ? `${itemData.city} Weather (${itemData.tempC}°C)` : itemData.title;

  if (openai) {
    try {
      const prompt = `
      You are a viral YouTube Shorts SEO specialist. Generate high-CTR title, description, and tags for a 10-15 second vertical video.
      Topic: ${topic}
      Details: ${isWeather ? `Temp: ${itemData.tempC}°C / ${itemData.tempF}°F, Condition: ${itemData.conditionName}, High: ${itemData.maxTempC}°C, Low: ${itemData.minTempC}°C` : itemData.description}
      
      Rules:
      1. Title must include #Shorts, be click-worthy, urgent, and max 80 characters.
      2. Description should be 2-3 sentences with hashtags #Shorts #viral #trending.
      3. Provide 15 high-ranking tags as an array of strings.
      
      Respond ONLY in valid JSON format:
      {
        "title": "...",
        "description": "...",
        "tags": ["tag1", "tag2"]
      }
      `;

      const response = await withRetry(async () => {
        return await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          response_format: { type: 'json_object' }
        });
      }, { taskName: 'Shorts Metadata Generation' });

      const parsed = JSON.parse(response.choices[0].message.content);
      return {
        title: parsed.title.includes('#Shorts') ? parsed.title : `${parsed.title} #Shorts`,
        description: parsed.description,
        tags: parsed.tags
      };
    } catch (err) {
      logger.warn('OpenAI metadata generation failed: %s, using smart fallback', err.message);
    }
  }

  // Smart algorithmic template fallback (100% reliable, zero API cost)
  if (isWeather) {
    const isIndia = itemData.country === 'India' || itemData.region === 'india';
    const citySlug = itemData.city.toLowerCase().replace(/\s+/g, '');
    
    const tags = isIndia ? [
      'shorts', 'weather', citySlug, `${citySlug}weather`, 'india', 'weatherupdate', 
      'indianweather', 'forecast', 'dailyforecast', 'monsoon', 'viralshorts', 'trending'
    ] : [
      'shorts', 'weather', citySlug, 'forecast', 'daily forecast', 'live weather', 'travel', 'today', 'viral'
    ];

    const hashtags = isIndia 
      ? `#Shorts #weather #${citySlug} #India #weatherupdate #viral #today #dailyforecast`
      : `#Shorts #weather #${citySlug} #forecast #today #travel #viral`;

    return {
      title: `${itemData.city} Today: ${itemData.tempC}°C ${itemData.conditionName}! ⚡️ #Shorts`,
      description: `Live daily weather check for ${itemData.city}, ${itemData.country}! Current condition: ${itemData.conditionName}, temperature ${itemData.tempC}°C (${itemData.tempF}°F). Highs hitting ${itemData.maxTempC}°C.\n\nWhich city should we cover next? Comment below!\n\n${hashtags}`,
      tags
    };
  }

  return {
    title: `Trending Now: ${itemData.title.slice(0, 50)}! 🔥 #Shorts`,
    description: `Breaking trend: ${itemData.title}. ${itemData.description || 'Exploding across search engines today!'}\n\nWhat do you think? Leave a comment below and subscribe!\n\n#Shorts #trending #viral #news`,
    tags: ['shorts', 'trending', 'viral', 'news', 'breaking news', 'today']
  };
};

module.exports = {
  generateShortMetadata,
  generateMetadata: generateShortMetadata
};
