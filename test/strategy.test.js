const test = require('node:test');
const assert = require('node:assert');
const Module = require('node:module');

/**
 * The Gemini branch of the strategy engine had never been executed (the repo has
 * no API key), so it is exercised here against a mocked @google/generative-ai.
 *
 * The hook must be installed BEFORE requiring the engine, because the engine
 * destructures GoogleGenerativeAI at module load time.
 */
const realLoad = Module._load;
let captured = null;
let reply = null;

class FakeModel {
  async generateContent(prompt) {
    captured.lastPrompt = prompt;
    const text = typeof reply === 'function' ? reply() : reply;
    if (text instanceof Error) throw text;
    return { response: { text: () => text } };
  }
}

Module._load = function (request, ...rest) {
  if (request === '@google/generative-ai') {
    return {
      GoogleGenerativeAI: class {
        getGenerativeModel(cfg) {
          captured = captured || {};
          captured.modelConfig = cfg;
          return new FakeModel();
        }
      }
    };
  }
  return realLoad.call(this, request, ...rest);
};

const engine = require('../src/modules/strategy/strategyEngine');
const config = require('../src/config');

// The engine reads config first, then falls back to the raw env vars, so both
// must be cleared to genuinely exercise the no-key path.
const realKey = config.gemini.apiKey;
const realEnvGemini = process.env.GEMINI_API_KEY;
const realEnvGoogle = process.env.GOOGLE_AI_API_KEY;
const useAi = () => { config.gemini.apiKey = 'test-key'; };
const useNoAi = () => {
  config.gemini.apiKey = '';
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_AI_API_KEY;
};

const goodPayload = {
  trending_insights: {
    top_trending_angle: 'Serie A title race exploded after the Derby collapse.',
    news_source_summary: 'Both clubs lost in the same weekend for the first time in a decade.',
    trend_type: 'News Break'
  },
  target_audience: {
    primary_demographic: '18-30, Italy, Serie A followers on mobile',
    psychographics: 'Loyal, tribal, argumentative in the best way.',
    audience_pain_point_or_hook: 'Nobody wants to be the friend who missed the collapse.',
    core_hook_angle: 'Open on the scoreline nobody believed.'
  },
  short_script: {
    hook_0_to_3s: { timecode: '0:00 - 0:03', visual: 'Scoreboard slams onto screen', voiceover: 'They actually lost.', on_screen_text: 'THEY LOST' },
    body_3_to_45s: [
      { timecode: '0:03 - 0:14', visual: 'Fan reaction clips', voiceover: 'One result and everything changed.', on_screen_text: 'EVERYTHING CHANGED' },
      { timecode: '0:14 - 0:25', visual: 'Table graphic zoom', voiceover: 'Look at the gap now.', on_screen_text: 'THE GAP' },
      { timecode: '0:25 - 0:36', visual: 'Press conference cut', voiceover: 'The room went silent.', on_screen_text: 'SILENCE' },
      { timecode: '0:36 - 0:45', visual: 'Stadium wide shot', voiceover: 'And it gets worse.', on_screen_text: 'IT GETS WORSE' }
    ],
    call_to_action_last_5s: { timecode: '0:45 - 0:50', visual: 'Creator points at comments', voiceover: 'Are you Team A or Team B?', on_screen_text: 'A OR B?' }
  },
  metadata: {
    viral_titles: ['Serie A just cracked', 'Nobody expected this', 'The Derby is over'],
    primary_hashtags: ['#shorts', '#seriea', '#viral', '#fyp', '#football'],
    niche_hashtags: ['#calciomercato', '#tifo', '#goal', '#seriea', '#fans'],
    caption_description: 'The Derby is done. Full breakdown inside.',
    call_to_action: 'Drop A or B below.'
  }
};

const run = (over = {}) => engine.generateStrategy({ topic: 'Football', region: 'italy', format: 'vertical', ...over });

test.after(() => {
  config.gemini.apiKey = realKey;
  if (realEnvGemini !== undefined) process.env.GEMINI_API_KEY = realEnvGemini;
  if (realEnvGoogle !== undefined) process.env.GOOGLE_AI_API_KEY = realEnvGoogle;
});

