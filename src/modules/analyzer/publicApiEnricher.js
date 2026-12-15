const axios = require('axios');
const { execFile } = require('child_process');
const logger = require('../../utils/logger');

const WIKI_URL = process.env.PUBLIC_API_WIKIPEDIA_URL || 'https://en.wikipedia.org/api/rest_v1/page/summary';
const REDDIT_URL = process.env.PUBLIC_API_REDDIT_URL || 'https://www.reddit.com/search.json';
const HN_URL = process.env.PUBLIC_API_HN_URL || 'https://hn.algolia.com/api/v1/search';
const SPACEFLIGHT_URL = process.env.PUBLIC_API_SPACEFLIGHT_URL || 'https://api.spaceflightnewsapi.net/v4/articles';

/**
 * Extracts a YouTube video ID from a URL or raw ID string.
 */
function extractYouTubeId(input) {
  const match = String(input || '').match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

/**
 * Fetches transcript text from a YouTube video using jdepoix/youtube-transcript-api.
 * @param {string} videoId
 * @returns {Promise<string>}
 */
function fetchYouTubeTranscript(videoId) {
  return new Promise((resolve) => {
    const pyCode = [
      'import sys',
      'from youtube_transcript_api import YouTubeTranscriptApi',
      'ytt = YouTubeTranscriptApi()',
      't = ytt.fetch(sys.argv[1])',
      'print(" ".join(s.text for s in t)[:1500])'
    ].join('; ');

    execFile('python3', ['-c', pyCode, videoId], { timeout: 10000 }, (err, stdout) => {
      if (err || !stdout) return resolve('');
      resolve(stdout.trim());
    });
  });
}

/**
 * Fetches live facts and trending angles for a topic from keyless public-apis.
 * @param {string} topic
 * @returns {Promise<{summary: string, trendingAngles: string[]}>}
 */
async function enrichTopicWithPublicApis(topic) {
  const cleanTopic = String(topic || '').trim();
  if (!cleanTopic) return { summary: '', trendingAngles: [] };

  const trendingAngles = [];
  let summary = '';

  const ytId = extractYouTubeId(cleanTopic);
  if (ytId) {
    const transcript = await fetchYouTubeTranscript(ytId);
    if (transcript) {
      summary = transcript.slice(0, 500);
      trendingAngles.push(`YouTube transcript (${ytId}): ${transcript.slice(0, 200)}`);
    }
  }

  const requests = [
    // Wikipedia summary
    axios.get(`${WIKI_URL}/${encodeURIComponent(cleanTopic.replace(/\s+/g, '_'))}`, {
      timeout: 4000,
      headers: { 'User-Agent': 'yt-automation/1.0' }
    }).then(res => {
      if (res.data?.extract) summary = res.data.extract.slice(0, 300);
    }).catch(() => {}),

    // Reddit hot/top discussions
    axios.get(REDDIT_URL, {
      params: { q: cleanTopic, sort: 'top', t: 'week', limit: 3 },
      timeout: 4000,
      headers: { 'User-Agent': 'yt-automation/1.0' }
    }).then(res => {
      const posts = res.data?.data?.children || [];
      posts.forEach(p => {
        if (p.data?.title) trendingAngles.push(p.data.title);
      });
    }).catch(() => {}),

    // Hacker News discussions
    axios.get(HN_URL, {
      params: { query: cleanTopic, tags: 'story', hitsPerPage: 2 },
      timeout: 4000
    }).then(res => {
      const hits = res.data?.hits || [];
      hits.forEach(h => {
        if (h.title) trendingAngles.push(h.title);
      });
    }).catch(() => {})
  ];

  // Spaceflight news if topic is space/rocket/nasa/ai related
  if (/space|nasa|rocket|mars|moon|galaxy|planet|orbit/i.test(cleanTopic)) {
    requests.push(
      axios.get(SPACEFLIGHT_URL, {
        params: { search: cleanTopic, limit: 2 },
        timeout: 4000
      }).then(res => {
        const articles = res.data?.results || [];
        articles.forEach(a => {
          if (a.title) trendingAngles.push(a.title);
        });
      }).catch(() => {})
    );
  }

  await Promise.allSettled(requests);
  logger.info('Enriched topic "%s" with %d public-api angles', cleanTopic, trendingAngles.length);

  return {
    summary,
    trendingAngles: [...new Set(trendingAngles)].slice(0, 5)
  };
}

module.exports = { enrichTopicWithPublicApis, fetchYouTubeTranscript };
