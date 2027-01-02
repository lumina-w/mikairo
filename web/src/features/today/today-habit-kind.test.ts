import { beforeAll, describe, expect, it } from 'vitest';
import { kindOf, measureOf } from '@/features/today/today-habit-kind';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';
import { i18n, initI18n } from '@/shared/i18n/i18n';

const habit = { link_type: 'free', serving: null, unit: 'pages' } as const;

describe('measureOf (flow 08)', () => {
  it.each([
    ['yesNo', { unit: 'yes_no' }],
    ['amount', {}],
    ['severalTimes', { serving: 250 }],
    ['time', { unit: 'minutes' }],
    ['time', { unit: 'minutes', serving: 250 }],
    ['calendar', { unit: 'minutes', link_type: 'calendar' }],
  ] as const)('is %s for %o', (measure, over) => {
    expect(measureOf({ ...habit, ...over })).toBe(measure);
  });
});

describe('kindOf (R14)', () => {
  const summary = example<components['schemas']['Today']>('getToday').habits[0]!.habit;
  const calendar = { ...summary, link_type: 'calendar', frequency: 'daily' } as const;

  beforeAll(async () => {
    await initI18n();
    await i18n.loadNamespaces(['today', 'habitForm']);
  });

  it.each([
    ['es', 'Según su evento', 'Diaria'],
    ['en', 'By its event', 'Daily'],
  ])('says a habit goes by its event once it follows its calendar (%s)', async (lng, text, own) => {
    await i18n.changeLanguage(lng);
    expect(kindOf({ ...calendar, follows_calendar: true }, i18n.t).frequency).toBe(text);
    expect(kindOf({ ...calendar, follows_calendar: false }, i18n.t).frequency).toBe(own);
  });
});