test('passes the spec system prompt as systemInstruction', async () => {
  useAi();
  reply = JSON.stringify(goodPayload);
  await run();
  assert.ok(captured.modelConfig.systemInstruction, 'systemInstruction must be set');
  assert.ok(captured.modelConfig.systemInstruction.startsWith('You are an elite short-form video strategist and trend analyst.'));
  assert.ok(captured.modelConfig.systemInstruction.includes('[USER_TOPIC]'));
  assert.ok(captured.modelConfig.systemInstruction.includes('[USER_REGION]'));
  assert.ok(captured.modelConfig.systemInstruction.includes('[USER_FORMAT]'));
  assert.match(captured.modelConfig.generationConfig.responseMimeType, /application\/json/);
});

test('sends topic, region and format in the user prompt', async () => {
  useAi();
  reply = JSON.stringify(goodPayload);
  await run();
  const p = captured.lastPrompt;
  assert.ok(p.includes('Football'), 'topic missing');
  assert.ok(p.includes('Italy'), 'region missing');
  assert.ok(p.includes('9:16'), 'format aspect missing');
});

test('returns source=gemini with all four blocks populated', async () => {
  useAi();
  reply = JSON.stringify(goodPayload);
  const s = await run();
  assert.strictEqual(s.source, 'gemini');
  assert.strictEqual(s.trending_insights.trend_type, 'News Break');
  assert.strictEqual(s.target_audience.core_hook_angle, 'Open on the scoreline nobody believed.');
  assert.strictEqual(s.short_script.body_3_to_45s.length, 4);
  assert.strictEqual(s.metadata.viral_titles.length, 3);
  assert.strictEqual(s.metadata.primary_hashtags.length, 5);
  assert.strictEqual(s.metadata.niche_hashtags.length, 5);
  assert.match(s.metadata.primary_hashtags[0], /^#/);
});

test('emits the full stage sequence on the AI path', async () => {
  useAi();
  reply = JSON.stringify(goodPayload);
  const stages = [];
  await run({ onStage: s => stages.push(s.id) });
  assert.deepStrictEqual(stages, ['trends', 'hooks', 'script', 'metadata', 'done']);
});

test('every card field is a non-empty string (no blank renders)', async () => {
  useAi();
  reply = JSON.stringify(goodPayload);
  const s = await run();
  const blanks = [];
  for (const sc of [s.short_script.hook_0_to_3s, ...s.short_script.body_3_to_45s, s.short_script.call_to_action_last_5s]) {
    for (const k of ['timecode', 'visual', 'voiceover', 'on_screen_text']) {
      if (typeof sc[k] !== 'string' || !sc[k].trim()) blanks.push(`${k}`);
    }
  }
  for (const [k, v] of Object.entries(s.trending_insights)) if (!v || !String(v).trim()) blanks.push('trending.' + k);
  for (const [k, v] of Object.entries(s.target_audience)) if (!v || !String(v).trim()) blanks.push('audience.' + k);
  assert.deepStrictEqual(blanks, [], 'blank fields: ' + blanks.join(','));
});

test('strips code fences the model emits despite JSON mode', async () => {
  useAi();
  reply = '```json\n' + JSON.stringify(goodPayload) + '\n```';
  const s = await run();
  assert.strictEqual(s.source, 'gemini');
  assert.strictEqual(s.short_script.body_3_to_45s.length, 4);
});

test('recovers JSON wrapped in chatty preamble', async () => {
  useAi();
  reply = 'Sure! Here is the strategy you requested:\n\n' + JSON.stringify(goodPayload) + '\n\nLet me know if you need changes.';
  const s = await run();
  assert.strictEqual(s.source, 'gemini');
  assert.strictEqual(s.metadata.viral_titles.length, 3);
});

test('normalizes a model that ignores the requested shape', async () => {
  useAi();
  reply = JSON.stringify({
    trending_insights: { top_trending_angle: 'Angle', trend_type: 'Debate' },
    target_audience: { primary_demographic: '18-34' },
    short_script: {
      hook_0_to_3s: 'A bare string hook',
      body_3_to_45s: [{ voiceover: 'Scene one only' }]
    },
    metadata: { viral_titles: ['Only one title'], primary_hashtags: null }
  });
  const s = await run();
  assert.strictEqual(s.source, 'gemini');
  assert.strictEqual(s.trending_insights.news_source_summary.length > 0, true, 'missing summary should be filled');
  assert.strictEqual(s.target_audience.psychographics.length > 0, true, 'missing psychographics should be filled');
  assert.strictEqual(s.short_script.hook_0_to_3s.voiceover, 'A bare string hook');
  assert.strictEqual(s.short_script.body_3_to_45s.length, 1, 'only supplied scenes should be kept');
  assert.strictEqual(s.metadata.primary_hashtags.length, 5, 'null hashtags should fall back to 5');
});

test('API failure falls back to the algorithmic engine', async () => {
  useAi();
  reply = new Error('429 RESOURCE_EXHAUSTED');
  const s = await run();
  assert.strictEqual(s.source, 'fallback');
  assert.strictEqual(s.short_script.body_3_to_45s.length, 4);
  assert.ok(s.warning, 'warning should explain the failure');
});

test('unparseable model output falls back instead of throwing', async () => {
  useAi();
  reply = 'I am afraid I cannot do that.';
  const s = await run();
  assert.strictEqual(s.source, 'fallback');
  assert.strictEqual(s.metadata.viral_titles.length, 3);
});

test('no API key skips the model entirely and uses the fallback', async () => {
  useNoAi();
  captured = null;
  const s = await run();
  assert.strictEqual(s.source, 'fallback');
  assert.strictEqual(captured, null, 'model must not be constructed without a key');
});

test('unknown region and format degrade to defaults', async () => {
  useAi();
  reply = JSON.stringify(goodPayload);
  const s = await engine.generateStrategy({ topic: 'AI', region: 'atlantis', format: 'hologram' });
  assert.strictEqual(s.source, 'gemini');
  assert.strictEqual(s.region, 'Global', 'unknown region should fall back to Global');
  assert.ok(s.format.length > 0);
});

test('falls through the model chain when a model is gone', async () => {
  useAi();
  const tried = [];
  const originalModel = captured;
  captured = null;

  // Simulate the first candidate 404ing and a later one succeeding.
  const realLoad2 = Module._load;
  Module._load = function (r, ...rest) {
    if (r === '@google/generative-ai') {
      return {
        GoogleGenerativeAI: class {
          getGenerativeModel(cfg) {
            tried.push(cfg.model);
            return {
              async generateContent() {
                if (tried.length === 1) throw new Error('404 Not Found: model no longer available');
                return { response: { text: () => JSON.stringify(goodPayload) } };
              }
            };
          }
        }
      };
    }
    return realLoad2.call(this, r, ...rest);
  };

  delete require.cache[require.resolve('../src/modules/strategy/strategyEngine')];
  const fresh = require('../src/modules/strategy/strategyEngine');
  const s = await fresh.generateStrategy({ topic: 'Football', region: 'italy', format: 'vertical' });

  assert.strictEqual(s.source, 'gemini');
  assert.ok(tried.length > 1, 'should have tried more than one model');
  assert.notStrictEqual(s.model, tried[0], 'should report the model that actually worked');
  assert.ok(s.model, 'result should name the model used');
  assert.ok(originalModel !== undefined);
});

test('copy helpers return copy-ready text', async () => {
  useAi();
  reply = JSON.stringify(goodPayload);
  const s = await run();
  const script = engine.toPlainText(s);
  assert.ok(script.includes('VIRAL SHORT SCRIPT'));
  assert.ok(script.includes('Visual :'));
  assert.ok(script.includes('Voice  :'));
  assert.ok(script.includes('On-Scr :'));
  assert.strictEqual((script.match(/SCENE \d/g) || []).length, 4);
  assert.ok(script.includes('CTA'));

  const tags = engine.toHashtagText(s);
  assert.strictEqual((tags.match(/#\S+/g) || []).length, 10);
});
