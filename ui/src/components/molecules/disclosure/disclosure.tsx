import { ChevronDown } from 'lucide-react';
import { type ReactNode, useId, useRef, useState } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';
import { useSoftFold } from '@/lib/soft-changes';

export type DisclosureHeadingLevel = 2 | 3 | 4 | 5 | 6;

export interface DisclosureProps {
  /** The content the button shows and hides, such as the list of done items. */
  children: ReactNode;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /**
   * How many things the content holds, shown after the label in `fg-muted`, such as the done
   * items; formatted with `locale`. Left out, no number shows.
   */
  count?: number;
  /** Shows the content from the first render when the state is not owned with `open`. */
  defaultOpen?: boolean;
  /**
   * Wraps the button in a heading of this level, so the group shows in the page's outline. Left
   * out, the button stands alone.
   */
  headingLevel?: DisclosureHeadingLevel;
  /** The visible name of the group, one or two words in the product's language, such as "Done". */
  label: string;
  /** The BCP 47 locale that formats `count`, such as `es-CO`; the browser's locale by default. */
  locale?: string;
  /** Runs with the new state when the person shows or hides the content; pair it with `open`. */
  onOpenChange?: (open: boolean) => void;
  /** Whether the content shows, when the product owns the state. */
  open?: boolean;
}

/**
 * A button that shows and hides a region of content, following the ARIA disclosure pattern: the
 * button exposes `aria-expanded` and controls the region, which is labelled by the button. The
 * hidden content stays mounted, so whatever it holds keeps its state. Used for the collapsed Done
 * group of a backlog.
 */
export function Disclosure({
  children,
  className,
  count,
  defaultOpen = false,
  headingLevel,
  label,
  locale,
  onOpenChange,
  open,
}: DisclosureProps) {
  const baseId = useId();
  const buttonId = `${baseId}-button`;
  const regionId = `${baseId}-region`;
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const expanded = open ?? ownOpen;
  const regionRef = useRef<HTMLDivElement>(null);
  useSoftFold(() => regionRef.current, expanded);
  const shownCount =
    count === undefined || !Number.isFinite(count)
      ? undefined
      : new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.trunc(count));

  const button = (
    <button
      type="button"
      id={buttonId}
      aria-expanded={expanded}
      aria-controls={regionId}
      className="group flex min-h-control-md w-full cursor-pointer items-center gap-2 rounded-control px-2 text-left text-style-label text-fg transition-control hover:bg-surface-sunken"
      onClick={() => {
        const next = !expanded;
        if (open === undefined) setOwnOpen(next);
        onOpenChange?.(next);
      }}
    >
      <span className="min-w-0 truncate">{label}</span>
      {shownCount !== undefined && (
        <>
          {/* Keeps a space between the label and the number in the accessible name. */}{' '}
          <span className="text-fg-muted tabular-nums">{shownCount}</span>
        </>
      )}
      <Icon
        icon={ChevronDown}
        size="md"
        tone="muted"
        className="ms-auto transition-control group-aria-expanded:rotate-180"
      />
    </button>
  );
  const Heading = headingLevel ? (`h${headingLevel}` as const) : undefined;

  return (
    <div className={cn('flex flex-col', className)}>
      {Heading ? <Heading className="m-0">{button}</Heading> : button}
      <div
        ref={regionRef}
        id={regionId}
        role="region"
        aria-labelledby={buttonId}
        hidden={!expanded}
        className="pt-2"
      >
        {children}
      </div>
    </div>
  );
}
