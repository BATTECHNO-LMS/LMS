import { translateText } from '../../utils/i18n.js';
import { TRAINING_UI_EN, TRAINING_UI_EN_PATTERNS } from './trainingUiEn.js';
import { TRAINING_MESSAGES_EN, TRAINING_MESSAGES_EN_PATTERNS } from './trainingMessagesEn.js';
import { TRAINING_SECURITY_EN, TRAINING_SECURITY_EN_PATTERNS } from './trainingSecurityEn.js';

const ARABIC = /[\u0600-\u06FF]/;
const DICTIONARY = { ...TRAINING_SECURITY_EN, ...TRAINING_MESSAGES_EN, ...TRAINING_UI_EN };
const PATTERNS = [...TRAINING_MESSAGES_EN_PATTERNS, ...TRAINING_UI_EN_PATTERNS, ...TRAINING_SECURITY_EN_PATTERNS];

function lookup(text, depth = 0) {
  if (Object.prototype.hasOwnProperty.call(DICTIONARY, text)) return DICTIONARY[text];
  const shared = translateText(text, 'en');
  if (shared !== text) return shared;
  for (const [pattern, replacement] of PATTERNS) {
    const match = pattern.exec(text);
    if (!match) continue;
    return replacement.replace(/\$(\d)/g, (_, index) => {
      const value = match[Number(index)] ?? '';
      if (depth > 1 || !ARABIC.test(value)) return value;
      return lookup(value.trim(), depth + 1) ?? value;
    });
  }
  return null;
}

/** Translate one rendered UI string to English, preserving surrounding whitespace. */
export function translateTrainingText(value) {
  if (typeof value !== 'string' || !ARABIC.test(value)) return value;
  const trimmed = value.trim();
  const normalized = trimmed.replace(/\s+/g, ' ');
  const translated = lookup(trimmed) ?? (normalized !== trimmed ? lookup(normalized) : null);
  if (translated == null) return value;
  const start = value.indexOf(trimmed);
  return value.slice(0, start) + translated + value.slice(start + trimmed.length);
}
