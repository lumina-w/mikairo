import { useState } from 'react';

/** The sections of Today that open and close. */
export type TodaySectionId = 'blocks' | 'build' | 'quit' | 'savings' | 'tasks';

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
