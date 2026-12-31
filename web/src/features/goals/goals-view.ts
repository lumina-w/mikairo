import { type GoalHorizon, periodStartOf, shiftPeriod } from '@/features/goals/goal-periods';
import { isLocalDate, type LocalDate, type WeekRule } from '@/shared/lib/dates';

/** The tabs of Goals: the goals of a week, those of a month with its weeks, and the closed ones. */
export const GOAL_TABS = ['week', 'month', 'past'] as const;
export type GoalTab = (typeof GOAL_TABS)[number];

const isGoalTab = (value: string | null): value is GoalTab =>
  GOAL_TABS.some((tab) => tab === value);

/** The horizon the tab steps through; the history has no period and creates for the month. */
export const horizonOf = (tab: GoalTab) => (tab === 'week' ? 'weekly' : 'monthly');

const VIEW_KEY = 'kairo.goalsView';

/** The tab Goals was last seen in on this device; the month until one is chosen. */
function storedGoalTab(): GoalTab {
  try {
    const stored = localStorage.getItem(VIEW_KEY);
    return isGoalTab(stored) ? stored : 'month';
  } catch {
    return 'month';
  }
}

export function rememberGoalTab(tab: GoalTab): void {
  try {
    localStorage.setItem(VIEW_KEY, tab);
  } catch {
    /* Storage unavailable: the tab lasts while the page is open. */
  }
}

function tabOf(params: URLSearchParams): GoalTab {
  const view = params.get('view');
  if (isGoalTab(view)) return view;
  // Archived was a tab of its own before the history.
  if (view === 'archived') return 'past';
  if (params.has('horizon')) return params.get('horizon') === 'weekly' ? 'week' : 'month';
  // The month holds the goals of a place, or of the old tabs, of both horizons.
  const both = params.has('area') || params.has('category') || view === 'next' || view === 'now';
  return both ? 'month' : storedGoalTab();
}

/**
 * The tab and the first day of the period an address of Goals shows. `?view=now`, `next` and
 * `archived` are the addresses of the tabs it had before; a period after the next one shows the
 * next one, the last that can be planned (flow 13, decision 1).
 */
export function goalsViewOf(
  params: URLSearchParams,
  today: LocalDate,
  weekRule: WeekRule,
): { tab: GoalTab; start: LocalDate } {
  const tab = tabOf(params);
  const horizon = horizonOf(tab);
  const current = periodStartOf(horizon, today, weekRule);
  const next = shiftPeriod(horizon, current, 1, weekRule);
  const asked = params.get('period_start');
  if (asked && isLocalDate(asked)) {
    const start = periodStartOf(horizon, asked, weekRule);
    return { tab, start: start > next ? next : start };
  }
  return { tab, start: params.get('view') === 'next' ? next : current };
}

/** The address of the goals of a period. */
export const goalsPath = (horizon: GoalHorizon, start: LocalDate) =>
  `/goals?view=${horizon === 'weekly' ? 'week' : 'month'}&period_start=${start}`;

/** Whether a view of Goals holds the goals of a period; a week is of the month it starts in. */
export function viewHolds(
  { tab, start }: { tab: GoalTab; start: LocalDate },
  horizon: GoalHorizon,
  periodStart: LocalDate,
): boolean {
  if (tab === 'month')
    return horizon !== 'quarterly' && periodStart.slice(0, 7) === start.slice(0, 7);
  return tab === 'week' && horizon === 'weekly' && periodStart === start;
}
