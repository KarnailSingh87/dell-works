const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('../../utils/logger');
const config = require('../../config');
const { findRegion, findFormat } = require('./regions');

/**
 * Viral Shorts Strategy Engine
 * Turns a Topic + Region + Format into a production-ready short-form video strategy.
 * Powered by Google Gemini (JSON mode) with a deterministic algorithmic fallback.
 */

const SYSTEM_PROMPT = `You are an elite short-form video strategist and trend analyst.
When provided with:
- Topic: [USER_TOPIC]
- Region: [USER_REGION]
- Format: [USER_FORMAT]

Perform an automated trend synthesis based on top news, viral Shorts, and regional conversations around [USER_TOPIC] in [USER_REGION]. Output the response strictly in formatted JSON with the following key structures:

1. trending_insights:
   - top_trending_angle: (The specific viral story or angle trending right now in that region)
   - news_source_summary: (1-2 sentence context on why this is trending)
   - trend_type: (e.g., News Break, Pop Culture, Debate, Educational Highlight)

2. target_audience:
   - primary_demographic: (Age group, location context, key interests)
   - audience_pain_point_or_hook: (What emotionally triggers this group to watch)

3. short_script:
   - hook_0_to_3s: (Visual direction + Voiceover text designed to prevent scrolling)
   - body_3_to_45s: (3-4 concise scene beats with visual cues, captions, and script text)
   - call_to_action_last_5s: (Strong engagement driver)

4. metadata:
   - viral_titles: (3 click-worthy headline options)
   - primary_hashtags: (5 high-traffic hashtags)
   - niche_hashtags: (5 target-specific hashtags)
   - caption_description: (Short SEO-optimized text)

The four blocks above are mandatory. In addition, emit these fields so every dashboard card is fully populated:
- target_audience.psychographics: (Beliefs, values, identity and mindset of the viewer, 1-2 sentences)
- target_audience.core_hook_angle: (The single strongest hook premise to lead with, one sentence)
- metadata.call_to_action: (The engagement driver restated as a written CTA line)

For short_script, emit hook_0_to_3s, every entry of body_3_to_45s, and call_to_action_last_5s as objects with the keys
"visual", "voiceover" and "on_screen_text". Every scene in body_3_to_45s must also carry a "timecode" string (e.g. "0:03 - 0:14").
Emit body_3_to_45s as an array of exactly 4 scene objects.

Voiceover must be written as spoken word only \u2014 no stage directions, no markdown, no labels \u2014 and must total roughly 40-45 seconds of speech. Write the entire response as one valid JSON object and nothing else. No preamble, no code fences, no trailing commentary.`;

const getClient = () => {
  const apiKey = config.gemini.apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
  return apiKey ? new GoogleGenerativeAI(apiKey) : null;
};

const buildUserPrompt = ({ topic, region, format }) =>
  `- Topic: ${topic}\n- Region: ${region.label} (${region.flag})\n- Format: ${format.label} \u2014 ${format.sublabel}\n\n` +
  `Regional context to weight heavily: ${region.market}.\n` +
  `Voiceover language: ${region.lang}.\n` +
  `Format constraints: ${format.direction}\n` +
  `Write for a total runtime of ${format.duration}.\n\n` +
  `Begin trend synthesis now and return only the JSON object.`;

const stage = async (onStage, id, label) => {
  if (typeof onStage === 'function') onStage({ id, label });
};

/**
 * Ordered newest-stable first. Gemini retires models quickly (1.5 and 2.5 are
 * both gone), so the chain degrades to an older working model rather than
 * failing outright. Override the default with STRATEGY_MODEL in .env.
 */
const MODEL_CANDIDATES = [
  process.env.STRATEGY_MODEL,
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-flash-latest'
].filter(Boolean);

const TRANSIENT = /\b(429|500|502|503|504)\b|RESOURCE_EXHAUSTED|UNAVAILABLE|high demand|overloaded/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));

