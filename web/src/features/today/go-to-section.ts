import { flushSync } from 'react-dom';
import { sectionElementId, type SectionRegistry } from '@/features/today/section-registry';

/** Scrolls to an entry of the menu and moves the focus to it. */
export function goToSection(registry: SectionRegistry, key: string, behavior: ScrollBehavior) {
  const found = registry.find(key);
  if (!found) return;
  const { section, group } = found;
  const element = document.getElementById(sectionElementId(section.id));
  // Opened before the scroll, so the page already has its whole height.
  if (group) flushSync(() => section.openGroup?.(group));
  const place = group
    ? [...(element?.querySelectorAll<HTMLElement>('[data-group]') ?? [])].find(
        ({ dataset }) => dataset.group === group,
      )
    : element;
  // A group takes the focus on the button that opens and closes it.
  (group ? place?.querySelector<HTMLElement>('button[aria-expanded]') : place)?.focus({
    preventScroll: true,
  });
  place?.scrollIntoView({ block: 'start', behavior });
}
