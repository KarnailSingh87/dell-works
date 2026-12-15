const REGIONS = [
  { id: 'italy', flag: '\u{1F1EE}\u{1F1F9}', label: 'Italy', lang: 'Italian', market: 'European trending feeds, Serie A & Serie B chatter, G20/politics discourse, domestic lifestyle creators' },
  { id: 'usa', flag: '\u{1F1FA}\u{1F1F8}', label: 'USA', lang: 'English (US)', market: 'US trending news pod, college sports, creator economy and tech launch chatter' },
  { id: 'india', flag: '\u{1F1EE}\u{1F1F3}', label: 'India', lang: 'Hinglish / Indian English', market: 'IPL & football talk, startup and tech valuations, Bollywood and regional film releases' },
  { id: 'global', flag: '\u{1F310}', label: 'Global', lang: 'Neutral English', market: 'cross-border viral trends and globally syndicated news' },
  { id: 'uk', flag: '\u{1F1EC}\u{1F1E7}', label: 'UK', lang: 'British English', market: 'UK tabloid news cycles, Premier League and football banter, high-engagement debate culture' },
  { id: 'germany', flag: '\u{1F1E9}\u{1F1EA}', label: 'Germany', lang: 'German', market: 'Bundesliga, engineering and industry topics, EU regulation debate, high-intent informational viewers' }
];

const FORMATS = [
  {
    id: 'vertical',
    label: 'YouTube Shorts / TikTok',
    sublabel: '9:16 Vertical',
    aspect: '9:16',
    duration: '~45s',
    direction: 'Compose every visual for a 9:16 vertical frame (1080x1920). Assume sound-off viewing with burned-in captions. Keep the focal subject inside the central safe area.'
  },
  {
    id: 'standard',
    label: 'Standard Reel',
    sublabel: '4:5 Feed Reel',
    aspect: '4:5',
    duration: '~45s',
    direction: 'Compose for a 4:5 feed-native reel. Slightly wider framing than 9:16, tighter and faster pacing, captions still burned in for sound-off viewing.'
  }
];

const findRegion = id => REGIONS.find(r => r.id === id) || REGIONS.find(r => r.id === 'global');
const findFormat = id => FORMATS.find(f => f.id === id) || FORMATS[0];

module.exports = { REGIONS, FORMATS, findRegion, findFormat };