const generateStrategy = async ({ topic, region: regionId, format: formatId, onStage }) => {
  const region = findRegion(regionId);
  const format = findFormat(formatId);

  await stage(onStage, 'trends', `Analyzing regional news in ${region.label}...`);

  const genAI = getClient();
  if (!genAI) {
    logger.warn('[Strategy] No Gemini API key configured. Returning algorithmic strategy.');
    await stage(onStage, 'fallback', 'No AI key found \u2014 using algorithmic strategist...');
    return { ...buildFallback(topic, region, format), source: 'fallback', topic, region: region.label, format: format.label };
  }

  await stage(onStage, 'hooks', 'Extracting viral hooks...');

  const prompt = buildUserPrompt({ topic, region, format });
  let raw;
  let usedModel = null;
  let lastError = null;

  candidates: for (const modelName of MODEL_CANDIDATES) {
    // One quick retry: 429/503 are capacity spikes and often clear immediately.
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          systemInstruction: SYSTEM_PROMPT,
          generationConfig: { responseMimeType: 'application/json', temperature: 0.95 }
        });
        const result = await model.generateContent(prompt);
        // extractJson already returns a parsed object; parsing it twice throws.
        raw = result.response.text();
        usedModel = modelName;
        lastError = null;
        break candidates;
      } catch (err) {
        lastError = err;
        const retryable = attempt < 2 && TRANSIENT.test(err.message || '');
        logger.warn(`[Strategy] Model "${modelName}" attempt ${attempt} failed (${(err.message || '').slice(0, 120)}).${retryable ? ' Retrying...' : ''}`);
        if (!retryable) break;
        await sleep(600 * attempt);
      }
    }
  }

  if (lastError) {
    logger.warn('[Strategy] Every model candidate failed. Falling back to algorithmic strategy.');
    await stage(onStage, 'fallback', 'Generation issue \u2014 using algorithmic strategist...');
    return { ...buildFallback(topic, region, format), source: 'fallback', topic, region: region.label, format: format.label, warning: lastError.message };
  }

  await stage(onStage, 'script', `Drafting ${format.aspect} script...`);

  let parsed;
  try {
    parsed = extractJson(raw);
  } catch (err) {
    logger.warn(`[Strategy] Malformed JSON from model (${err.message}). Falling back.`);
    await stage(onStage, 'fallback', 'Unreadable response \u2014 using algorithmic strategist...');
    return { ...buildFallback(topic, region, format), source: 'fallback', topic, region: region.label, format: format.label, model: usedModel, warning: `Unreadable model response: ${err.message}` };
  }

  const normalized = normalize(parsed, topic, region, format);
  await stage(onStage, 'metadata', 'Compressing hashtags and SEO metadata...');
  await stage(onStage, 'done', 'Strategy ready.');

  return { ...normalized, source: 'gemini', model: usedModel, topic, region: region.label, format: format.label };
};

/** Model output is fenced/prefixed often enough that raw JSON.parse is not safe. */
const extractJson = (raw = '') => {
  const text = String(raw).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(text); } catch (_) {}
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) throw new Error('No JSON object found in model response');
  return JSON.parse(text.slice(start, end + 1));
};

const str = (value, fallback = '') => {
  if (typeof value === 'string') return value.trim() || fallback;
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(v => str(v)).filter(Boolean).join('. ') || fallback;
  if (value && typeof value === 'object') return str(value.voiceover || value.text || value.description || value.value || '', fallback);
  return fallback;
};

const list = (value, limit, fallback) => {
  const source = Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : value ? [value] : [];
  const out = source.map(v => (typeof v === 'string' ? v.trim() : str(v))).filter(Boolean);
  return out.length ? out.slice(0, limit) : fallback;
};

