import { useEffect, useRef } from 'react';
import { sectionElementId } from '@/features/today/section-registry';
import type { TodaySectionId } from '@/features/today/section-state';
import { wasFocusLost } from '@/features/today/use-focus-after-move';

const CONTROLS = 'a[href], button, input';

/** The items of the open groups, without the chips of the filters, which are items of a list too. */
const itemsOf = (section: HTMLElement) =>
  [...section.querySelectorAll<HTMLElement>('[data-part="group"] li')].filter(
    (item) => !item.closest('[hidden]'),
  );

const controlsOf = (item: Element) => [...item.querySelectorAll<HTMLElement>(CONTROLS)];

interface Place {
  control: HTMLElement;
  /** Which control of its item it is, so the focus lands on the same one of the next item. */
  index: number;
  /** Where to go, nearest first: the items after it, then the ones before it. */
  others: readonly HTMLElement[];
}

/**
 * An item that a filter takes away, such as a task once it is ticked, takes the focused control with
 * it. The focus goes then to the same control of the next item, to the one before when it was the
 * last, or to the filter button when none is left. A dialog opened from the item counts as the item.
 */
export function useFocusAfterLeave(id: TodaySectionId): void {
  const place = useRef<Place | null>(null);
  useEffect(() => {
    const follow = ({ target }: FocusEvent) => {
      if (!(target instanceof HTMLElement) || target.closest('[role="dialog"]')) return;
      const section = document.getElementById(sectionElementId(id));
      const item = section?.contains(target) ? target.closest('li') : null;
      const items = section ? itemsOf(section) : [];
      const at = item ? items.indexOf(item) : -1;
      place.current =
        item && at >= 0
          ? {
              control: target,
              index: controlsOf(item).indexOf(target),
              others: [...items.slice(at + 1), ...items.slice(0, at).reverse()],
            }
          : null;
    };
    document.addEventListener('focusin', follow);
    return () => document.removeEventListener('focusin', follow);
  }, [id]);

  // After every render: what takes the item away and what closes its dialog can come in any order.
  useEffect(() => {
    const last = place.current;
    if (!last || !wasFocusLost(last.control)) return;
    place.current = null;
    const section = document.getElementById(sectionElementId(id));
    if (!section) return;
    const left = itemsOf(section);
    const next = last.others.find((item) => left.includes(item)) ?? left[0];
    const controls = next ? controlsOf(next) : [];
    const filterButton = [...section.querySelectorAll('button')]
      .filter((button) => !button.closest('li') && !button.hasAttribute('aria-expanded'))
      .at(-1);
    (controls[last.index] ?? controls[0] ?? filterButton ?? section).focus();
  });
}
