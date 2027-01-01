import { useEffect, useRef } from 'react';
import { sectionElementId } from '@/features/today/section-registry';
import type { TodaySectionId } from '@/features/today/section-state';

/** Whether the focus fell to the page because the element that had it left it. */
export const wasFocusLost = (last: Element | null) =>
  document.activeElement === document.body && last !== null && !last.isConnected;

/**
 * A habit that changes group takes the focused button with it. The focus goes then to the line of
 * the group it went to, or to the section when it went back to its place. `aside` are the ids of
 * the habits in the group.
 */
export function useFocusAfterMove(
  id: TodaySectionId,
  group: string,
  aside: readonly string[],
): void {
  const last = useRef<Element | null>(null);
  useEffect(() => {
    const follow = ({ target }: FocusEvent) => {
      last.current = target instanceof Element ? target : null;
    };
    document.addEventListener('focusin', follow);
    return () => document.removeEventListener('focusin', follow);
  }, []);

  const key = aside.join(' ');
  const before = useRef(key);
  useEffect(() => {
    if (before.current === key) return;
    const known = before.current.split(' ');
    before.current = key;
    const added = key.split(' ').some((habit) => habit && !known.includes(habit));
    // Only when the focus was lost with what moved: anywhere else it stays.
    if (!wasFocusLost(last.current)) return;
    const section = document.getElementById(sectionElementId(id));
    const line = [...(section?.querySelectorAll<HTMLElement>('[data-group]') ?? [])]
      .find(({ dataset }) => dataset.group === group)
      ?.querySelector<HTMLElement>('button[aria-expanded]');
    ((added && line) || section)?.focus({ preventScroll: true });
  }, [id, group, key]);
}
