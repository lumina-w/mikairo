import { describe, expect, it } from 'vitest';
import { deepMerge } from '@/shared/lib/deep-merge';
import enAuthExtra from '@/shared/i18n/extra/en/auth.json';
import enHabitFormExtra from '@/shared/i18n/extra/en/habitForm.json';
import enSettingsExtra from '@/shared/i18n/extra/en/settings.json';
import esAuthExtra from '@/shared/i18n/extra/es/auth.json';
import esHabitFormExtra from '@/shared/i18n/extra/es/habitForm.json';
import esSettingsExtra from '@/shared/i18n/extra/es/settings.json';
import enSettings from '@/shared/i18n/locales/en/settings.json';
import esSettings from '@/shared/i18n/locales/es/settings.json';

/** App copy that states a business rule must say what the rule says (owner review of 10-11-2026). */
describe('copy that states a rule', () => {
  it('R6: measure and frequency changes apply from the next period', () => {
    expect(esHabitFormExtra.changesFrom).toContain('desde el próximo periodo');
    expect(enHabitFormExtra.changesFrom).toContain('from the next period');
  });

  it('R14: disconnecting the calendar breaks the links, the habits do not become free', () => {
    const merged = (base: object, extra: object) =>
      (deepMerge({ ...base }, { ...extra }) as { calendar: { disconnectHelp: string } }).calendar
        .disconnectHelp;
    const es = merged(esSettings, esSettingsExtra);
    const en = merged(enSettings, enSettingsExtra);
    expect(es).toContain('pierden su bloque');
    expect(es).not.toContain('libres');
    expect(en).toContain('lose their block');
    expect(en).not.toContain('free');
  });

  it('the signup help points to the consent switch that Settings has', () => {
    expect(esAuthExtra.register.sensitiveHelp).toContain('Ajustes');
    expect(enAuthExtra.register.sensitiveHelp).toContain('Settings');
    expect(esSettingsExtra.privacy.sensitiveTitle).toBe('Datos sensibles');
    expect(enSettingsExtra.privacy.sensitiveTitle).toBe('Sensitive data');
  });
});
