import { describe, expect, it } from 'vitest';
import { savedByDay } from '@/features/savings/saved-by-day';

describe('savedByDay', () => {
  it('adds up the plans day by day, with what each one started with', () => {
    expect(
      savedByDay(
        [
          { first_day: '2027-01-01', starting_amount: 100 },
          { first_day: '2027-02-01', starting_amount: 50 },
        ],
        [
          { local_date: '2027-02-10', amount: -30 },
          { local_date: '2027-01-15', amount: 20 },
          { local_date: '2027-02-10', amount: 10 },
        ],
      ),
    ).toEqual([
      { local_date: '2027-01-01', value: 100 },
      { local_date: '2027-01-15', value: 120 },
      { local_date: '2027-02-01', value: 170 },
      { local_date: '2027-02-10', value: 150 },
    ]);
  });
});
