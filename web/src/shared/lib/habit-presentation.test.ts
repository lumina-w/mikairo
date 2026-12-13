import { describe, expect, it } from 'vitest';
import { checkinLabel, quickAddsOf, showsInToday } from '@/shared/lib/habit-presentation';

describe('habit presentation fields', () => {
  it('names each check-in by its label, or by its number when the label is missing', () => {
    const labels = ['Mañana', '  ', 'Noche'];
    expect(checkinLabel(labels, 0)).toBe('Mañana');
    expect(checkinLabel(labels, 1)).toBe('2');
    expect(checkinLabel(labels, 2)).toBe('Noche');
    expect(checkinLabel(labels, 3)).toBe('4');
    expect(checkinLabel(null, 0)).toBe('1');
  });

  it('offers quick adds on positive habits only, smallest first', () => {
    expect(quickAddsOf('positive', [0.5, 0.25])).toEqual([0.25, 0.5]);
    expect(quickAddsOf('positive', [])).toBeUndefined();
    expect(quickAddsOf('positive', null)).toBeUndefined();
    expect(quickAddsOf('negative', [1])).toBeUndefined();
  });

  it('R8: an archived habit never shows in Today', () => {
    expect(showsInToday({ status: 'active' })).toBe(true);
    expect(showsInToday({ status: 'archived' })).toBe(false);
  });
});
