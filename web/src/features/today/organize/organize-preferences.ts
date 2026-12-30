import { useState } from 'react';
import type { TodaySectionId } from '@/features/today/section-state';

/** How a section of Today is organized; a missing or unknown value means the default. */
export interface OrganizePreferences {
  group?: string;
  sort?: string;
  /** How the items look, in a section that offers more than one way. */
  view?: string;
}

const ORGANIZE_KEY = 'kairo.todayOrganize';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function storedSections(): Record<string, unknown> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(ORGANIZE_KEY) ?? '{}');
    return isRecord(stored) ? stored : {};
  } catch {
    return {};
  }
}

function storedPreferences(id: TodaySectionId): OrganizePreferences {
  const stored = storedSections()[id];
  if (!isRecord(stored)) return {};
  const { group, sort, view } = stored;
  return {
    ...(typeof group === 'string' ? { group } : {}),
    ...(typeof sort === 'string' ? { sort } : {}),
    ...(typeof view === 'string' ? { view } : {}),
  };
}

/** How a section is grouped, sorted and drawn, remembered on this device. */
export function useOrganizePreferences(
  id: TodaySectionId,
): [OrganizePreferences, (change: OrganizePreferences) => void] {
  const [preferences, setPreferences] = useState(() => storedPreferences(id));
  return [
    preferences,
    (change) => {
      const next = { ...preferences, ...change };
      setPreferences(next);
      try {
        localStorage.setItem(ORGANIZE_KEY, JSON.stringify({ ...storedSections(), [id]: next }));
      } catch {
        /* Storage unavailable: the choice lasts while the page is open. */
      }
    },
  ];
}
