import { describe, expect, it } from 'vitest';
import { overlappingTitles } from '@/shared/lib/block-overlaps';

const block = (title: string, from: string, to: string, is_all_day = false) => ({
  title,
  start_at: `2026-11-09T${from}:00Z`,
  end_at: `2026-11-09T${to}:00Z`,
  is_all_day,
});

describe('overlappingTitles', () => {
  it('names the other block on both sides of a partial overlap', () => {
    const deep = block('Deep work', '09:00', '11:00');
    const call = block('Call', '10:30', '11:30');
    expect(overlappingTitles(deep, [deep, call])).toEqual(['Call']);
    expect(overlappingTitles(call, [deep, call])).toEqual(['Deep work']);
  });

  it('does not count a block that ends when the next one starts', () => {
    const first = block('First', '09:00', '10:00');
    const second = block('Second', '10:00', '11:00');
    expect(overlappingTitles(first, [first, second])).toEqual([]);
    expect(overlappingTitles(second, [first, second])).toEqual([]);
  });

  it('names every overlap by start, a repeated title once', () => {
    const long = block('Long', '08:00', '12:00');
    const blocks = [
      block('Late', '11:00', '13:00'),
      long,
      block('Early', '07:00', '08:30'),
      block('Early', '09:00', '09:30'),
      block('Apart', '14:00', '15:00'),
    ];
    expect(overlappingTitles(long, blocks)).toEqual(['Early', 'Late']);
  });

  it('counts two different blocks with the same hours and title', () => {
    const one = block('Reading', '09:00', '10:00');
    const other = block('Reading', '09:00', '10:00');
    expect(overlappingTitles(one, [one, other])).toEqual(['Reading']);
  });

  it('ignores all-day events and events with no length', () => {
    const work = block('Work', '09:00', '11:00');
    const holiday = block('Holiday', '00:00', '23:59', true);
    const mark = block('Mark', '10:00', '10:00');
    const blocks = [work, holiday, mark];
    for (const item of blocks) expect(overlappingTitles(item, blocks)).toEqual([]);
  });

  it('compares instants, whatever their offset', () => {
    const utc = block('UTC', '14:00', '15:00');
    const bogota = {
      title: 'Bogota',
      start_at: '2026-11-09T09:30:00-05:00',
      end_at: '2026-11-09T10:30:00-05:00',
    };
    expect(overlappingTitles(utc, [utc, bogota])).toEqual(['Bogota']);
  });
});
