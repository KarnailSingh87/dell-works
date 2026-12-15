const fs = require('fs');
const { google } = require('googleapis');
const logger = require('../../utils/logger');
const config = require('../../config');
const Auth = require('../../models/Auth');

/**
 * Creates authenticated OAuth2 client from database tokens
 */
const getAuthenticatedOAuth2Client = async () => {
  if (!config.youtube.clientId || !config.youtube.clientSecret) {
    logger.warn('YouTube Client ID or Client Secret missing in environment variables.');
    return null;
  }

  const oauth2Client = new google.auth.OAuth2(
    config.youtube.clientId,
    config.youtube.clientSecret,
    config.youtube.redirectUri
  );

  let authDoc = null;
  try {
    authDoc = await Auth.findOne({ service: 'youtube' });
  } catch (dbErr) {
    logger.warn('MongoDB error fetching auth: %s', dbErr.message);
  }

  // Also check local fallback file in case Mongo wasn't populated
  if (!authDoc && fs.existsSync('.youtube_token.json')) {
    try {
      authDoc = JSON.parse(fs.readFileSync('.youtube_token.json', 'utf8'));
    } catch (e) {}
  }

  if (!authDoc || !authDoc.refresh_token) {
    logger.warn('No active YouTube refresh token found. User needs to visit /auth/youtube once.');
    return null;
  }

  oauth2Client.setCredentials({
    access_token: authDoc.access_token,
    refresh_token: authDoc.refresh_token,
    expiry_date: authDoc.expiry_date
  });

  // Listen for auto-refreshed tokens and persist them
  oauth2Client.on('tokens', async (newTokens) => {
    logger.info('Received refreshed YouTube tokens from Google');
    try {
      const updateData = {
        access_token: newTokens.access_token,
        expiry_date: newTokens.expiry_date,
        updatedAt: new Date()
      };
      if (newTokens.refresh_token) {
        updateData.refresh_token = newTokens.refresh_token;
      }

      await Auth.findOneAndUpdate({ service: 'youtube' }, updateData, { upsert: true });
      fs.writeFileSync('.youtube_token.json', JSON.stringify({ ...authDoc, ...updateData }, null, 2));
    } catch (saveErr) {
      logger.error('Failed to save refreshed tokens: %s', saveErr.message);
    }
  });

  return oauth2Client;
};

/**
 * Checks YouTube channel status
 */
const checkYouTubeConnection = async () => {
  try {
    const authClient = await getAuthenticatedOAuth2Client();
    if (!authClient) {
      return { connected: false, message: 'Not connected. Visit /auth/youtube to link channel.' };
    }

    const youtube = google.youtube({ version: 'v3', auth: authClient });
    const res = await youtube.channels.list({
      part: ['snippet', 'statistics'],
      mine: true
    });

    if (res.data.items && res.data.items.length > 0) {
      const channel = res.data.items[0];
      return {
        connected: true,
        channelId: channel.id,
        title: channel.snippet.title,
        customUrl: channel.snippet.customUrl || '',
        subscribers: channel.statistics.subscriberCount,
        videoCount: channel.statistics.videoCount
      };
    }

    return { connected: true, message: 'Authenticated, but no channel found for this Google account.' };
  } catch (err) {
    logger.error('YouTube connection check failed: %s', err.message);
    return { connected: false, error: err.message };
  }
};

/**
 * Uploads a 10-15s vertical video as YouTube Short
 * @param {string} videoPath - Absolute or relative path to video file
 * @param {Object} metadata - Title, description, tags, privacyStatus
 */
const uploadVideo = async (videoPath, metadata = {}) => {
  const authClient = await getAuthenticatedOAuth2Client();
  if (!authClient) {
    throw new Error('YouTube account is not authorized. Please authenticate at /auth/youtube first.');
  }

  const youtube = google.youtube({ version: 'v3', auth: authClient });

  // Ensure #Shorts tag is in title and description so YouTube identifies it as a Short
  let title = metadata.title || 'Live Weather Flash #Shorts';
  if (!title.includes('#Shorts') && !title.includes('#shorts')) {
    title = `${title} #Shorts`;
  }

  let description = metadata.description || 'Automated 100% original daily weather short. Subscribe for updates!';
  if (!description.includes('#Shorts')) {
    description = `${description}\n\n#Shorts #weather #forecast #today #viral`;
  }

  const tags = metadata.tags || ['shorts', 'weather', 'forecast', 'daily', 'today'];
  const privacyStatus = metadata.privacyStatus || process.env.YOUTUBE_PRIVACY_STATUS || 'public';

  logger.info('Initiating YouTube upload for "%s" with privacy: %s', title, privacyStatus);

  const fileSize = fs.statSync(videoPath).size;
  logger.info('Video file size: %d bytes (%s MB)', fileSize, (fileSize / (1024 * 1024)).toFixed(2));

  const res = await youtube.videos.insert({
    part: ['snippet', 'status'],
    notifySubscribers: true,
    requestBody: {
      snippet: {
        title: title.slice(0, 100),
        description: description,
        tags: tags,
        categoryId: '27', // Education
        defaultLanguage: 'en'
      },
      status: {
        privacyStatus: privacyStatus,
        selfDeclaredMadeForKids: false
      }
    },
    media: {
      body: fs.createReadStream(videoPath)
    }
  });

  const videoId = res.data.id;
  const shortsUrl = `https://www.youtube.com/shorts/${videoId}`;
  logger.info('YouTube Short uploaded successfully! Video ID: %s, URL: %s', videoId, shortsUrl);

  return {
    id: videoId,
    url: shortsUrl,
    title: res.data.snippet.title,
    privacyStatus: res.data.status.privacyStatus,
    uploadedAt: new Date()
  };
};

module.exports = {
  getAuthenticatedOAuth2Client,
  checkYouTubeConnection,
  uploadVideo
};
