const mongoose = require('mongoose');

const trendingDataSchema = new mongoose.Schema({
  trendId: { type: String, unique: true },
  source: { type: String, enum: ['spotify', 'youtube', 'tiktok'] },
  title: String,
  artist: String,
  audioUrl: String,
  trendScore: { type: Number, default: 0 },
  category: String,
  detectedAt: { type: Date, default: Date.now },
  videoCount: { type: Number, default: 0 },
  recommendedUploadTime: Date,
  estimatedReach: Number
});

module.exports = mongoose.model('TrendingData', trendingDataSchema);
