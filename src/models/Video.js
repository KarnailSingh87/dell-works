const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema({
  videoId: { type: String, unique: true },
  youtubeId: String,
  title: String,
  description: String,
  tags: [String],
  trendingSource: String,
  audioUrl: String,
  audioArtist: String,
  audioTitle: String,
  videoPath: String,
  thumbnailPath: String,
  uploadedAt: Date,
  scheduledFor: Date,
  status: { 
    type: String, 
    enum: ['generated', 'scheduled', 'uploaded', 'published', 'failed'],
    default: 'generated'
  },
  shortsUrl: String,
  duration: Number,
  category: { type: String, default: 'weather' },
  views: { type: Number, default: 0 },
  likes: { type: Number, default: 0 },
  comments: { type: Number, default: 0 },
  shares: { type: Number, default: 0 },
  revenue: { type: Number, default: 0 },
  retentionRate: { type: Number, default: 0 },
  ctr: { type: Number, default: 0 },
  algorithm: String,
  performance: Object,
  lastUpdated: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Video', videoSchema);
