import type { BusinessType } from './enums';

/** Which word the screens use for the center: "box" for CrossFit, "gimnasio" for the rest. */
export const VOCABULARIES = ['box', 'gym'] as const;
export type Vocabulary = (typeof VOCABULARIES)[number];

export function vocabularyFor(businessType: BusinessType): Vocabulary {
  return businessType === 'functional_box' ? 'box' : 'gym';
}

/**
 * Whether a new center starts with WOD, timer and marks. Only CrossFit and functional
 * boxes program a WOD; the owner can still turn it on or off in Ajustes.
 */
export function workoutsEnabledByDefault(businessType: BusinessType): boolean {
  return businessType === 'functional_box';
}

/**
 * Whether a new center starts with exercise progress (decision 0020): gyms and
 * combat gyms follow lifts, skills and tests instead of WOD marks.
 */
export function progressEnabledByDefault(businessType: BusinessType): boolean {
  return businessType === 'gym' || businessType === 'combat_gym';
}
