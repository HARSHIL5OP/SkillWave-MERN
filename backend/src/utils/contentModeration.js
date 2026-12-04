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

export const MODERATION_ERROR_MESSAGE =
  'Inappropriate, vulgar, sexually explicit, or violent/threatening content is not allowed on SkillWave. Please keep all content respectful and educational.';

/**
 * Checks whether any provided text contains vulgar, explicit, or abusive terms.
 * @param {string | string[]} input Text or list of text fields to inspect.
 * @returns {{ isInappropriate: boolean, message: string }}
 */
export const checkContentModeration = (input) => {
  const texts = (Array.isArray(input) ? input : [input])
    .map((item) => String(item || '').trim())
    .filter(Boolean);

  for (const text of texts) {
    if (EXPLICIT_PATTERNS.some((pattern) => pattern.test(text))) {
      return {
        isInappropriate: true,
        message: MODERATION_ERROR_MESSAGE,
      };
    }
  }

  return { isInappropriate: false, message: '' };
};
