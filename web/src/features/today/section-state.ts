import { useState } from 'react';

/** The sections of Today that open and close. */
export type TodaySectionId =
  | 'blocks'
  | 'build'
  /** The goals of a tab of Goals, organized the same way. */
  | 'goals'
  | 'goalsDue'
  | 'goalsQuarter'
  | 'goalsWeek'
  | 'goalsWeekMonth'
  /** The habits of the Habits page, organized the same way, and the person's own names. */
  | 'habitsBuild'
  | 'habitsOwn'
  | 'habitsQuit'
  | 'habitsReview'
  | 'measures'
  | 'quit'
  | 'savings'
  | 'tasks'
  /** The habits of the Stopwatch page, which are organized the same way. */
  | 'timed'
  /** The times of the day in the Stopwatch page. */
  | 'times';

const OPEN_KEY = 'kairo.todayOpen';

function storedOpen(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Whether a section shows everything, remembered on this device; closed until it is opened. */
export function useSectionOpen(id: TodaySectionId): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(() => storedOpen().includes(id));
  return [
    open,
    (next) => {
      setOpen(next);
      try {
        const others = storedOpen().filter((item) => item !== id);
        localStorage.setItem(OPEN_KEY, JSON.stringify(next ? [...others, id] : others));
      } catch {
        /* Storage unavailable: the choice lasts while the page is open. */
      }
    },
  ];
}

const GROUPS_KEY = 'kairo.todayGroups';

type OpenGroups = Record<string, boolean>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function storedGroups(): Record<string, unknown> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? '{}');
    return isRecord(stored) ? stored : {};
  } catch {
    return {};
  }
}

function storedGroupsOf(id: TodaySectionId): OpenGroups {
  const stored = storedGroups()[id];
  return isRecord(stored)
    ? Object.fromEntries(
        Object.entries(stored).filter(
          (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
        ),
      )
    : {};
}

/**
 * The open groups of a section. What the person opened or closed is remembered on this device, by
 * section and group. Any other group is open when it had something pending as the day loaded: that
 * is taken once per `day`, so a group never closes while the person ticks its items. A `filter` in
 * force opens every group, and what is closed under it lasts until the filter changes. A `daily`
 * group starts closed every day: what the person does with it lasts for the day on screen.
 */
export function useOpenGroups(
  id: TodaySectionId,
  groups: readonly { complete: boolean; daily?: boolean | undefined; key: string }[],
  { day, filter }: { day: string; filter: string | undefined },
): [string[], (keys: readonly string[], open: boolean) => void] {
  const [remembered, setRemembered] = useState(() => storedGroupsOf(id));
  const [loaded, setLoaded] = useState<{ day: string; open: OpenGroups }>({ day, open: {} });
  const [hidden, setHidden] = useState<{ filter: string | undefined; keys: readonly string[] }>({
    filter,
    keys: [],
  });

  const known = loaded.day === day ? loaded.open : {};
  const fresh = groups.filter(({ key }) => known[key] === undefined);
  const defaults: OpenGroups = {
    ...known,
    ...Object.fromEntries(fresh.map(({ key, complete, daily }) => [key, !complete && !daily])),
  };
  if (loaded.day !== day || fresh.length > 0) setLoaded({ day, open: defaults });
  const closed = hidden.filter === filter ? hidden.keys : [];

  return [
    groups
      .map(({ key }) => key)
      .filter((key) =>
        filter === undefined ? (remembered[key] ?? defaults[key]) : !closed.includes(key),
      ),
    (keys, open) => {
      if (filter !== undefined) {
        const others = closed.filter((key) => !keys.includes(key));
        setHidden({ filter, keys: open ? others : [...others, ...keys] });
        return;
      }
      const daily = groups.filter((group) => group.daily).map(({ key }) => key);
      const today = keys.filter((key) => daily.includes(key));
      if (today.length > 0)
        setLoaded({
          day,
          open: { ...defaults, ...Object.fromEntries(today.map((key) => [key, open])) },
        });
      const lasting = keys.filter((key) => !daily.includes(key));
      if (lasting.length === 0) return;
      const next = { ...remembered, ...Object.fromEntries(lasting.map((key) => [key, open])) };
      setRemembered(next);
      try {
        localStorage.setItem(GROUPS_KEY, JSON.stringify({ ...storedGroups(), [id]: next }));
      } catch {
        /* Storage unavailable: the choice lasts while the page is open. */
      }
    },
  ];
}
