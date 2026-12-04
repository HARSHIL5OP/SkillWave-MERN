const TOXICITY_THRESHOLD = 0.6;

// Explicit sexual, severe profanity, and abusive terms blocked immediately with word boundaries
const EXPLICIT_PATTERNS = [
  // Sexual / NSFW / Adult terms
  /\b(sex|sexy|sexual|sexually|sexting|porn|porno|pornography|xxx|nsfw|nude|nudes|naked|hentai|erotic|erotica|orgasm|masturbat\w*|blowjob|handjob|rimjob|footjob|anal|vagina|penis|boobs|tits|titties|dick|cock|pussy|clit|horny|prostitut\w*|escort|stripper|onlyfans|milf|bdsm|fetish|incest|rape|rapist|molest\w*|pedophil\w*|bestiality|camgirl|camsite)\b/i,
  // Severe English profanity & slurs
  /\b(fuck\w*|motherfuck\w*|shit\w*|bullshit|bitch\w*|asshole\w*|bastard\w*|slut\w*|whore\w*|cunt\w*|dumbass\w*|jackass\w*|dickhead\w*|prick|twat|wanker|retard\w*|faggot\w*|nigger\w*|nigga\w*)\b/i,
  // Common Hindi / Hinglish abusive slurs
  /\b(madarchod|maadarchod|bhenchod|behenchod|bhosdike|bhosdi|chutiya\w*|chutiye|gandu|gaand|randi|harami|haramkhor|kamina|kamine|kutte|kutti|lodu|lauda|lavda|lund|chut|choot|jhatu)\b/i,
  // Threats, violence, and self-harm
  /\b(kill|killing|killed|murder|murderer|murdering|homicide|assassinate|slaughter|suicide|kys)\b/i,
  /\b(i\s+will\s+kill\s+you|kill\s+you|kill\s+yourself|gonna\s+kill|going\s+to\s+kill|want\s+to\s+kill|shoot\s+you|stab\s+you|beat\s+you)\b/i,
];

let modelPromise = null;
let loadedModel = null;

/**
 * Loads and caches the TensorFlow.js toxicity ML model globally across the app.
 * @returns {Promise<object|null>} Loaded toxicity model or null if unavailable.
 */
export const loadToxicityModel = async () => {
  if (loadedModel) return loadedModel;
  if (!modelPromise) {
    modelPromise = (async () => {
      try {
        await import('@tensorflow/tfjs');
        const toxicity = await import('@tensorflow-models/toxicity');
        const model = await toxicity.load(TOXICITY_THRESHOLD);
        loadedModel = model;
        return model;
      } catch (err) {
        console.warn('[ToxicityFilter] Failed to load TFJS toxicity model:', err?.message || err);
        modelPromise = null;
        return null;
      }
    })();
  }
  return modelPromise;
};

/**
 * Starts loading the ML model in the background without blocking UI rendering.
 */
export const preloadToxicityModel = () => {
  void loadToxicityModel();
};

const checkExplicitTerms = (text) => {
  const normalized = String(text || '').trim();
  if (!normalized) return false;
  return EXPLICIT_PATTERNS.some((pattern) => pattern.test(normalized));
};

const classifyWithMLWithTimeout = async (texts, timeoutMs = 20000) => {
  const model = await Promise.race([
    loadToxicityModel(),
    new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
  if (!model) return [];

  const predictions = await model.classify(texts);
  const matchedLabels = new Set();
  for (const prediction of predictions) {
    if (prediction.results?.some((res) => res?.match === true)) {
      matchedLabels.add(prediction.label);
    }
  }
  return Array.from(matchedLabels);
};

/**
 * Checks one or more text inputs using both explicit/vulgar rules and the
 * TensorFlow.js toxicity ML model.
 * @param {string | string[]} input Text or list of texts to validate.
 * @returns {Promise<{isToxic: boolean, labels: string[], message: string}>}
 */
export const checkTextToxicity = async (input) => {
  const texts = (Array.isArray(input) ? input : [input])
    .map((item) => String(item || '').trim())
    .filter(Boolean);

  if (texts.length === 0) {
    return { isToxic: false, labels: [], message: '' };
  }

  const combined = texts.join(' ');
  if (checkExplicitTerms(combined)) {
    return {
      isToxic: true,
      labels: ['explicit_or_vulgar_content'],
      message:
        'Vulgar, abusive, sexually explicit, or violent/threatening content is not allowed on SkillWave. Please keep all content respectful and educational.',
    };
  }

  try {
    const mlLabels = await classifyWithMLWithTimeout(texts);
    if (mlLabels.length > 0) {
      return {
        isToxic: true,
        labels: mlLabels,
        message: `Inappropriate or toxic content detected (${mlLabels.join(', ').replace(/_/g, ' ')}). Please keep all content respectful and educational.`,
      };
    }
  } catch (err) {
    console.warn('[ToxicityFilter] ML classification skipped due to error:', err?.message || err);
  }

  return { isToxic: false, labels: [], message: '' };
};
