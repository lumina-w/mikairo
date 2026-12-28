import type { components } from '@/shared/api/schema.gen';
import {
  addDaysLocal,
  isoWeekday,
  type LocalDate,
  type WeekStartDay,
  weekStartFor,
} from '@/shared/lib/dates';

type Schemas = components['schemas'];
export type SavingsPlan = Schemas['SavingsPlan'];
export type SavingsPlanRow = Schemas['SavingsPlanSync'];
export type Currency = Schemas['Currency'];

/**
 * The arithmetic of a savings plan (flow 24, R36), as `api/plans/savings.py` has it: the device
 * needs it to show a contribution at once and to read a plan without a connection.
 */
export type Terms = Pick<
  SavingsPlanRow,
  'day' | 'deadline' | 'first_day' | 'frequency' | 'starting_amount' | 'total'
>;
export type Figures = Omit<SavingsPlan, keyof SavingsPlanRow>;
export interface Movement {
  amount: number;
  local_date: LocalDate;
}

/** What contributions round up to: 1,000 COP, stored in pesos, and 1 USD, in cents. */
const ROUND_TO: Record<Currency, number> = { cop: 1000, usd: 100 };
const MIN_CLOSED = 2;
const MAX_PROJECTED = 520;

interface Period {
  start: LocalDate;
  end: LocalDate;
  due: LocalDate;
}

const later = (a: LocalDate, b: LocalDate) => (a > b ? a : b);
const sooner = (a: LocalDate, b: LocalDate) => (a < b ? a : b);
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const roundUp = (amount: number, parts: number, unit: number) =>
  Math.ceil(amount / (parts * unit)) * unit;

