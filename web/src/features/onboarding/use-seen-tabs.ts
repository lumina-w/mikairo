import { useCallback, useState } from 'react';

/** The tabs on screen: `list` tells one tab list from another, `tabs` holds the ids of its tabs. */
export interface ShownTabs {
  list: string;
  open: string;
  tabs: readonly string[];
}

const idOf = (list: string, tab: string) => `${list}/${tab}`;

/**
 * Remembers which tabs were opened, so a step can hold its button until the person has seen them
 * all. `show` takes the tabs on screen each time they or the open one change, and null without any.
 */
export function useSeenTabs(first: ShownTabs | null = null) {
  const [shown, setShown] = useState(first);
  const [seen, setSeen] = useState<ReadonlySet<string>>(
    () => new Set(first ? [idOf(first.list, first.open)] : []),
  );
  const show = useCallback((next: ShownTabs | null) => {
    setShown(next);
    if (next) setSeen((value) => new Set(value).add(idOf(next.list, next.open)));
  }, []);
  return {
    allSeen: shown === null || shown.tabs.every((tab) => seen.has(idOf(shown.list, tab))),
    show,
  };
}
