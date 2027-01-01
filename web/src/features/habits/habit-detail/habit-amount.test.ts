import { describe, expect, it } from 'vitest';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { i18n } from '@/shared/i18n/i18n';

describe('an amount as the person reads it', () => {
  it.each([
    ['es', 'times', 1, '1 vez'],
    ['es', 'times', 0, '0 veces'],
    ['es', 'times', 2, '2 veces'],
    ['es', 'pages', 1, '1 pág.'],
    ['es', 'minutes', 1, '1 min'],
    ['en', 'times', 1, '1 time'],
    ['en', 'words', 2, '2 words'],
    ['en', 'grams', 1, '1 g'],
  ] as const)('in %s, %s of %i', (language, unit, value, text) => {
    expect(amountText(value, unit, null, i18n.getFixedT(language), language)).toBe(text);
  });
});
