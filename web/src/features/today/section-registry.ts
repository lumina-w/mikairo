import type { SectionMenuItem } from '@mikairo/ui';
import { createContext, useContext, useEffect } from 'react';
import type { TodaySectionId } from '@/features/today/section-state';

/** The order of the sections in the page; they can appear in any other. */
const PAGE_ORDER: readonly TodaySectionId[] = [
  'blocks',
  'build',
  'quit',
  'tasks',
  'savings',
  'measures',
  'goalsDue',
  'goals',
  'goalsQuarter',
  'goalsWeek',
  'goalsWeekMonth',
  'timed',
  'times',
  'habitsReview',
  'habitsBuild',
  'habitsQuit',
  'habitsOwn',
];

/** What a section on screen says of itself, so the menu of the page can list it and go to it. */
interface ShownSection extends Omit<SectionMenuItem, 'items' | 'key'> {
  id: TodaySectionId;
  /** The groups the menu lists, with the keys the section gives them. */
  groups?: NonNullable<SectionMenuItem['items']>;
  /** Opens a group of the section when it is closed. */
  openGroup?: (key: string) => void;
}

/** The id of the element of a section in the page. */
export const sectionElementId = (id: TodaySectionId) => `today-${id}`;

const groupKey = (id: TodaySectionId, group: string) => `${id}:${group}`;

/**
 * The sections of Today that are on screen now. It lives outside the state of the page: a section
 * writes here after each render, and only the menu renders again, when what it lists changes.
 */
export function createSectionRegistry() {
  const sections = new Map<TodaySectionId, ShownSection>();
  const listeners = new Set<() => void>();
  let items: readonly SectionMenuItem[] = [];

  const shown = () => PAGE_ORDER.flatMap((id) => sections.get(id) ?? []);
  const update = () => {
    const next = shown().map(({ id, label, progress, groups = [] }) => ({
      key: id,
      label,
      progress,
      items: groups.map((group) => ({ ...group, key: groupKey(id, group.key) })),
    }));
    if (JSON.stringify(next) === JSON.stringify(items)) return;
    items = next;
    listeners.forEach((listener) => listener());
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    items: () => items,
    shown,
    /** The section an entry of the menu leads to, and its group when the entry is one. */
    find: (key: string) => {
      const section = shown().find(({ id }) => key === id || key.startsWith(groupKey(id, '')));
      return section && { section, group: key.slice(groupKey(section.id, '').length) || undefined };
    },
    set: (section: ShownSection) => {
      sections.set(section.id, section);
      update();
    },
    remove: (id: TodaySectionId) => {
      sections.delete(id);
      update();
    },
  };
}

export type SectionRegistry = ReturnType<typeof createSectionRegistry>;

export const SectionRegistryContext = createContext<SectionRegistry | null>(null);

/** Lists a section in the menu of the page while it is on screen. */
export function useShownSection(section: ShownSection) {
  const registry = useContext(SectionRegistryContext);
  const { id } = section;
  useEffect(() => registry?.set(section));
  useEffect(() => () => registry?.remove(id), [registry, id]);
}
