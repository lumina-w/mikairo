import { createContext, useContext, useState } from 'react';
import type { ChosenValues } from '@/features/today/organize/organize';
import type { TodaySectionId } from '@/features/today/section-state';

/** The filters of each section, kept while the page that gives it is open. */
export type OrganizeMemory = Map<TodaySectionId, ChosenValues>;

export const createOrganizeMemory = (): OrganizeMemory => new Map();

export const OrganizeMemoryContext = createContext<OrganizeMemory | null>(null);

/**
 * The values chosen in the filters of a section. A page with an `OrganizeMemoryContext` keeps them
 * when the section leaves the screen and comes back, such as Today with another day; anywhere else
 * they last as long as the section.
 */
export function useChosenValues(id: TodaySectionId, initial: ChosenValues) {
  const memory = useContext(OrganizeMemoryContext);
  const [values, setValues] = useState(() => memory?.get(id) ?? initial);
  const choose = (next: ChosenValues) => {
    memory?.set(id, next);
    setValues(next);
  };
  return [values, choose] as const;
}
