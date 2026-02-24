import { en } from './en.js';
import type { Translations } from './en.js';
import { es } from './es.js';
import { RULES_ES } from './rules-es.js';

export type SupportedLanguage = 'en' | 'es';

const translations: Record<SupportedLanguage, Translations> = { en, es };

export function getTranslations(lang: SupportedLanguage): Translations {
  return translations[lang] ?? translations.en;
}

type RuleTranslation = { title: string; description: string; suggestion: string };
const ruleTranslations: Record<string, Record<string, RuleTranslation>> = {
  es: RULES_ES,
};

/**
 * Translate a static rule's title/description/suggestion.
 * Returns null if no translation exists (keeps English).
 */
export function getRuleTranslation(lang: string, ruleId: string): RuleTranslation | null {
  if (lang === 'en' || !lang) return null;
  return ruleTranslations[lang]?.[ruleId] ?? null;
}

export type { Translations };
