const mongoose = require('mongoose');

const authSchema = new mongoose.Schema({
  service: { type: String, unique: true, default: 'youtube' },
  access_token: String,
  refresh_token: String,
  expiry_date: Number,
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Auth', authSchema);
