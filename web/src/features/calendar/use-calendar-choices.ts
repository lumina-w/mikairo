import { useState } from 'react';
import type { Kind } from '@/features/calendar/period-model';
import type { ChosenValues } from '@/features/today/organize/organize';

interface Preferences {
  group?: string;
  sort?: string;
}

const ORGANIZE_KEY = 'kairo.calendarOrganize';

function storedPreferences(): Preferences {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(ORGANIZE_KEY) ?? '{}');
    if (typeof stored !== 'object' || stored === null) return {};
    const { group, sort } = stored as Record<string, unknown>;
    return {
      ...(typeof group === 'string' ? { group } : {}),
      ...(typeof sort === 'string' ? { sort } : {}),
    };
  } catch {
    return {};
  }
}

/**
 * What the person chose in Calendar. It lives in the page, so the week, the month and the detail of
 * a day share it: the filters last while the page is open, and the grouping and the order are
 * remembered on this device.
 */
export function useCalendarChoices() {
  const [filters, setFilters] = useState<ChosenValues>({});
  const [preferences, setPreferences] = useState(storedPreferences);
  const [kind, setKind] = useState<Kind>('build');
  const [closedGroups, setClosedGroups] = useState<readonly string[]>([]);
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
  };
}

export type CalendarChoices = ReturnType<typeof useCalendarChoices>;