function monthEnd(day: LocalDate): LocalDate {
  const [year = 0, month = 1] = day.split('-').map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${day.slice(0, 8)}${String(last).padStart(2, '0')}`;
}

function periodFrom(terms: Terms, weekStartDay: WeekStartDay, day: LocalDate): Period {
  if (terms.frequency === 'monthly') {
    const end = monthEnd(day);
    const due = `${day.slice(0, 8)}${String(Math.min(terms.day, Number(end.slice(8)))).padStart(2, '0')}`;
    return { start: day, end, due: later(due, day) };
  }
  const start = weekStartFor(day, weekStartDay);
  const due = addDaysLocal(start, (terms.day - isoWeekday(start) + 7) % 7);
  return {
    start: day,
    end: addDaysLocal(start, terms.frequency === 'biweekly' ? 13 : 6),
    due: later(due, day),
  };
}

/** Every period from the first day on, past the deadline too: a projection goes there. */
function* periods(terms: Terms, weekStartDay: WeekStartDay): Generator<Period> {
  let day = terms.first_day;
  for (;;) {
    const period = periodFrom(terms, weekStartDay, day);
    yield period;
    day = addDaysLocal(period.end, 1);
  }
}

function planned(terms: Terms, weekStartDay: WeekStartDay): Period[] {
  const found: Period[] = [];
  for (const period of periods(terms, weekStartDay)) {
    if (period.start > terms.deadline) break;
    found.push(period);
  }
  return found;
}

/** Where a plan is today: its periods, the current one and how many have closed. */
function placeOf(terms: Terms, weekStartDay: WeekStartDay, today: LocalDate) {
  const spans = planned(terms, weekStartDay);
  const over = today > terms.deadline;
  const index = spans.filter((period) => period.end < today).length;
  return {
    count: spans.length,
    closed: over ? spans.length : index,
    current: over ? undefined : spans[index],
    left: over ? 0 : spans.length - index,
  };
}
type Place = ReturnType<typeof placeOf>;

/** What follows from the amounts of today: what is missing, what comes next and how it goes. */
function settle(
  terms: Terms,
  unit: number,
  place: Place,
  today: LocalDate,
  { saved, contribution, contributed }: Pick<Figures, 'contributed' | 'contribution' | 'saved'>,
) {
  const missing = Math.max(terms.total - saved, 0);
  const pending = Math.min(Math.max(contribution - contributed, 0), missing);
  const rest = missing - pending;
  const step = roundUp(terms.total - terms.starting_amount, place.count, unit);
  const low = Math.min(terms.starting_amount + place.closed * step, terms.total);
  const high = place.current ? Math.min(low + step, terms.total) : low;
  const balance = saved < low ? saved - low : Math.max(saved - high, 0);
  let state: SavingsPlan['state'] = 'on_time';
  if (missing === 0) state = 'complete';
  else if (today > terms.deadline) state = 'overdue';
  else if (today < terms.first_day) state = 'not_started';
  else if (balance !== 0) state = balance > 0 ? 'ahead' : 'behind';
  return {
    saved,
    missing,
    contribution,
    contributed,
    pending,
    next_contribution: place.left > 1 ? Math.min(roundUp(rest, place.left - 1, unit), rest) : 0,
    balance,
    state,
  };
}

export function figuresOf(
  terms: Terms,
  currency: Currency,
  weekStartDay: WeekStartDay,
  movements: readonly Movement[],
  today: LocalDate,
): Figures {
  const unit = ROUND_TO[currency];
  const place = placeOf(terms, weekStartDay, today);
  const { current } = place;
  const saved = terms.starting_amount + sum(movements.map((row) => row.amount));
  const inPeriod = current
    ? movements.filter((row) => row.local_date >= current.start).map((row) => row.amount)
    : [];
  const base = saved - sum(inPeriod);
  const short = Math.max(terms.total - base, 0);
  const contributed = sum(inPeriod.filter((amount) => amount > 0));
  const figures = settle(terms, unit, place, today, {
    saved,
    contribution: current ? Math.min(roundUp(short, place.left, unit), short) : 0,
    contributed,
  });
  return {
    ...figures,
    due_on: current ? sooner(current.due, terms.deadline) : null,
    periods_left: place.left,
    projected_on: projectedOn(
      terms,
      weekStartDay,
      today,
      figures.missing,
      base - terms.starting_amount,
      place.closed,
      contributed > 0,
    ),
  };
}

/** When it would be complete at the average of the closed periods, once there are two. */
function projectedOn(
  terms: Terms,
  weekStartDay: WeekStartDay,
  today: LocalDate,
  missing: number,
  putAside: number,
  closed: number,
  hasCurrent: boolean,
): LocalDate | null {
  if (closed < MIN_CLOSED || missing === 0 || putAside <= 0) return null;
  let needed = Math.ceil((missing * closed) / putAside) + (hasCurrent ? 1 : 0);
  if (needed > MAX_PROJECTED) return null;
  for (const period of periods(terms, weekStartDay)) {
    if (period.end < today) continue;
    needed -= 1;
    if (needed === 0) return later(period.due, today);
  }
  return null;
}

/**
 * The plan with a movement put on it, or taken off with `sign` -1, before the server answers. Its
 * contribution of the period and its projection wait for the next read.
 */
export function withMovement<P extends SavingsPlan>(
  plan: P,
  currency: Currency,
  weekStartDay: WeekStartDay,
  { amount, local_date }: Movement,
  today: LocalDate,
  sign: 1 | -1 = 1,
): P {
  const place = placeOf(plan, weekStartDay, today);
  const counts = amount > 0 && place.current && local_date >= place.current.start;
  return {
    ...plan,
    ...settle(plan, ROUND_TO[currency], place, today, {
      saved: plan.saved + sign * amount,
      contribution: plan.contribution,
      contributed: plan.contributed + (counts ? sign * amount : 0),
    }),
  };
}

/** What the plan would have at the end of a day, following it from now on. */
export function expectedOn(
  terms: Terms,
  now: Pick<Figures, 'due_on' | 'next_contribution' | 'pending' | 'saved'>,
  weekStartDay: WeekStartDay,
  day: LocalDate,
  today: LocalDate,
): number {
  if (now.due_on === null) return now.saved;
  const due = planned(terms, weekStartDay)
    .filter((period) => period.end >= today)
    .map((period) => sooner(period.due, terms.deadline))
    .filter((date) => date <= day).length;
  const value =
    now.saved + (due > 0 ? now.pending : 0) + Math.max(due - 1, 0) * now.next_contribution;
  return Math.min(value, Math.max(terms.total, now.saved));
}
