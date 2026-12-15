const axios = require('axios');
const config = require('../../config');
const logger = require('../../utils/logger');

let accessToken = null;

/**
 * Gets Spotify Access Token using Client Credentials flow
 */
const getAccessToken = async () => {
  try {
    const auth = Buffer.from(`${config.spotify.clientId}:${config.spotify.clientSecret}`).toString('base64');
    const response = await axios.post('https://accounts.spotify.com/api/token', 'grant_type=client_credentials', {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    accessToken = response.data.access_token;
    return accessToken;
  } catch (error) {
    logger.error('Error getting Spotify access token:', error.message);
    return null;
  }
};

/**
 * Fetches trending tracks from Spotify (Global Top 50)
 * @returns {Promise<Array>} Array of trending track objects
 */
const fetchSpotifyTrending = async () => {
  try {
    logger.info('Fetching Spotify trending tracks...');
    
    if (!accessToken) await getAccessToken();

    const withRetry = require('../../utils/retry');

    const tracks = await withRetry(async () => {
      // Playlist ID for Global Top 50: 37i9dQZEVXbMDoHDwVN2tF
      const response = await axios.get('https://api.spotify.com/v1/playlists/37i9dQZEVXbMDoHDwVN2tF/tracks', {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      });

      return response.data.items.map(item => ({
        id: item.track.id,
        title: item.track.name,
        artist: item.track.artists.map(a => a.name).join(', '),
        thumbnail: item.track.album.images[0].url,
        previewUrl: item.track.preview_url,
        popularity: item.track.popularity,
        source: 'spotify'
      }));
    }, { taskName: 'Spotify Trend Fetch' });

    logger.info(`Successfully fetched ${tracks.length} trending tracks from Spotify.`);
    return tracks;

  } catch (error) {
    logger.error('Error fetching Spotify trending:', error.message);
    return [];
  }
};

module.exports = {
  fetchSpotifyTrending
};
