import esPY from '../../i18n/es-PY.json';
import esPYGym from '../../i18n/es-PY.gym.json';
import type { Vocabulary } from '../domain/business-type';
import { createTranslator, type Messages } from './translate';

export { createTranslator } from './translate';
export type { MessageKey, Messages, TranslationParams } from './translate';

export type TranslationKey = Parameters<typeof t>[0];

/** Texts that change when the center is a gym and not a box; everything else is shared. */
export const VOCABULARY_OVERRIDES: Record<Vocabulary, Messages | null> = {
  box: null,
  gym: esPYGym,
};

let activeVocabulary: Vocabulary = 'box';

/** Set once the signed-in box loads; screens rendered after that use its words. */
export function setVocabulary(vocabulary: Vocabulary) {
  activeVocabulary = vocabulary;
}

export function currentVocabulary(): Vocabulary {
  return activeVocabulary;
}

export const t = createTranslator(esPY, () => VOCABULARY_OVERRIDES[activeVocabulary]);

type ApiErrorKey = keyof typeof esPY.errors;

/** Text for an API `{ error: code }`; unknown codes fall back to a generic message. */
export function translateApiError(code: string): string {
  const key: ApiErrorKey = code in esPY.errors ? (code as ApiErrorKey) : 'internal_error';
  return t(`errors.${key}`);
}

type AccessReasonKey = keyof typeof esPY.admin.access.reasons;

/** Why a door refused someone (a check-in denial or a device code); unknown ones say "Rechazado". */
export function translateAccessReason(reason: string | null): string {
  if (reason && reason in esPY.admin.access.reasons) {
    return t(`admin.access.reasons.${reason as AccessReasonKey}`);
  }
  return t('admin.access.denied');
}

type ActivityKey = keyof typeof esPY.platform.activity;

/** Label for an audit action such as `box.suspended`; new actions get a generic one. */
export function translateAuditAction(action: string): string {
  const key = action.replace('.', '_');
  if (key in esPY.platform.activity) return t(`platform.activity.${key as ActivityKey}`);
  return t('platform.activity.other', { action });
}
