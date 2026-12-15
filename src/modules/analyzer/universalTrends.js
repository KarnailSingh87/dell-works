const axios = require('axios');
const logger = require('../../utils/logger');

// Multi-niche categories with signature colors and icons
const CATEGORIES = {
  gaming: {
    name: 'GAMING FLASH',
    icon: '🎮',
    color: '#a855f7',
    bgGradient: ['#0f0728', '#240b4f', '#6b21a8'],
    hashtags: '#Gaming #Gamer #Shorts #ViralGaming #Esports #GameOn',
    templates: [
      {
        title: 'GTA 6 Gameplay & Graphics Milestone',
        name: 'Grand Theft Auto VI',
        script: 'Gaming history is in the making! Developers just teased massive realism upgrades for GTA Six that will blow your mind. Which game has the best graphics in history? Comment your favorite game below, because...',
        stats: 'Millions of players waiting worldwide!'
      },
      {
        title: 'Unbelievable Minecraft World Record',
        name: 'Minecraft Record',
        script: 'A gamer just achieved the impossible in Minecraft by beating the game in record-shattering time! His insane speedrun strategy took years to master. What is your all-time favorite game? Drop it in the comments, because...',
        stats: 'Watched by over 5 million fans!'
      },
      {
        title: 'PlayStation vs PC Gaming Revolution',
        name: 'Next-Gen Gaming',
        script: 'Next-gen gaming tech is evolving faster than ever with hyper-realistic physics and ultra high frame rates! Are you playing on PC, PlayStation, or Mobile? Vote in the comments below, because...',
        stats: 'The ultimate gaming showdown!'
      }
    ]
  },
  tech: {
    name: 'TECH & AI BREAKTHROUGH',
    icon: '🚀',
    color: '#06b6d4',
    bgGradient: ['#031726', '#083344', '#0e7490'],
    hashtags: '#Tech #AI #Technology #Innovation #FutureTech #Shorts #Viral',
    templates: [
      {
        title: 'Incredible Space Discovery by Astronomers',
        name: 'Space Mission Alert',
        script: 'Scientists and astronomers have just made a mind-blowing discovery in deep space that changes our understanding of the universe! Space exploration is reaching new heights. Would you ever travel to space? Let us know below, because...',
        stats: 'A historic scientific leap forward!'
      },
      {
        title: 'New AI Breakthrough Shocks the World',
        name: 'Artificial Intelligence',
        script: 'Artificial intelligence has just achieved another positive milestone, helping doctors detect illnesses years ahead of time with insane accuracy! Technology saving lives is truly amazing. What do you think of AI? Tell us in the comments, because...',
        stats: 'Saving millions of lives in the future!'
      },
      {
        title: 'Smartphone Revolution: Future of Devices',
        name: 'Next-Gen Phones',
        script: 'Smartphone technology is taking a massive leap forward with unbreakable glass screens and battery life lasting for days on a single charge! Which phone brand do you love most? Comment below, because...',
        stats: 'Next-gen battery innovation!'
      }
    ]
  },
  sports: {
    name: 'SPORTS & CRICKET LEGENDS',
    icon: '🏏',
    color: '#10b981',
    bgGradient: ['#022c22', '#064e3b', '#047857'],
    hashtags: '#Cricket #Sports #Champions #India #CricketLover #Shorts #Viral',
    templates: [
      {
        title: 'Historic Cricket Record by King Kohli',
        name: 'Cricket Legend',
        script: 'The passion in cricket right now is unmatched! Record-breaking performances and legendary innings are inspiring millions of young athletes every day. Who is the greatest cricketer of all time? Type your goat in the comments, because...',
        stats: 'Inspiring millions across the world!'
      },
      {
        title: 'Incredible Sportsmanship Moment in World Sports',
        name: 'Fair Play Champions',
        script: 'This viral moment of pure sportsmanship on the field just warmed the hearts of millions of fans! True champions win with both skill and heart. Who is your ultimate sports idol? Drop their name below, because...',
        stats: 'Winning hearts across the world!'
      }
    ]
  },
  entertainment: {
    name: 'VIRAL ENTERTAINMENT & CINEMA',
    icon: '🎬',
    color: '#f43f5e',
    bgGradient: ['#1f0814', '#4c0519', '#9f1239'],
    hashtags: '#Cinema #Movies #Trending #Entertainment #Shorts #Viral #CinemaLovers',
    templates: [
      {
        title: 'Box Office Milestone: Cinema Records Shattered',
        name: 'Blockbuster Alert',
        script: 'Cinema lovers rejoice! This blockbuster movie just shattered worldwide box office records with sensational audience ratings and cheers in theaters! Have you watched this masterpiece yet? Rate it in the comments below, because...',
        stats: 'Breaking theater records everywhere!'
      },
      {
        title: 'Inspiring Journey of Top Global Creators',
        name: 'Creator Milestone',
        script: 'Never give up on your dreams! Top digital creators are proving that consistency and positive energy can take anyone from zero to millions of fans. What is your biggest dream in life? Tell us in the comments, because...',
        stats: 'Inspiring the next generation!'
      }
    ]
  },
  facts: {
    name: 'MIND-BLOWING FACTS',
    icon: '💡',
    color: '#f59e0b',
    bgGradient: ['#241400', '#451a03', '#92400e'],
    hashtags: '#DidYouKnow #Facts #MindBlowing #Knowledge #Shorts #LearnOnShorts',
    templates: [
      {
        title: 'Mind-Blowing Fact You Never Learned in School',
        name: 'Unbelievable Fact',
        script: 'Did you know this mind-blowing fact about planet Earth that almost nobody knows? Nature is full of incredible mysteries waiting to be explored! Did this surprise you? Drop a yes or no in the comments below, because...',
        stats: 'Only 1% of people know this!'
      },
      {
        title: 'The Most Incredible Human Record Ever Set',
        name: 'World Record Feat',
        script: 'The human body is capable of extraordinary things! Athletes and adventurers continue to break impossible records through pure discipline and willpower. What skill are you trying to master? Comment below, because...',
        stats: 'Defying human limits!'
      }
    ]
  }
};

