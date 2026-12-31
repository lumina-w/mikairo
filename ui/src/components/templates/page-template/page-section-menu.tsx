import { type RefObject, useEffect, useState, useSyncExternalStore } from 'react';
import {
  SectionMenu,
  type SectionMenuItem,
} from '@/components/molecules/section-menu/section-menu';

/** The section titles in sight of the page, in order: its `h2` and the `h3` under each. */
function titlesOf(page: HTMLElement): HTMLElement[] {
  return [...page.querySelectorAll<HTMLElement>('h2, h3')].filter(
    (title) =>
      !!title.textContent?.trim() &&
      !title.closest('[hidden], [inert], [data-state=inactive], [role=dialog], [data-size=page]') &&
      // jsdom has no checkVisibility.
      (!('checkVisibility' in title) || title.checkVisibility()),
  );
}

/** The menu of those titles, each named by its place among them, with the `h3` inside their `h2`. */
function itemsOf(titles: readonly HTMLElement[]): SectionMenuItem[] {
  const items: (SectionMenuItem & { items: { key: string; label: string }[] })[] = [];
  let open = false;
  titles.forEach((title, index) => {
    const entry = { key: String(index), label: title.textContent?.trim() ?? '' };
    const section = items.at(-1);
    if (title.tagName === 'H3' && open && section) section.items.push(entry);
    else {
      items.push({ ...entry, items: [] });
      open = title.tagName === 'H2';
    }
  });
  return items;
}

/** The last title that went over the first quarter of the screen; at the end of the page, the last. */
function titleInView(page: HTMLElement): string | undefined {
  const titles = titlesOf(page);
  const { scrollY, innerHeight } = window;
  if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1)
    return String(titles.length - 1);
  // The titles follow the order of the page, so the ones already passed come first.
  const passed = titles.filter((title) => {
    const underHeader = Number.parseFloat(getComputedStyle(title).scrollMarginTop) || 0;
    return title.getBoundingClientRect().top <= underHeader + innerHeight / 4;
  }).length;
  return passed === 0 ? undefined : String(passed - 1);
}

const onScroll = (listener: () => void) => {
  // Captured, so a page that scrolls its own content is followed too.
  window.addEventListener('scroll', listener, { capture: true, passive: true });
  window.addEventListener('resize', listener);
  return () => {
    window.removeEventListener('scroll', listener, { capture: true });
    window.removeEventListener('resize', listener);
  };
};
const never = () => () => undefined;

function goTo(title: HTMLElement | undefined) {
  if (!title) return;
  // A section that opens and closes takes the focus on its button.
  const target = title.querySelector<HTMLElement>('button[aria-expanded]') ?? title;
  if (target === title && !title.hasAttribute('tabindex')) title.tabIndex = -1;
  target.focus({ preventScroll: true });
  // jsdom has no matchMedia.
  const still =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  title.scrollIntoView({ block: 'start', behavior: still ? 'instant' : 'smooth' });
}

/**
 * The SectionMenu a page gets by itself: it reads the section titles of the content, follows them
 * as they change and leads to the chosen one. A page with fewer than two shows no menu.
 */
export function PageSectionMenu({
  label,
  pageRef,
}: {
  label: string;
  pageRef: RefObject<HTMLElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SectionMenuItem[]>([]);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    let frame = 0;
    let shown = '';
    const read = () => {
      frame = 0;
      const next = itemsOf(titlesOf(page));
      const text = JSON.stringify(next);
      if (text === shown) return;
      shown = text;
      setItems(next);
    };
    const later = () => {
      frame ||= requestAnimationFrame(read);
    };
    later();
    const observer = new MutationObserver(later);
    observer.observe(page, {
      attributeFilter: ['hidden', 'data-state', 'inert'],
      characterData: true,
      childList: true,
      subtree: true,
    });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [pageRef]);

  // Only an open menu follows the scroll.
  const current = useSyncExternalStore(
    open ? onScroll : never,
    () => (open && pageRef.current ? titleInView(pageRef.current) : undefined),
    () => undefined,
  );
  const count = items.reduce((total, { items: inside = [] }) => total + 1 + inside.length, 0);
  if (count < 2) return null;
  return (
    <SectionMenu
      label={label}
      items={items}
      current={current}
      open={open}
      onOpenChange={setOpen}
      onSelect={(key) => goTo(pageRef.current ? titlesOf(pageRef.current)[Number(key)] : undefined)}
    />
  );
}
