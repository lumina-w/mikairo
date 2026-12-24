import { describe, expect, it } from 'vitest';
import { parseRecurrence, weekdayName } from '@/shared/lib/recurrence';

describe('parseRecurrence', () => {
  it('reads a weekly rule with its days in week order', () => {
    expect(parseRecurrence('RRULE:FREQ=WEEKLY;BYDAY=FR,MO,WE')).toEqual({
      frequency: 'WEEKLY',
      interval: 1,
      weekdays: [1, 3, 5],
    });
  });

  it('reads the interval and ignores the other lines', () => {
    expect(parseRecurrence('EXDATE:20261201\nRRULE:FREQ=DAILY;INTERVAL=2')).toEqual({
      frequency: 'DAILY',
      interval: 2,
      weekdays: [],
    });
  });

  it('returns null for a single event or a rule it cannot describe', () => {
    expect(parseRecurrence(null)).toBeNull();
    expect(parseRecurrence('RRULE:FREQ=HOURLY')).toBeNull();
    expect(parseRecurrence('RRULE:FREQ=DAILY;INTERVAL=0')).toBeNull();
  });
});

describe('weekdayName', () => {
  it('names ISO weekdays', () => {
    expect(weekdayName(1, 'en')).toBe('Mon');
    expect(weekdayName(7, 'en')).toBe('Sun');
  });
});