let categoryKeys = Object.keys(CATEGORIES);
let categoryIndex = 0;

/**
 * Fetches live Google Trends RSS for India or Global
 */
const fetchLiveGoogleTrends = async (geo = 'IN') => {
  try {
    const res = await axios.get(`https://trends.google.com/trending/rss?geo=${geo}`, {
      timeout: 7000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const xml = res.data;
    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;

    while ((match = itemRegex.exec(xml)) !== null && items.length < 8) {
      const itemXml = match[1];
      const titleMatch = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) || itemXml.match(/<title>(.*?)<\/title>/);
      const approxTrafficMatch = itemXml.match(/<ht:approx_traffic>(.*?)<\/ht:approx_traffic>/);
      const descMatch = itemXml.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/) || itemXml.match(/<description>(.*?)<\/description>/);

      const title = titleMatch ? titleMatch[1].replace(/&amp;/g, '&').trim() : '';
      const traffic = approxTrafficMatch ? approxTrafficMatch[1] : '100K+ searches';
      const desc = descMatch ? descMatch[1].replace(/<[^>]+>/g, '').trim() : '';

      if (title && title.length < 50) {
        items.push({ title, traffic, desc });
      }
    }
    return items;
  } catch (err) {
    logger.warn('Google Trends fetch notice: %s', err.message);
    return [];
  }
};

/**
 * Generates an engaging, positive, legally safe 10-15s trending Short report
 * Covers Gaming, Tech, Sports, Cinema/Vlogging, and Live Trending Topics
 */
const getUniversalTrendingReport = async (options = {}) => {
  const region = options.region || 'india';
  const geo = region === 'india' ? 'IN' : 'US';

  const requestedMode = options.mode || 'viral_mix';
  const hasSpecificCategory = CATEGORIES[requestedMode];

  // If specific category was requested (e.g. gaming, tech, sports, entertainment, facts)
  if (hasSpecificCategory) {
    const cat = CATEGORIES[requestedMode];
    const template = cat.templates[Math.floor(Math.random() * cat.templates.length)];
    return {
      type: 'trend',
      category: requestedMode,
      categoryBadge: `${cat.icon} ${cat.name}`,
      categoryIcon: cat.icon,
      title: `${template.title} #Shorts`,
      subject: template.name,
      traffic: template.stats,
      description: `Positive viral highlights in ${requestedMode}: ${template.title}. Join the conversation and subscribe for daily positive updates!`,
      script: template.script,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      color: cat.color,
      bgGradient: cat.bgGradient,
      hashtags: `${cat.hashtags} #PositiveVibes #MustWatch`
    };
  }

  // 50% chance to pick from live Google Trends RSS, 50% chance to cycle rich multi-niche topics
  const useLiveRss = Math.random() > 0.4;
  let liveTrends = [];

  if (useLiveRss) {
    liveTrends = await fetchLiveGoogleTrends(geo);
  }

  if (liveTrends.length > 0) {
    const live = liveTrends[Math.floor(Math.random() * liveTrends.length)];
    const script = `Trending alert! ${live.title} is catching fire online right now with over ${live.traffic} searches! People everywhere are reacting with immense excitement. What is your take on this? Share your thoughts in the comments below, because...`;

    return {
      type: 'trend',
      category: 'trending',
      categoryBadge: '🔥 VIRAL TRENDING NOW',
      categoryIcon: '🔥',
      title: `${live.title} Is Trending Everywhere! 🔥 #Shorts`,
      subject: live.title,
      traffic: live.traffic,
      description: live.desc || 'Exploding across social media and search trends with immense positivity!',
      script,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      color: '#f43f5e',
      bgGradient: ['#120326', '#2b0754', '#701a75'],
      hashtags: `#Shorts #${live.title.replace(/[^a-zA-Z0-9]/g, '')} #Trending #Viral #India #Explore`
    };
  }

  // Pick next category in mix (Gaming, Tech, Sports, Entertainment, Facts)
  const catKey = categoryKeys[categoryIndex % categoryKeys.length];
  categoryIndex++;
  const cat = CATEGORIES[catKey];
  const template = cat.templates[Math.floor(Math.random() * cat.templates.length)];

  return {
    type: 'trend',
    category: catKey,
    categoryBadge: `${cat.icon} ${cat.name}`,
    categoryIcon: cat.icon,
    title: `${template.title} #Shorts`,
    subject: template.name,
    traffic: template.stats,
    description: `Positive viral highlights in ${catKey}: ${template.title}. Join the conversation and subscribe for daily positive updates!`,
    script: template.script,
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    color: cat.color,
    bgGradient: cat.bgGradient,
    hashtags: `${cat.hashtags} #PositiveVibes #MustWatch`
  };
};

module.exports = {
  getUniversalTrendingReport,
  CATEGORIES
};
