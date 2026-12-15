const axios = require('axios');
const logger = require('../../utils/logger');

/**
 * Curated educational and investigative documentary topics
 */
const DOCUMENTARY_TOPICS = [
  {
    topic: 'Mohenjo Daro Mystery',
    hindiTitle: 'मोहनजो-दड़ो का अनसुलझा रहस्य',
    coordinates: '27.3292° N, 68.1388° E',
    region: 'Indus Valley',
    hook: 'क्या आप जानते हैं कि आज से 4500 साल पहले एक ऐसा शहर मौजूद था, जिसकी टेक्नोलॉजी देखकर आज के वैज्ञानिक भी हैरान हैं? जी हां, हम बात कर रहे हैं मोहनजो-दड़ो की।',
    context: 'सिंधु घाटी की इस प्राचीन सभ्यता में पक्की ईंटों के दो मंजिला मकान, दुनिया का पहला अंडरग्राउंड ड्रेनेज सिस्टम और एक विशाल स्नानागार बनाया गया था।',
    investigation: 'लेकिन सबसे बड़ा सवाल यह है कि बिना किसी राजा, बिना किसी महल और बिना किसी सेना के, इतना व्यवस्थित शहर कैसे चलता था? और फिर अचानक लाखों लोग कहां गायब हो गए?',
    conclusion: 'वैज्ञानिक आज भी इस रहस्य का सटीक जवाब नहीं ढूंढ पाए हैं। आपके अनुसार इस महान सभ्यता का अंत कैसे हुआ? कमेंट्स में अपनी राय जरूर बताएं और ऐसे ही ऐतिहासिक रहस्यों के लिए सब्सक्राइब करें।'
  },
  {
    topic: 'Antarctica Secrets',
    hindiTitle: 'अंटार्कटिका की बर्फ के नीचे क्या छुपा है?',
    coordinates: '82.8628° S, 135.0000° E',
    region: 'Antarctica',
    hook: 'अंटार्कटिका, दुनिया की सबसे ठंडी और रहस्यमयी जगह। क्या आप जानते हैं कि इस 4 किलोमीटर मोटी बर्फ की चादर के नीचे एक पूरी की पूरी छुपी हुई दुनिया मौजूद है?',
    context: 'सैटेलाइट इमेजरी और रडार स्कैन से वैज्ञानिकों को बर्फ के नीचे 400 से ज्यादा ताजे पानी की झीलें और नदियां मिली हैं, जो लाखों सालों से सूरज की रोशनी से दूर हैं।',
    investigation: 'यहां तक कि लेक वोस्तोक जैसी विशाल झीलों में ऐसे सूक्ष्मजीव मिले हैं जो पृथ्वी के किसी अन्य हिस्से में नहीं पाए जाते। कई वैज्ञानिकों का मानना है कि यहां प्राचीन सभ्यताओं के अवशेष भी दबे हो सकते हैं।',
    conclusion: 'क्या भविष्य में अंटार्कटिका की पिघलती बर्फ मानवता के सबसे बड़े रहस्य उजागर करेगी? आपको क्या लगता है, कमेंट करें और ज्ञानवर्धक वीडियोज के लिए चैनल को सब्सक्राइब करें।'
  },
  {
    topic: 'Siliguri Corridor Geopolitics',
    hindiTitle: 'सिलीगुड़ी कॉरिडोर: भारत का चिकन नेक',
    coordinates: '26.7271° N, 88.3953° E',
    region: 'Siliguri, West Bengal',
    hook: 'भारत के नक्शे पर सिर्फ 22 किलोमीटर चौड़ा एक ऐसा संकरा रास्ता है, जिसे भारत की सबसे संवेदनशील दुखती रग कहा जाता है। इसे सिलीगुड़ी कॉरिडोर या चिकन नेक कहते हैं।',
    context: 'यह संकरा गलियारा भारत के पूरे पूर्वोत्तर यानी असम, अरुणाचल समेत सातों राज्यों को बाकी भारत से जोड़ता है। इसके एक तरफ नेपाल, दूसरी तरफ बांग्लादेश और उत्तर में चीन का डोकलाम क्षेत्र है।',
    investigation: 'रणनीतिक दृष्टि से अगर दुश्मन इस 22 किलोमीटर के हिस्से को काट दे, तो नॉर्थ-ईस्ट का संपर्क पूरे देश से टूट सकता है। इसीलिए भारतीय सेना ने यहां दुनिया का सबसे अभेद्य सुरक्षा घेरा तैनात किया है।',
    conclusion: 'भारत सरकार अब वैकल्पिक जलमार्गों और एक्सप्रेसवे के जरिए इस निर्भरता को कम कर रही है। देश की सुरक्षा पर हमारे जवानों के लिए एक लाइक जरूर करें और सब्सक्राइब करें।'
  },
  {
    topic: 'Bermuda Triangle',
    hindiTitle: 'बरमूडा ट्रायंगल की अनकही हकीकत',
    coordinates: '25.0000° N, 71.0000° W',
    region: 'Atlantic Ocean',
    hook: 'अटलांटिक महासागर का 5 लाख वर्ग मील का वह हिस्सा जहां 50 से ज्यादा जहाज और 20 से ज्यादा हवाई जहाज रहस्यमयी तरीके से हमेशा के लिए गायब हो गए। इसे बरमूडा ट्रायंगल कहते हैं।',
    context: '1945 में अमेरिकी नौसेना के पांच बमवर्षक विमान फ्लाइट-19 के गायब होने के बाद यह इलाका पूरी दुनिया में चर्चा का केंद्र बन गया। उनके कम्पास अचानक काम करना बंद कर चुके थे।',
    investigation: 'वैज्ञानिकों का मानना है कि समुद्र तल से निकलने वाली मीथेन गैस और अचानक उठने वाली 100 फीट ऊंची तूफानी लहरें जहाजों को सेकंडों में डुबो देती हैं। कोई एलियन या समुद्री राक्षस नहीं, बल्कि प्रकृति का भयंकर जाल है।',
    conclusion: 'क्या साइंस ने इस रहस्य को पूरी तरह सुलझा लिया है या अब भी कुछ अनसुलझा है? अपनी राय कमेंट में बताएं और ऐसे ही रोचक खुलासों के लिए चैनल को सब्सक्राइब करें।'
  },
  {
    topic: 'Burj Khalifa Engineering',
    hindiTitle: 'बुर्ज खलीफा की नींव का हैरान करने वाला सच',
    coordinates: '25.1972° N, 55.2744° E',
    region: 'Dubai, UAE',
    hook: '828 मीटर ऊंची दुनिया की सबसे गगनचुंबी इमारत बुर्ज खलीफा। लेकिन क्या आप जानते हैं कि रेत के ऊपर खड़े इस विशालकाय पहाड़ जैसी बिल्डिंग की कोई ठोस चट्टानी नींव ही नहीं है?',
    context: 'दुबई की जमीन सिर्फ भुरभुरी रेत से बनी है। ऐसे में 5 लाख टन वजनी इस इमारत को खड़ा रखने के लिए इंजीनियरों ने रेत के अंदर 192 कंक्रीट के विशाल खंभे 50 मीटर गहराई तक धंसाए।',
    investigation: 'यह इमारत चट्टान के सहारे नहीं, बल्कि रेत और खंभों के बीच पैदा होने वाले फ्रिक्शन यानी घर्षण के दम पर टिकी हुई है। साथ ही इसके वाई-आकार के डिजाइन के कारण 200 किलोमीटर की रफ्तार वाली हवाएं भी इसका बाल बांका नहीं कर सकतीं।',
    conclusion: 'इंसानी इंजीनियरिंग का यह करिश्मा आपको कैसा लगा? कमेंट बॉक्स में बताएं और दुनिया के हैरतअंगेज प्रोजेक्ट्स को समझने के लिए सब्सक्राइब जरूर करें।'
  }
];

