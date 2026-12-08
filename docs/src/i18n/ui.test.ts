import { describe, expect, it } from 'vitest';
import { ui } from '@/i18n/ui';
import { APP_NAME } from '@utils/constants';

describe('site chrome strings', () => {
  it('has the same keys in every language', () => {
    expect(Object.keys(ui('en')).sort()).toEqual(Object.keys(ui('es')).sort());
  });

  it('fills the product name and the dates from the arguments', () => {
    expect(ui('es').siteTitle).toBe(`Guía de ${APP_NAME}`);
    expect(ui('en').reviewed('November 10, 2026')).toBe('Reviewed on November 10, 2026');
    expect(ui('es').pageCount(1)).toBe('1 página');
    expect(ui('en').pageCount(4)).toBe('4 pages');
  });
});
