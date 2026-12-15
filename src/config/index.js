require('dotenv').config();

module.exports = {
  youtube: {
    apiKey: process.env.YOUTUBE_API_KEY,
    clientId: process.env.YOUTUBE_CLIENT_ID,
    clientSecret: process.env.YOUTUBE_CLIENT_SECRET,
    redirectUri: process.env.YOUTUBE_REDIRECT_URI || 'http://localhost:3000/oauth2callback',
    channelId: process.env.YOUTUBE_CHANNEL_ID,
    userId: process.env.YOUTUBE_USER_ID
  },

  spotify: {
    clientId: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY
  },
  media: {
    pexelsApiKey: process.env.PEXELS_API_KEY,
    pixabayApiKey: process.env.PIXABAY_API_KEY,
    huggingFaceApiKey: process.env.HUGGINGFACE_API_KEY
  },
  news: {
    newsdataApiKey: process.env.NEWSDATA_API_KEY
  },
  database: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/yt-automation'
  },
  port: process.env.PORT || 3000,
  env: process.env.NODE_ENV || 'development'
};
