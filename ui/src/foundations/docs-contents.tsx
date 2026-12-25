import { ChevronRight } from 'lucide-react';
import { type MouseEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

type Section = { id: string; title: string; children: { id: string; title: string }[] };

// Headings drawn by a story preview or an example belong to the component, not to the page.
const ignored = '.docs-story, .sb-unstyled, [data-theme-preview]';
// A heading counts as the reading position once its top passes this line from the window top.
const readingLine = 96;

function readSections(content: Element): Section[] {
  const sections: Section[] = [];
  content.querySelectorAll<HTMLHeadingElement>('h2[id], h3[id]').forEach((heading) => {
    if (heading.closest(ignored)) return;
    const item = { id: heading.id, title: heading.textContent?.trim() ?? '' };
    if (heading.tagName === 'H2') sections.push({ ...item, children: [] });
    else sections.at(-1)?.children.push(item);
  });
  return sections;
}

/** The id of the last heading whose top has passed the reading line. */
function readCurrent(sections: Section[]): string | undefined {
  let current = sections[0]?.id;
  for (const section of sections) {
    for (const item of [section, ...section.children]) {
      const element = document.getElementById(item.id);
      if (element && element.getBoundingClientRect().top <= readingLine) current = item.id;
    }
  }
  return current;
}

function ContentsLink({
  id,
  title,
  current,
  nested = false,
}: {
  id: string;
  title: string;
  current: boolean;
  nested?: boolean;
}) {
  const jump = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <a
      href={`#${id}`}
      onClick={jump}
      aria-current={current ? 'location' : undefined}
      className={cn(
        '-ml-px block min-w-0 flex-1 border-l-2 py-1 text-fg-muted no-underline transition-control hover:text-fg',
        nested ? 'pl-6' : 'pl-3',
        current ? 'border-action font-semibold text-action-text' : 'border-transparent',
      )}
    >
      {title}
    </a>
  );
}

/**
 * The Contents list of a docs page, always visible at its right: every H2, and the H3s of one
 * section at a time. It follows the reading position, so the section being read is open and its
 * heading is marked.
 */
export function DocsContents() {
  const anchor = useRef<HTMLSpanElement>(null);
  const [wrapper, setWrapper] = useState<Element | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [current, setCurrent] = useState<string>();
  // A branch opened or closed by hand stays so until the reading position enters another section.
  const [choice, setChoice] = useState<{ during?: string; open?: string }>();

  useLayoutEffect(() => {
    setWrapper(anchor.current?.closest('.sbdocs-wrapper') ?? null);
  }, []);

  useEffect(() => {
    const content = anchor.current?.closest('.sbdocs-content');
    if (!content) return;
    const read = () => setSections(readSections(content));
    read();
    const observer = new MutationObserver(read);
    observer.observe(content, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setCurrent(readCurrent(sections)));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [sections]);

  const currentSection = sections.find(
    (section) => section.id === current || section.children.some((item) => item.id === current),
  )?.id;
  // Reading into another section opens its branch and closes the one before.
  const open = choice && choice.during === currentSection ? choice.open : currentSection;

  const list = (
    // Below 1024 px the column would leave the tables too little room, so the list steps aside.
    <aside className="sb-unstyled -order-1 w-48 shrink-0 max-lg:hidden">
      <nav
        aria-label="Contents"
        className="fixed top-0 bottom-0 w-48 pt-16 pb-8 text-style-body-sm text-fg"
      >
        <p className="mb-2 text-style-eyebrow text-fg-muted">Contents</p>
        <ul className="m-0 list-none border-l border-border p-0">
          {sections.map((section) => {
            const expanded = open === section.id;
            const listId = `contents-${section.id}`;
            return (
              <li key={section.id} className="m-0 p-0">
                <div className="flex items-center gap-1">
                  <ContentsLink
                    id={section.id}
                    title={section.title}
                    current={current === section.id}
                  />
                  {section.children.length > 0 && (
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={listId}
                      aria-label={`${section.title} sections`}
                      onClick={() =>
                        setChoice({
                          during: currentSection,
                          open: expanded ? undefined : section.id,
                        })
                      }
                      className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-control text-fg-muted transition-control hover:bg-surface-sunken hover:text-fg"
                    >
                      <Icon
                        icon={ChevronRight}
                        size="sm"
                        className={cn('transition-transform', expanded && 'rotate-90')}
                      />
                    </button>
                  )}
                </div>
                {section.children.length > 0 && (
                  <ul id={listId} hidden={!expanded} className="m-0 list-none p-0">
                    {section.children.map((item) => (
                      <li key={item.id} className="m-0 p-0">
                        <ContentsLink
                          id={item.id}
                          title={item.title}
                          current={current === item.id}
                          nested
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );

  return (
    <>
      <span ref={anchor} hidden />
      {wrapper && createPortal(list, wrapper)}
    </>
  );
}
