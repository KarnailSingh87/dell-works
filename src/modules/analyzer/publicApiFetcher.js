const axios = require('axios');
const logger = require('../../utils/logger');

/**
 * Public-API-Lists Integration
 * Source: https://github.com/public-api-lists/public-api-lists
 * Live JSON: https://public-api-lists.github.io/public-api-lists/api/all.json
 * 
 * Includes:
 * 1. Full 800+ Free Public API Catalog browser & search
 * 2. Real-time Live Content Feed from curated zero-auth APIs:
 *    - JokeAPI (Humor & Standup)
 *    - SpaceFlight News API (NASA, ISRO, Space Missions)
 *    - Jikan / MyAnimeList (Anime & Manga Highlights)
 *    - Cat & Wildlife Facts API
 */

let cachedApiCatalog = null;
let lastCatalogFetch = 0;
const CATALOG_TTL = 3600000; // 1 Hour cache

// Safe axios client
const client = axios.create({
  timeout: 8000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  }
});

/**
 * Fetches and caches the complete 800+ Public APIs catalog
 */
const fetchPublicApiCatalog = async () => {
  const now = Date.now();
  if (cachedApiCatalog && (now - lastCatalogFetch < CATALOG_TTL)) {
    return cachedApiCatalog;
  }

  try {
    logger.info('[PublicApiFetcher] Fetching latest API catalog from public-api-lists repository...');
    const res = await client.get('https://public-api-lists.github.io/public-api-lists/api/all.json');
    if (res.data && res.data.entries) {
      cachedApiCatalog = res.data;
      lastCatalogFetch = now;
      logger.info(`[PublicApiFetcher] Loaded ${res.data.count} public APIs across 48 categories!`);
      return cachedApiCatalog;
    }
    return { count: 0, entries: [] };
  } catch (err) {
    logger.warn('[PublicApiFetcher] Failed to fetch live catalog (%s), using offline fallback.', err.message);
    return cachedApiCatalog || { count: 0, entries: [] };
  }
};

/**
 * Searches and filters the 800+ Public APIs
 */
const searchPublicApis = async ({ query = '', category = 'all', auth = 'all' } = {}) => {
  const catalog = await fetchPublicApiCatalog();
  let entries = catalog.entries || [];

  if (category && category !== 'all') {
    entries = entries.filter(e => e.category.toLowerCase() === category.toLowerCase());
  }

  if (auth && auth !== 'all') {
    if (auth === 'no') {
      entries = entries.filter(e => e.auth === 'No');
    } else if (auth === 'apiKey') {
      entries = entries.filter(e => e.auth === 'apiKey');
    }
  }

  if (query) {
    const q = query.toLowerCase().trim();
    entries = entries.filter(e =>
      e.name.toLowerCase().includes(q) ||
      e.description.toLowerCase().includes(q) ||
      e.category.toLowerCase().includes(q)
    );
  }

  return {
    totalResults: entries.length,
    totalCatalogSize: catalog.count || 800,
    entries: entries.slice(0, 50)
  };
};

/**
 * 1. Live Humor & Comedy from JokeAPI (from public-api-lists)
 * URL: https://sv443.net/jokeapi/v2/
 */
const fetchJokeApiContent = async () => {
  try {
    const res = await client.get('https://v2.jokeapi.dev/joke/Any?safe-mode&type=twopart,single');
    if (!res.data) return null;

    const jokeText = res.data.type === 'twopart'
      ? `${res.data.setup} ... ${res.data.delivery}`
      : res.data.joke;

    return {
      source: 'JokeAPI (public-api-lists)',
      sourceIcon: '🎭',
      category: 'Comedy & Humor',
      title: res.data.setup || 'Daily Comedy Short',
      metric: '😂 Free JokeAPI',
      summary: jokeText,
      fullText: jokeText,
      timestamp: new Date()
    };
  } catch (e) {
    return null;
  }
};

/**
 * 2. Live Space News from SpaceFlight News API (from public-api-lists)
 * URL: https://api.spaceflightnewsapi.net/v4/
 */
const fetchSpaceNewsContent = async () => {
  try {
    const res = await client.get('https://api.spaceflightnewsapi.net/v4/articles/?limit=3');
    if (!res.data || !res.data.results) return [];

    return res.data.results.map(article => ({
      source: 'SpaceFlight News (public-api-lists)',
      sourceIcon: '🚀',
      category: 'Space & Science',
      title: article.title,
      metric: `🔭 ${article.news_site || 'Space Alert'}`,
      summary: article.summary || article.title,
      imageUrl: article.image_url,
      timestamp: new Date(article.published_at)
    }));
  } catch (e) {
    return [];
  }
};

/**
 * 3. Live Anime Highlights from Jikan / MyAnimeList (from public-api-lists)
 * URL: https://jikan.moe
 */
const fetchAnimeContent = async () => {
  try {
    const res = await client.get('https://api.jikan.moe/v4/top/anime?limit=3');
    if (!res.data || !res.data.data) return [];

    return res.data.data.map(anime => ({
      source: 'Jikan Anime API (public-api-lists)',
      sourceIcon: '⛩',
      category: 'Anime & Manga',
      title: `${anime.title} (Score: ${anime.score}/10)`,
      metric: `⭐ Rank #${anime.rank} • ${anime.episodes || '?'} eps`,
      summary: anime.synopsis ? anime.synopsis.substring(0, 180) + '...' : `Top rated anime trending worldwide!`,
      imageUrl: anime.images && anime.images.jpg ? anime.images.jpg.large_image_url : null,
      timestamp: new Date()
    }));
  } catch (e) {
    return [];
  }
};

/**
 * 4. Live Animal & Wildlife Facts from CatFact Ninja (from public-api-lists)
 */
const fetchAnimalFactContent = async () => {
  try {
    const res = await client.get('https://catfact.ninja/fact');
    if (!res.data || !res.data.fact) return null;

    return {
      source: 'Cat Fact Ninja (public-api-lists)',
      sourceIcon: '🐾',
      category: 'Animal Trivia',
      title: 'Mind-Blowing Wildlife Fact',
      metric: '🧠 Did You Know?',
      summary: res.data.fact,
      fullText: res.data.fact,
      timestamp: new Date()
    };
  } catch (e) {
    return null;
  }
};

/**
 * Unified Live Feed from public-api-lists zero-key endpoints
 */
const getPublicApiLiveFeed = async () => {
  logger.info('[PublicApiFetcher] Pulling real-time content from public-api-lists endpoints...');

  const [jokeRes, spaceRes, animeRes, animalRes] = await Promise.allSettled([
    fetchJokeApiContent(),
    fetchSpaceNewsContent(),
    fetchAnimeContent(),
    fetchAnimalFactContent()
  ]);

  const items = [];
  if (jokeRes.status === 'fulfilled' && jokeRes.value) items.push(jokeRes.value);
  if (spaceRes.status === 'fulfilled' && Array.isArray(spaceRes.value)) items.push(...spaceRes.value);
  if (animeRes.status === 'fulfilled' && Array.isArray(animeRes.value)) items.push(...animeRes.value);
  if (animalRes.status === 'fulfilled' && animalRes.value) items.push(animalRes.value);

  return {
    success: true,
    count: items.length,
    repository: 'https://github.com/public-api-lists/public-api-lists',
    items
  };
};

module.exports = {
  fetchPublicApiCatalog,
  searchPublicApis,
  getPublicApiLiveFeed
};
