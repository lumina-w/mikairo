import { SectionMenu } from '@mikairo/ui';
import { type ReactNode, useContext, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  createSectionRegistry,
  sectionElementId,
  type SectionRegistry,
  SectionRegistryContext,
} from '@/features/today/section-registry';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';

/** The section being read: the last one whose top went over the first quarter of the screen. */
function sectionInView(registry: SectionRegistry): string | undefined {
  const sections = registry.shown();
  const { scrollY, innerHeight } = window;
  // The last sections can be too short to reach the top.
  if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1)
    return sections.at(-1)?.id;
  return sections.findLast(({ id }) => {
    const element = document.getElementById(sectionElementId(id));
    if (!element) return false;
    const underHeader = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
    return element.getBoundingClientRect().top <= underHeader + innerHeight / 4;
  })?.id;
}

const onScroll = (listener: () => void) => {
  window.addEventListener('scroll', listener, { passive: true });
  window.addEventListener('resize', listener);
  return () => {
    window.removeEventListener('scroll', listener);
    window.removeEventListener('resize', listener);
  };
};
const never = () => () => undefined;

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

/**
 * The menu that jumps between the sections of Today, for the title line, at every width. It
 * lists the ones that are on the page, with the figure of each title, and the groups of the habits.
 */
export function TodaySectionMenu() {
  const registry = useContext(SectionRegistryContext);
  return registry && <Menu registry={registry} />;
}

function Menu({ registry }: { registry: SectionRegistry }) {
  const { t } = useTranslation('today');
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const items = useSyncExternalStore(registry.subscribe, registry.items);
  // Only an open menu follows the scroll.
  const current = useSyncExternalStore(open ? onScroll : never, () =>
    open ? sectionInView(registry) : undefined,
  );
  if (items.length < 2 && (items[0]?.items?.length ?? 0) < 2) return null;
  return (
    <SectionMenu
      label={t('sections.menu')}
      items={items}
      current={current}
      open={open}
      onOpenChange={setOpen}
      onSelect={(key) => goToSection(registry, key, reducedMotion ? 'instant' : 'smooth')}
    />
  );
}

/** Around the whole page: its title line has the menu and its content the sections. */
export function TodaySections({ children }: { children: ReactNode }) {
  const [registry] = useState(createSectionRegistry);
  return <SectionRegistryContext value={registry}>{children}</SectionRegistryContext>;
}