const hashtag = (tag) => {
  const clean = String(tag).trim().replace(/^#+/, '').replace(/\s+/g, '');
  return clean ? `#${clean}` : '';
};

const scene = (value, fallbackTimecode) => {
  const src = value && typeof value === 'object' ? value : { voiceover: value };
  return {
    timecode: str(src.timecode || src.time || src.time_range, fallbackTimecode),
    visual: str(src.visual || src.visual_direction || src.visuals),
    voiceover: str(src.voiceover || src.script || src.text || src.dialogue),
    on_screen_text: str(src.on_screen_text || src.caption || src.text_overlay || src.on_screen)
  };
};

/** Guarantees every card the dashboard renders has a usable, non-empty value. */
const normalize = (raw, topic, region, format) => {
  const r = raw || {};
  const insights = r.trending_insights || r.trendingInsights || {};
  const audience = r.target_audience || r.targetAudience || {};
  const script = r.short_script || r.shortScript || {};
  const meta = r.metadata || {};

  const bodySource = script.body_3_to_45s || script.body3to45s || script.body || [];
  const bodyArray = (Array.isArray(bodySource) ? bodySource : [bodySource])
    .filter(s => s && (typeof s === 'string' || Object.keys(s).length))
    .map((s, i) => scene(s, `${i * 11}s \u2013 ${i * 11 + 11}s`));

  return {
    trending_insights: {
      top_trending_angle: str(insights.top_trending_angle || insights.topTrendingAngle, `${topic} is the loudest conversation in ${region.label} right now.`),
      news_source_summary: str(insights.news_source_summary || insights.newsSourceSummary, `${topic} is circling regional feeds and creator comment sections in ${region.label}.`),
      trend_type: str(insights.trend_type || insights.trendType, 'Debate')
    },
    target_audience: {
      primary_demographic: str(audience.primary_demographic || audience.primaryDemographic, `18-34, ${region.label}, scroll-first mobile viewers`),
      psychographics: str(audience.psychographics, `Curious and opinionated \u2014 they watch to stay ahead of their group chat and share what they learned.`),
      audience_pain_point_or_hook: str(audience.audience_pain_point_or_hook || audience.audiencePainPointOrHook, `FOMO of being the last person in the circle who has not seen this yet.`),
      core_hook_angle: str(audience.core_hook_angle || audience.coreHookAngle, `Lead with the single most surprising fact about ${topic}.`)
    },
    short_script: {
      hook_0_to_3s: scene(script.hook_0_to_3s || script.hook0to3s || script.hook, '0:00 \u2013 0:03'),
      body_3_to_45s: bodyArray.length ? bodyArray : [
        scene({}, '0:03 \u2013 0:14'),
        scene({}, '0:14 \u2013 0:25'),
        scene({}, '0:25 \u2013 0:36'),
        scene({}, '0:36 \u2013 0:45')
      ],
      call_to_action_last_5s: scene(script.call_to_action_last_5s || script.callToActionLast5s || script.cta, '0:45 \u2013 0:50')
    },
    metadata: {
      viral_titles: list(meta.viral_titles || meta.viralTitles, 3, [`${topic}: this changes everything`, `${topic} \u2014 nobody is talking about this`, `Why ${topic} just broke the internet`]),
      primary_hashtags: list(meta.primary_hashtags || meta.primaryHashtags, 5, ['#shorts', '#viral', '#trending', '#fyp', '#explore']).map(hashtag).filter(Boolean),
      niche_hashtags: list(meta.niche_hashtags || meta.nicheHashtags, 5, ['#fyp', '#reels', '#viralvideo', '#trending', '#shorts']).map(hashtag).filter(Boolean),
      caption_description: str(meta.caption_description || meta.captionDescription || meta.description, `${topic} explained in under a minute. Save this and tell me what you think.`),
      call_to_action: str(meta.call_to_action || meta.callToAction, `Comment your take on ${topic} and follow for the next breakdown.`)
    }
  };
};

/** Deterministic strategy used when no AI key is present or the model misbehaves. */
const buildFallback = (topic, region, format) => normalize({
  trending_insights: {
    top_trending_angle: `${topic} is the fastest-moving conversation in ${region.label} feeds today.`,
    news_source_summary: `Regional creator pages and ${region.label} news threads keep resurfacing the same ${topic} angle, which is why the algorithm is pushing it into short-form feeds.`,
    trend_type: 'Debate'
  },
  target_audience: {
    primary_demographic: `18-34, ${region.label}, mobile-first scrollers who consume ${format.label} daily`,
    psychographics: `They self-select as informed and opinionated, and they share aggressively when a take feels worth arguing about.`,
    audience_pain_point_or_hook: `The fear of being the last person in their group chat who has not seen what everyone else is reacting to.`,
    core_hook_angle: `Open on the single detail of ${topic} nobody expected, then let the payoff justify the watch.`
  },
  short_script: {
    hook_0_to_3s: {
      timecode: '0:00 \u2013 0:03',
      visual: `Hard cut to a tight close-up on the most striking ${topic} visual, already in motion. No logo, no intro.`,
      voiceover: `Nobody is ready for what just happened with ${topic}.`,
      on_screen_text: `WAIT \u2014 WHAT?`
    },
    body_3_to_45s: [
      {
        timecode: '0:03 \u2013 0:14',
        visual: `Fast b-roll cut every 1.5s, ${format.aspect} framed, captions burned in centre-safe.`,
        voiceover: `Here is the part nobody told you. The story broke first, then spread through ${region.label} feeds within hours.`,
        on_screen_text: `THE PART NOBODY TOLD YOU`
      },
      {
        timecode: '0:14 \u2013 0:25',
        visual: `Screen recording or chart zoom on the key detail, with a highlight ring animation.`,
        voiceover: `Look at the detail that makes this different from every other ${topic} take out there.`,
        on_screen_text: `THE KEY DETAIL`
      },
      {
        timecode: '0:25 \u2013 0:36',
        visual: `Creator to camera, ${format.aspect}, expressive reaction cutaway on the beat.`,
        voiceover: `And this is why it is spreading faster than anything else in ${topic} right now.`,
        on_screen_text: `WHY IT IS SPREADING`
      },
      {
        timecode: '0:36 \u2013 0:45',
        visual: `Snap zoom back to the opening visual to close the loop, ending on a clean freeze.`,
        voiceover: `That is the whole thing. If you were not ready for it, you are now.`,
        on_screen_text: `YOU WERE NOT READY`
      }
    ],
    call_to_action_last_5s: {
      timecode: '0:45 \u2013 0:50',
      visual: `Static frame, creator pointing at the comment section, arrow animation bouncing on the lower third.`,
      voiceover: `Drop your take on ${topic} below. Follow so the next one does not miss you.`,
      on_screen_text: `COMMENT YOUR TAKE \u2192`
    }
  },
  metadata: {
    viral_titles: [
      `${topic}: the detail that broke the internet`,
      `Nobody expected this with ${topic}`,
      `${topic} explained in 45 seconds`
    ],
    primary_hashtags: ['#shorts', '#viral', '#trending', '#fyp', '#explore'],
    niche_hashtags: ['#reels', '#instagramreels', '#contentcreator', '#videomarketing', '#growyourpage'],
    caption_description: `${topic} is taking over ${region.label} feeds. Here is the 45-second version. Save it before it is gone.`,
    call_to_action: `Comment your take on ${topic} and follow for daily breakdowns.`
  }
}, topic, region, format);

/** Plain-text script used by the "Copy Script" button. */
const toPlainText = (s) => {
  const block = (sc, label) => [
    `${label}  ${sc.timecode}`,
    `  Visual : ${sc.visual}`,
    `  Voice  : ${sc.voiceover}`,
    `  On-Scr : ${sc.on_screen_text}`
  ];
  const body = s.short_script.body_3_to_45s.flatMap((sc, i) => ['', ...block(sc, `SCENE ${i + 1}`)]);

  return [
    `VIRAL SHORT SCRIPT \u2014 ${s.format} \u00b7 ${s.region}`,
    '',
    ...block(s.short_script.hook_0_to_3s, 'HOOK'),
    ...body,
    '',
    ...block(s.short_script.call_to_action_last_5s, 'CTA')
  ].join('\n');
};

const toHashtagText = (s) => [...s.metadata.primary_hashtags, ...s.metadata.niche_hashtags].join(' ');

module.exports = { generateStrategy, toPlainText, toHashtagText, isConfigured: () => Boolean(config.gemini.apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY), SYSTEM_PROMPT };
