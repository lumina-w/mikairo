import { describe, expect, it } from 'vitest';
import { deepMerge } from '@/shared/lib/deep-merge';
import enAuthExtra from './extra/en/auth.json';
import enHabitFormExtra from './extra/en/habitForm.json';
import enSettingsExtra from './extra/en/settings.json';
import esAuthExtra from './extra/es/auth.json';
import esHabitFormExtra from './extra/es/habitForm.json';
import esSettingsExtra from './extra/es/settings.json';
import enSettings from './locales/en/settings.json';
import esSettings from './locales/es/settings.json';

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