/**
 * Generates an intelligent, factual documentary script in Hindi
 */
const generateDocumentaryScript = async (customTopic = '') => {
  const clean = (customTopic || '').trim().toLowerCase();

  // 1. Check if user provided a specific topic matching our database
  if (clean) {
    for (const item of DOCUMENTARY_TOPICS) {
      if (clean.includes(item.topic.toLowerCase()) || clean.includes(item.region.toLowerCase())) {
        return buildDocScriptStructure(item);
      }
    }
  }

  // 2. If custom topic provided, craft custom structure
  if (clean && clean.length > 2) {
    return buildCustomTopicDocScript(customTopic);
  }

  // 3. Otherwise pick a random curated high-voltage documentary topic
  const randomTopic = DOCUMENTARY_TOPICS[Math.floor(Math.random() * DOCUMENTARY_TOPICS.length)];
  return buildDocScriptStructure(randomTopic);
};

/**
 * Builds semantic chunks with physical keyword visualizations and camera motions
 */
const buildDocScriptStructure = (topicData) => {
  const fullNarration = `${topicData.hook} ${topicData.context} ${topicData.investigation} ${topicData.conclusion}`;

  const scenes = [
    {
      sceneIndex: 0,
      type: 'map_physical',
      visualSubject: topicData.topic,
      cameraMotion: 'slow_push_in',
      title: topicData.hindiTitle,
      subTitle: `LAT/LONG: ${topicData.coordinates}`,
      badge: '🌍 SATELLITE TERRAIN SCAN',
      spokenText: topicData.hook,
      durationPercent: 0.25
    },
    {
      sceneIndex: 1,
      type: 'physical_blueprint',
      visualSubject: topicData.topic,
      cameraMotion: 'pan_left',
      title: 'PHYSICAL ARCHITECTURE & ARCHIVES',
      subTitle: topicData.region,
      badge: '📐 ARCHITECTURAL BLUEPRINT',
      spokenText: topicData.context,
      durationPercent: 0.25
    },
    {
      sceneIndex: 2,
      type: 'anomaly_investigation',
      visualSubject: topicData.topic,
      cameraMotion: 'tilt_up',
      title: 'THE CORE MYSTERY & RADAR',
      subTitle: 'CRITICAL ANOMALY',
      badge: '🔍 TACTICAL REVELATION',
      spokenText: topicData.investigation,
      durationPercent: 0.30
    },
    {
      sceneIndex: 3,
      type: 'infographic_metrics',
      visualSubject: topicData.topic,
      cameraMotion: 'slow_push_in',
      title: 'DATA EVIDENCE & SCALE',
      subTitle: 'METRIC ANALYSIS',
      badge: '📊 SCALE COMPARISON',
      spokenText: 'वैज्ञानिक शोध और ऐतिहासिक साक्ष्य इस बात की पुष्टि करते हैं कि यह घटना सामान्य नियमों से बिल्कुल अलग है।',
      durationPercent: 0.10
    },
    {
      sceneIndex: 4,
      type: 'outro_conclusion',
      visualSubject: topicData.topic,
      cameraMotion: 'slow_zoom_out',
      title: 'FINAL VERDICT',
      subTitle: 'SHARE YOUR THOUGHTS',
      badge: '⚡️ LIKE & SUBSCRIBE',
      spokenText: topicData.conclusion,
      durationPercent: 0.10
    }
  ];

  return {
    topic: topicData.topic,
    title: `${topicData.hindiTitle} 🔥 #Shorts`,
    coordinates: topicData.coordinates,
    region: topicData.region,
    fullNarration,
    scenes
  };
};

