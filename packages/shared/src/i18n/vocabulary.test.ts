import { afterEach, describe, expect, it } from 'vitest';
import esPY from '../../i18n/es-PY.json';
import type { Messages } from './translate';
import { VOCABULARY_OVERRIDES, setVocabulary, t } from './index';

function leafKeys(messages: Messages, prefix = ''): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : leafKeys(value, `${prefix}${key}.`),
  );
}

function leaf(messages: Messages, key: string): string | Messages | undefined {
  let node: string | Messages | undefined = messages;
  for (const segment of key.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined;
    node = node[segment];
  }
  return node;
}

const PLACEHOLDER = /\{\w+\}/g;

describe('vocabulary overrides', () => {
  afterEach(() => setVocabulary('box'));

  const gym = VOCABULARY_OVERRIDES.gym ?? {};

  it.each(leafKeys(gym))('%s overrides an existing text with the same placeholders', (key) => {
    const base = leaf(esPY, key);
    expect(typeof base).toBe('string');
    const override = leaf(gym, key) as string;
    expect(override.match(PLACEHOLDER) ?? []).toEqual((base as string).match(PLACEHOLDER) ?? []);
    expect(override).not.toMatch(/\bbox(es)?\b/i);
  });

  it('switches the words once the vocabulary changes', () => {
    expect(t('admin.settings.title')).toBe('Ajustes del box');
    setVocabulary('gym');
    expect(t('admin.settings.title')).toBe('Ajustes del gimnasio');
    // Texts that do not mention the center stay the same.
    expect(t('common.close')).toBe(esPY.common.close);
  });
});
