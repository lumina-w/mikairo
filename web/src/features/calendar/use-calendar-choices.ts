import { useState } from 'react';
import type { Kind, MonthWeek } from '@/features/calendar/period-model';
import type { ChosenValues } from '@/features/today/organize/organize';
import type { LocalDate } from '@/shared/lib/dates';

export type MonthLayout = 'grid' | 'list';

interface Preferences {
  group?: string;
  sort?: string;
  /** How the Month tab shows its days; the grid by default. */
  month?: MonthLayout;
}

const ORGANIZE_KEY = 'kairo.calendarOrganize';

function storedPreferences(): Preferences {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(ORGANIZE_KEY) ?? '{}');
    if (typeof stored !== 'object' || stored === null) return {};
    const { group, sort, month } = stored as Record<string, unknown>;
    return {
      ...(typeof group === 'string' ? { group } : {}),
      ...(typeof sort === 'string' ? { sort } : {}),
      ...(month === 'grid' || month === 'list' ? { month } : {}),
    };
  } catch {
    return {};
  }
}

/** A week cut by the month is in two of them, and opens in each one on its own. */
const weekKey = ({ start, dates }: MonthWeek) => `${dates[0]?.slice(0, 7) ?? ''}/${start}`;

/**
 * What the person chose in Calendar. It lives in the page, so the week, the month and the detail of
 * a day share it: the filters last while the page is open, and the grouping, the order and
 * the calendar or list of the month are remembered on this device.
 */
export function useCalendarChoices() {
  const [filters, setFilters] = useState<ChosenValues>({});
  const [preferences, setPreferences] = useState(storedPreferences);
  const [kind, setKind] = useState<Kind>('build');
  const [closedGroups, setClosedGroups] = useState<readonly string[]>([]);
  const [weeksOpen, setWeeksOpen] = useState<Readonly<Record<string, boolean>>>({});
  return {
    filters,
    setFilters,
    preferences,
    organize: (change: Preferences) => {
      const next = { ...preferences, ...change };
      setPreferences(next);
      try {
        localStorage.setItem(ORGANIZE_KEY, JSON.stringify(next));
      } catch {
        /* Storage unavailable: the choice lasts while the page is open. */
      }
    },
    kind,
    setKind,
    closedGroups,
    setGroupsOpen: (keys: readonly string[], open: boolean) =>
      setClosedGroups((before) => [
        ...before.filter((key) => !keys.includes(key)),
        ...(open ? [] : keys),
      ]),
    /** In the list of a month only the current week starts open, if today is in that month. */
    isWeekOpen: (week: MonthWeek, today: LocalDate) =>
      weeksOpen[weekKey(week)] ?? week.dates.includes(today),
    setWeeksOpen: (weeks: readonly MonthWeek[], open: boolean) =>
      setWeeksOpen((before) => ({
        ...before,
        ...Object.fromEntries(weeks.map((week) => [weekKey(week), open])),
      })),
  };
}

export type CalendarChoices = ReturnType<typeof useCalendarChoices>;