/**
 * Creates dynamic documentary structure for any user-provided custom topic
 */
const buildCustomTopicDocScript = (topic) => {
  const t = topic.trim();
  const hook = `क्या आप जानते हैं कि ${t} के पीछे एक ऐसा रहस्य छुपा है, जिसके बारे में आज भी बहुत कम लोग जानते हैं? इंटरनेट और सोशल मीडिया पर यह विषय इस समय चर्चा का बड़ा केंद्र बना हुआ है।`;
  const context = `इतिहास और वैज्ञानिक आंकड़ों के अनुसार, ${t} से जुड़ी घटनाएं सामान्य नियमों को चुनौती देती हैं। दुनिया भर के विशेषज्ञ इसके गहरे पहलुओं को समझने के लिए लगातार रिसर्च कर रहे हैं।`;
  const investigation = `लेकिन सबसे बड़ा सवाल यह उठता है कि क्या जो कुछ हमें बाहर से दिखाया जा रहा है, असली सच वही है या पर्दे के पीछे कोई बहुत बड़ा खेल चल रहा है? इसके प्रमाण बेहद चौंकाने वाले हैं।`;
  const conclusion = `इस पूरे मामले पर आपकी क्या राय है? कमेंट बॉक्स में अपनी सोच जरूर लिखें। ऐसी ही गहरी और तथ्यपरक जानकारियों के लिए हमारे चैनल को अभी सब्सक्राइब करें।`;

  const fullNarration = `${hook} ${context} ${investigation} ${conclusion}`;

  const scenes = [
    {
      sceneIndex: 0,
      type: 'map_physical',
      visualSubject: t,
      cameraMotion: 'slow_push_in',
      title: `${t} का अनसुलझा सच`,
      subTitle: 'GEO-SPATIAL TERRAIN SCAN',
      badge: '🌍 SATELLITE TERRAIN SCAN',
      spokenText: hook,
      durationPercent: 0.25
    },
    {
      sceneIndex: 1,
      type: 'physical_blueprint',
      visualSubject: t,
      cameraMotion: 'pan_left',
      title: 'ARCHITECTURAL SCHEMATICS',
      subTitle: t.toUpperCase(),
      badge: '📐 PHYSICAL BLUEPRINT SCAN',
      spokenText: context,
      durationPercent: 0.25
    },
    {
      sceneIndex: 2,
      type: 'anomaly_investigation',
      visualSubject: t,
      cameraMotion: 'tilt_up',
      title: 'THE CORE INVESTIGATION',
      subTitle: 'CRITICAL ANOMALY DETECTED',
      badge: '🔍 TACTICAL REVELATION',
      spokenText: investigation,
      durationPercent: 0.25
    },
    {
      sceneIndex: 3,
      type: 'infographic_metrics',
      visualSubject: t,
      cameraMotion: 'slow_push_in',
      title: 'DATA SCALE & EVIDENCE',
      subTitle: 'GLOBAL COMPARATIVE METRICS',
      badge: '📊 SCALE COMPARISON',
      spokenText: 'तथ्यों और साक्ष्यों का विश्लेषण यह साबित करता है कि यह मामला सामान्य नियमों से कहीं ज्यादा रहस्यमयी है।',
      durationPercent: 0.12
    },
    {
      sceneIndex: 4,
      type: 'outro_conclusion',
      visualSubject: t,
      cameraMotion: 'slow_zoom_out',
      title: 'FINAL VERDICT',
      subTitle: 'SHARE YOUR THOUGHTS',
      badge: '⚡️ LIKE & SUBSCRIBE',
      spokenText: conclusion,
      durationPercent: 0.13
    }
  ];

  return {
    topic: t,
    title: `${t}: अनसुलझा सच! 🔥 #Shorts`,
    coordinates: '28.6139° N, 77.2090° E',
    region: t,
    fullNarration,
    scenes
  };
};

module.exports = {
  generateDocumentaryScript,
  DOCUMENTARY_TOPICS
};
