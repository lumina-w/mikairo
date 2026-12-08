import { describe, expect, it } from 'vitest';
import { parseDecimal } from '@/shared/lib/decimal';

describe('parseDecimal', () => {
  it('reads the locale separators', () => {
    expect(parseDecimal('1,5', 'es')).toBe(1.5);
    expect(parseDecimal('1.020,25', 'es')).toBe(1020.25);
    expect(parseDecimal('1.5', 'en')).toBe(1.5);
    expect(parseDecimal('1,020.5', 'en')).toBe(1020.5);
    expect(parseDecimal('', 'es')).toBeNull();
    expect(parseDecimal('abc', 'en')).toBeNull();
  });
});
