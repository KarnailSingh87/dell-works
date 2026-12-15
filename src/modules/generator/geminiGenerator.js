const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('../../utils/logger');
const config = require('../../config');

/**
 * Google Gemini Generative AI Engine
 * Free Tier supported via Google AI Studio (https://aistudio.google.com/)
 * Generates viral scripts, cartoon comedy dialogues, and SEO tags.
 */

const getGeminiClient = () => {
  const apiKey = config.gemini.apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenerativeAI(apiKey);
};

const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL,
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest'
].filter(Boolean);

const getGenerativeModelWithFallback = (genAI) => {
  return MODEL_CANDIDATES;
};

/**
 * Generates viral YouTube Shorts script using Google Gemini
 */
const generateScriptWithGemini = async ({
  topic,
  style = 'viral_short', // 'viral_short' | 'cartoon_story' | 'news_break'
  language = 'Hinglish',
  durationSeconds = 25
}) => {
  const genAI = getGeminiClient();

  if (!genAI) {
    logger.info('[GeminiAI] No Gemini API Key configured. Using smart algorithmic template engine.');
    return getFallbackScript(topic, style, language);
  }

  let systemPrompt = '';
  if (style === 'cartoon_story') {
    systemPrompt = `You are a hilarious Indian story-time animator like 'Not Your Type' or 'BrodyAnimates'.
Create a high-energy, relatable, funny script for a character named 'Chiku'.
Target audience: Indian school kids & teens.
Language: Funny conversational ${language} (mix of Hindi and English slang like 'bhai', 'kaand', 'jugaad').
Duration: Strictly 20 to 35 seconds of spoken dialogue.
IMPORTANT: You MUST insert emotion cues in square brackets throughout the script: [SHOCKED], [PANIC], [CRY], [SMIRK], [VICTORY], [LAUGH], or [TALK_NEUTRAL].
Include an irresistible cliffhanger at the end asking viewers to like & subscribe for Part 2!
Output ONLY the spoken dialogue with emotion brackets, nothing else.`;
  } else if (style === 'news_break') {
    systemPrompt = `You are an energetic tech and viral news anchor for YouTube Shorts.
Topic: "${topic}".
Language: Punchy ${language}.
Format:
- 1-second magnetic hook question.
- 2 shocking or fascinating facts/insights.
- 1 open question prompting viewers to debate in comments.
Duration: Under 25 seconds spoken.
Output ONLY the spoken script text, no markdown labels or greetings.`;
  } else {
    systemPrompt = `You are an elite YouTube Shorts creator with over 10M subscribers.
Write an ultra-engaging, viral YouTube Shorts script on: "${topic}".
Language: ${language}.
Keep sentences short, punchy, and fast-paced.
Structure:
1. Hook (0-3s): Unbelievable statement or question.
2. The Meat (3-20s): Fascinating breakdown.
3. Call-to-action (20-25s): "What do you think? Comment below and subscribe!"
Output ONLY the spoken script.`;
  }

  logger.info(`[GeminiAI] Generating ${style} script for topic: "${topic}"...`);
  const prompt = `${systemPrompt}\n\nTopic: ${topic}`;

  for (const modelName of MODEL_CANDIDATES) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const scriptText = response.text().trim();

      logger.info(`[GeminiAI] Generated ${scriptText.length} character script successfully with model ${modelName}!`);

      return {
        success: true,
        script: scriptText,
        generatedBy: `Google Gemini (${modelName})`,
        topic
      };
    } catch (err) {
      logger.warn(`[GeminiAI] Model "${modelName}" failed: %s`, err.message);
    }
  }

  logger.warn('[GeminiAI] All candidate models failed. Falling back to algorithmic script.');
  return getFallbackScript(topic, style, language);
};

/**
 * Generates SEO Title, Tags, and Description using Gemini
 */
const generateSEOWithGemini = async (topic, script) => {
  const genAI = getGeminiClient();

  if (!genAI) {
    return {
      title: `${topic} • Shocking Reality! 🔥 #Shorts`,
      description: `Exploring ${topic}! What are your thoughts? Comment below and subscribe for daily updates!\n\n#Shorts #viral #trending #today`,
      tags: ['shorts', 'trending', 'viral', topic.toLowerCase().replace(/[^a-z0-9]/g, '')]
    };
  }

  const prompt = `Based on this topic: "${topic}" and script: "${script.substring(0, 300)}"
Generate:
1. A viral YouTube Shorts title under 65 chars with emojis and #Shorts.
2. A list of 10 comma-separated SEO tags.
3. A 2-line YouTube description with hashtags.

Format output as JSON:
{
  "title": "...",
  "tags": ["...", "..."],
  "description": "..."
}`;

  for (const modelName of MODEL_CANDIDATES) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const text = (await result.response).text().trim();
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      return JSON.parse(cleanJson);
    } catch (e) {
      // try next model
    }
  }

  return {
    title: `${topic} • Viral Story Revealed! 🔥 #Shorts`,
    description: `Breaking down ${topic}! Share your reaction in the comments.\n\n#Shorts #viral #trending #today`,
    tags: ['shorts', 'trending', 'viral', topic.toLowerCase().replace(/[^a-z0-9]/g, '')]
  };
};

/**
 * Graceful fallback when Gemini API key is not yet set by user
 */
const getFallbackScript = (topic, style, language) => {
  if (style === 'cartoon_story') {
    return {
      success: true,
      script: `[PANIC] Bhaiyon aur behno, meri zindagi me tab sabse bada kaand hua jab "${topic}" ka chakkar shuru hua! [SHOCKED] Mujhe laga sab normal hai, par tabhi scene aisa palta ki mere hosh udd gaye! [SMIRK] Tab maine lagaya backbencher waala ultra jugaad! [VICTORY] Sab kuch plan ke hisab se chal raha tha, [PANIC] lekin tabhi mummy ne darwaza khol diya! [SHOCKED] Aage kya hua? PART 2 ke liye jaldi LIKE aur SUBSCRIBE karo!`,
      generatedBy: 'Algorithmic Comedy Engine (Add Gemini API key in settings for custom scripts)',
      topic
    };
  }

  return {
    success: true,
    script: `Did you know the shocking truth behind ${topic}? The internet is going crazy over this today! Experts and millions of users worldwide are discussing how this changes everything. What do you think about this? Drop your opinion in the comments below, and subscribe for daily viral breakthroughs!`,
    generatedBy: 'Algorithmic Trends Engine (Add Gemini API key in settings for custom scripts)',
    topic
  };
};

module.exports = {
  generateScriptWithGemini,
  generateSEOWithGemini,
  isGeminiConfigured: () => Boolean(config.gemini.apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY)
};
