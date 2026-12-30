import { useState } from 'react';
import { countsAsMet } from '@/features/today/day-progress';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import type { TodayHabit } from '@/features/today/use-today';
import type { LocalDate } from '@/shared/lib/dates';

const ASIDE_KEY = 'kairo.todayAside';

/** What the person chose for each habit of a day: `true` puts it aside, `false` keeps it in place. */
type Choices = Readonly<Record<string, boolean>>;

function storedChoices(day: LocalDate): Choices {
  try {
    const stored = JSON.parse(localStorage.getItem(ASIDE_KEY) ?? 'null') as {
      day?: unknown;
      habits?: unknown;
    } | null;
    if (stored?.day !== day || typeof stored.habits !== 'object' || stored.habits === null)
      return {};
    return Object.fromEntries(
      Object.entries(stored.habits).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
      ),
    );
  } catch {
    return {};
  }
}

/** A habit is put aside by hand from its minimum up; one to quit, once its day is logged. */
export const canGoAside = (item: TodayHabit, when: DayOnScreen) =>
  when === 'today' && countsAsMet(item, false);

/**
 * Whether a habit goes to "Completed today": what the person chose for it, or, with no choice, a
 * habit to build that reached its target. Below its minimum it is always back in its place, and a
 * habit to quit never goes on its own, because its day is not over (flow 08).
 */
export function isAside(item: TodayHabit, when: DayOnScreen, choice: boolean | undefined): boolean {
  if (!canGoAside(item, when)) return false;
  if (choice !== undefined) return choice;
  if (item.habit.kind === 'negative') return false;
  const { day_state: state } = item.today;
  return state === null ? item.period.met_target : state === 'target';
}

/** The habits put aside for the day, remembered on this device until the day changes. */
export function useHabitsAside(day: LocalDate, when: DayOnScreen) {
  const [kept, setKept] = useState(() => ({ day, choices: storedChoices(day) }));
  const current = kept.day === day ? kept : { day, choices: storedChoices(day) };
  if (current !== kept) setKept(current);
  return {
    isAside: (item: TodayHabit) => isAside(item, when, current.choices[item.habit.id]),
    setAside: (habitId: string, aside: boolean) => {
      const choices = { ...current.choices, [habitId]: aside };
      setKept({ day, choices });
      try {
        localStorage.setItem(ASIDE_KEY, JSON.stringify({ day, habits: choices }));
      } catch {
        /* Storage unavailable: the choice lasts while the page is open. */
      }
    },
  };
}
