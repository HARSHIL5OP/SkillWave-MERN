const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export const MODERATION_ERROR_MESSAGE =
  'Inappropriate, vulgar, sexually explicit, or violent/threatening content is not allowed on SkillWave. Please keep all content respectful and educational.';

/**
 * Uses the Gemini AI model (no static word lists) to classify whether text is
 * inappropriate, toxic, vulgar, sexually explicit, or threatening.
 * @param {string | string[]} input Text or list of text fields to inspect.
 * @param {{ strict?: boolean }} [options] Moderation options (strict mode for comments/replies).
 * @returns {Promise<{ isInappropriate: boolean, message: string }>}
 */
export const checkContentModeration = async (input, options = {}) => {
  const texts = (Array.isArray(input) ? input : [input])
    .map((item) => String(item || '').trim())
    .filter(Boolean);

  if (texts.length === 0) {
    return { isInappropriate: false, message: '' };
  }

  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    return { isInappropriate: false, message: '' };
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const strictNote = options.strict
    ? 'Apply strict comment moderation: also flag mild insults, hostile remarks, aggressive threats, or disrespectful language.'
    : '';

  const prompt = `Classify whether the following user-submitted text for SkillWave (an educational learning platform) is inappropriate.
Flag as inappropriate (true) if it contains: profanity, vulgarity, sexually explicit/NSFW/adult topics, insults, harassment, hate speech, threats, or violence/murder/self-harm in any language (English, Hindi, Hinglish, etc.).
Do NOT flag legitimate educational, coding, software engineering, or cybersecurity terms used in an educational context (for example: "Ethical Hacking", "SQL injection tutorial", "Section 5 of Cybersecurity", "kill a process in Linux").
${strictNote}
Return ONLY valid JSON: {"inappropriate": boolean}

Text to classify:
${JSON.stringify(texts.join(' | '))}`;

  try {
    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 40,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (!response.ok) {
      return { isInappropriate: false, message: '' };
    }

    const data = await response.json();
    if (
      data.promptFeedback?.blockReason ||
      data.candidates?.[0]?.finishReason === 'SAFETY' ||
      data.candidates?.[0]?.finishReason === 'PROHIBITED_CONTENT'
    ) {
      return { isInappropriate: true, message: MODERATION_ERROR_MESSAGE };
    }

    const raw = (data.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();

    if (!raw) {
      return { isInappropriate: false, message: '' };
    }

    const parsed = JSON.parse(raw.replace(/```json/g, '').replace(/```/g, '').trim());
    if (parsed?.inappropriate === true) {
      return { isInappropriate: true, message: MODERATION_ERROR_MESSAGE };
    }
  } catch (err) {
    console.warn('[ContentModeration] AI moderation check skipped:', err?.message || err);
  }

  return { isInappropriate: false, message: '' };
};
