import { describe, expect, it } from 'vitest';
import {
  capitalizeFirst,
  clamp,
  formatNumber,
  formatPercent,
  splitMinutes,
  sumDecimal,
  unitSymbolKey,
} from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
import { deepMerge } from '@/shared/lib/deep-merge';

describe('number formatting', () => {
  it('follows the locale separators of the design', () => {
    expect(formatNumber(1.5, 'es')).toBe('1,5');
    expect(formatNumber(1.5, 'en')).toBe('1.5');
    expect(formatNumber(1020, 'en')).toBe('1,020');
    expect(formatPercent(0.43, 'en')).toBe('43%');
    expect(formatPercent(0.43, 'es')).toMatch(/^43\s%$/);
  });

  it('sums decimals without float drift', () => {
    expect(sumDecimal([0.1, 0.2])).toBe(0.3);
    expect(sumDecimal([0.25, 0.25, 0.25, 0.25, 0.5])).toBe(1.5);
    expect(sumDecimal([])).toBe(0);
  });

  it('maps contract units to symbols', () => {
    expect(unitSymbolKey.milliliters).toBe('ml');
    expect(unitSymbolKey.yes_no).toBeNull();
  });

  it('capitalizes only the first letter', () => {
    expect(capitalizeFirst('noviembre de 2026', 'es')).toBe('Noviembre de 2026');
  });

  it('clamps and splits minutes', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(splitMinutes(130)).toEqual({ hours: 2, minutes: 10 });
    expect(splitMinutes(-4)).toEqual({ hours: 0, minutes: 0 });
  });
});

describe('helpers', () => {
  it('joins class names', () => {
    expect(cn('a', false, 'b', null, undefined, 'c')).toBe('a b c');
  });

  it('merges nested objects', () => {
    expect(deepMerge({ a: { b: 1, c: 2 }, d: [1] }, { a: { c: 3 }, d: [2] })).toEqual({
      a: { b: 1, c: 3 },
      d: [2],
    });
  });
});

describe('safeNext', () => {
  it('keeps same-origin paths only', async () => {
    const { safeNext } = await import('@/shared/lib/safe-next');
    expect(safeNext('/week')).toBe('/week');
    expect(safeNext('//evil.example')).toBe('/today');
    expect(safeNext('/\\evil.example')).toBe('/today');
    expect(safeNext('https://evil.example')).toBe('/today');
    expect(safeNext(null, '/welcome/preferences')).toBe('/welcome/preferences');
  });
});
