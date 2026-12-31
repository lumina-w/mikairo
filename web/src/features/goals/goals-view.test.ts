import { afterEach, describe, expect, it } from 'vitest';
import { goalsPath, goalsViewOf, rememberGoalTab, viewHolds } from '@/features/goals/goals-view';

/** A Thursday, in the week that starts on Monday the 28th. */
const TODAY = '2026-12-31';
const viewOf = (search: string) => goalsViewOf(new URLSearchParams(search), TODAY, 0);

afterEach(() => localStorage.removeItem('kairo.goalsView'));

describe('what an address of Goals shows', () => {
  it('opens on the month, then on the last tab used on the device', () => {
    expect(viewOf('')).toEqual({ tab: 'month', start: '2026-12-01' });
    rememberGoalTab('week');
    expect(viewOf('')).toEqual({ tab: 'week', start: '2026-12-28' });
    expect(viewOf('area=health').tab).toBe('month');
    expect(viewOf('area=health&horizon=weekly').tab).toBe('week');
  });

  it('keeps the addresses of the tabs it had before', () => {
    rememberGoalTab('week');
    expect(viewOf('view=now')).toEqual({ tab: 'month', start: '2026-12-01' });
    expect(viewOf('view=next')).toEqual({ tab: 'month', start: '2027-01-01' });
    expect(viewOf('view=next&horizon=weekly')).toEqual({ tab: 'week', start: '2027-01-04' });
    expect(viewOf('view=past').tab).toBe('past');
    expect(viewOf('view=archived').tab).toBe('past');
    expect(viewOf('horizon=monthly').tab).toBe('month');
  });

  it('takes any day of a period, up to the next one', () => {
    expect(viewOf('view=month&period_start=2026-03-15').start).toBe('2026-03-01');
    expect(viewOf('view=week&period_start=2026-12-23').start).toBe('2026-12-21');
    expect(viewOf('view=month&period_start=2027-06-01').start).toBe('2027-01-01');
    expect(viewOf('view=month&period_start=nothing').start).toBe('2026-12-01');
  });

  it('leads to the view that holds the goals of a period', () => {
    const [, search = ''] = goalsPath('weekly', '2027-01-04').split('?');
    expect(viewHolds(viewOf(search), 'weekly', '2027-01-04')).toBe(true);
    expect(viewHolds(viewOf('view=month'), 'weekly', '2026-12-28')).toBe(true);
    expect(viewHolds(viewOf('view=month'), 'weekly', '2027-01-04')).toBe(false);
    expect(viewHolds(viewOf('view=week'), 'monthly', '2026-12-01')).toBe(false);
  });
});
