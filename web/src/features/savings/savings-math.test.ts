import { describe, expect, it } from 'vitest';
import {
  expectedOn,
  figuresOf,
  type Movement,
  type SavingsPlan,
  type Terms,
  withMovement,
} from '@/features/savings/savings-math';

// The same cases as `api/plans/tests/test_savings.py`: both sides must say the same.
const guitar: Terms = {
  total: 2_400_000,
  starting_amount: 0,
  frequency: 'monthly',
  day: 15,
  first_day: '2027-01-01',
  deadline: '2027-12-31',
};
const on = (today: string, movements: Movement[] = [], terms: Terms = guitar) =>
  figuresOf(terms, 'cop', 0, movements, today);
const put = (local_date: string, amount: number): Movement => ({ local_date, amount });

describe('the arithmetic of a savings plan (R36)', () => {
  it('asks what the example of the flow asks', () => {
    expect(on('2027-01-03').contribution).toBe(200_000);
    expect(on('2027-02-01').contribution).toBe(219_000);
    expect(on('2027-02-01', [put('2027-01-20', 500_000)]).contribution).toBe(173_000);
  });

  it('keeps the contribution of the period and changes the next one', () => {
    expect(on('2027-01-20', [put('2027-01-20', 500_000)])).toMatchObject({
      contribution: 200_000,
      pending: 0,
      next_contribution: 173_000,
      balance: 300_000,
      state: 'ahead',
    });
  });

  it('is behind only once a period closed', () => {
    expect(on('2027-01-31').state).toBe('on_time');
    expect(on('2027-02-01')).toMatchObject({ state: 'behind', balance: -200_000 });
  });

  it('completes, passes its date and waits to start', () => {
    expect(on('2027-03-03', [put('2027-02-02', 2_400_000)])).toMatchObject({
      state: 'complete',
      pending: 0,
      projected_on: null,
    });
    const short = { ...guitar, deadline: '2027-03-10' };
    expect(on('2027-03-11', [], short)).toMatchObject({
      state: 'overdue',
      periods_left: 0,
      due_on: null,
    });
    expect(on('2026-12-28')).toMatchObject({ state: 'not_started', due_on: '2027-01-15' });
  });

  it('uses the last day of a shorter month and never passes the deadline', () => {
    expect(on('2027-02-03', [], { ...guitar, day: 31 }).due_on).toBe('2027-02-28');
    const early = { ...guitar, day: 30, deadline: '2027-12-15' };
    expect(on('2027-12-01', [], early).due_on).toBe('2027-12-15');
  });

  it('counts weeks and pairs of weeks from the first one', () => {
    const weekly: Terms = { ...guitar, frequency: 'weekly', day: 5, first_day: '2027-01-06' };
    expect(on('2027-01-12', [], weekly).due_on).toBe('2027-01-15');
    const pairs: Terms = { ...weekly, frequency: 'biweekly' };
    expect(on('2027-01-17', [], pairs).due_on).toBe('2027-01-08');
    expect(on('2027-01-18', [], pairs).due_on).toBe('2027-01-22');
  });

  it('projects after two closed periods, and never without savings', () => {
    const once = [put('2027-01-16', 200_000)];
    expect(on('2027-02-02', once).projected_on).toBeNull();
    expect(on('2027-03-02', once).projected_on).toBe('2028-12-15');
    expect(on('2027-05-02').projected_on).toBeNull();
    const each = [1, 2, 3].map((month) => put(`2027-0${month}-16`, 200_000));
    expect(on('2027-03-20', each).projected_on).toBe('2027-12-15');
  });

  it('says what each checkpoint would have', () => {
    const today = '2027-01-03';
    expect(expectedOn(guitar, on(today), 0, '2027-03-31', today)).toBe(600_000);
    expect(expectedOn(guitar, on(today), 0, '2027-12-31', today)).toBe(2_400_000);
  });

  it('puts a movement on what the server said, and takes it off again', () => {
    const today = '2027-01-20';
    const plan = { ...guitar, ...on(today) } as SavingsPlan;
    const added = withMovement(plan, 'cop', 0, put(today, 150_000), today);
    expect(added).toMatchObject(on(today, [put(today, 150_000)]));
    expect(withMovement(added, 'cop', 0, put(today, 150_000), today, -1)).toEqual(plan);
    const taken = withMovement(added, 'cop', 0, put(today, -50_000), today);
    expect(taken).toMatchObject({ saved: 100_000, contributed: 150_000, pending: 50_000 });
  });
});
