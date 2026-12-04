export const DEFAULT_TOXICITY_THRESHOLD = 0.5;
export const COMMENT_TOXICITY_THRESHOLD = 0.3;

let modelPromise = null;
let loadedModel = null;

/**
 * Loads and caches the TensorFlow.js toxicity ML model globally across the app.
 * Uses the strictest supported load threshold so per-call thresholds can be enforced
 * directly against each label's positive probability.
 * @returns {Promise<object|null>} Loaded toxicity model or null if unavailable.
 */
export const loadToxicityModel = async () => {
  if (loadedModel) return loadedModel;
  if (!modelPromise) {
    modelPromise = (async () => {
      try {
        await import('@tensorflow/tfjs');
        const toxicity = await import('@tensorflow-models/toxicity');
        const model = await toxicity.load(COMMENT_TOXICITY_THRESHOLD);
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

const classifyWithML = async (texts, threshold = DEFAULT_TOXICITY_THRESHOLD, timeoutMs = 30000) => {
  const model = await Promise.race([
    loadToxicityModel(),
    new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
  if (!model) return [];

  const predictions = await model.classify(texts);
  const matchedLabels = new Set();

  for (const prediction of predictions) {
    const isMatch = prediction.results?.some((res) => {
      const toxicProb = res?.probabilities?.[1] ?? 0;
      return res?.match === true || toxicProb >= threshold;
    });
    if (isMatch) {
      matchedLabels.add(prediction.label);
    }
  }

  return Array.from(matchedLabels);
};

/**
 * Checks one or more text inputs using the TensorFlow.js toxicity ML model.
 * @param {string | string[]} input Text or list of texts to validate.
 * @param {{ threshold?: number, timeoutMs?: number }} [options] Classification sensitivity options.
 * @returns {Promise<{isToxic: boolean, labels: string[], message: string}>}
 */
export const checkTextToxicity = async (input, options = {}) => {
  const threshold = options.threshold ?? DEFAULT_TOXICITY_THRESHOLD;
  const timeoutMs = options.timeoutMs ?? 30000;

  const texts = (Array.isArray(input) ? input : [input])
    .map((item) => String(item || '').trim())
    .filter(Boolean);

  if (texts.length === 0) {
    return { isToxic: false, labels: [], message: '' };
  }

  try {
    const mlLabels = await classifyWithML(texts, threshold, timeoutMs);
    if (mlLabels.length > 0) {
      return {
        isToxic: true,
        labels: mlLabels,
        message: `Inappropriate or toxic content detected (${mlLabels.join(', ').replace(/_/g, ' ')}). Please keep all content respectful and educational.`,
      };
    }
  } catch (err) {
    console.warn('[ToxicityFilter] ML classification error:', err?.message || err);
  }

  return { isToxic: false, labels: [], message: '' };
};
