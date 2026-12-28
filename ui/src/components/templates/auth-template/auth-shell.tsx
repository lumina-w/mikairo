import type { ReactNode } from 'react';
import { Logo } from '@/components/atoms/logo/logo';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** The level of each square of the brand panel's motif, a week grid in five shades. */
const motif = [0, 1, 2, 4, 3, 1, 4, 2, 0, 3, 4, 4, 2, 1, 3, 4, 0, 2, 4, 3, 1, 4, 3, 2, 4, 1, 0, 3];
const motifShades = [
  'bg-on-action/10',
  'bg-on-action/20',
  'bg-on-action/35',
  'bg-on-action/55',
  'bg-on-action/80',
];

/**
 * A banner takes the room of the logo and the subtitle while it shows, so the form under it still
 * fits; a dismissed Banner renders nothing and gives the room back.
 */
export const yieldToBanner = 'group-has-[[data-slot=banner]:not(:empty)]/column:hidden';

export interface AuthShellProps {
  /** A Banner at the top of the form column, above the logo and the title. */
  banner?: ReactNode;
  /** The content of the form column, below the logo. */
  children: ReactNode;
  /** Extra classes for the page. */
  className?: string;
  /** The id of the `main` landmark. */
  mainId?: string;
  /** The product name beside the logo. */
  productName: string;
  /** The line of the brand panel on wide screens. */
  tagline: string;
}

/**
 * The frame of AuthTemplate, internal to the library: the brand panel from 1024 px of its own
 * width and the centred 400 px form column, with an optional banner at its top and the logo on
 * narrower widths. It is exactly as high as the window and the document never scrolls; only the
 * column does, when its content cannot fit. The banner replaces the logo and the subtitle.
 * The whole page is the `main` landmark, so the skip link
 * lands on the banner first; the brand panel inside it is hidden from assistive technology.
 */
export function AuthShell({
  banner,
  children,
  className,
  mainId,
  productName,
  tagline,
}: AuthShellProps) {
  return (
    <main
      id={mainId}
      className={cn('@container flex h-dvh flex-col overflow-hidden bg-bg text-fg', className)}
    >
      <div className="grid min-h-0 flex-1 @desktop:grid-cols-2">
        <aside
          aria-hidden="true"
          className="hidden flex-col justify-between gap-8 bg-action p-12 text-on-action @desktop:flex"
        >
          <Logo variant="full" tone="onAction" size="sm" name={productName} />
          <Text as="p" variant="display" className="max-w-md text-on-action">
            {tagline}
          </Text>
          <span className="grid w-fit grid-flow-col grid-rows-4 gap-1.5">
            {motif.map((level, index) => (
              <span key={index} className={cn('size-4 rounded-sm', motifShades[level])} />
            ))}
          </span>
        </aside>
        {/* The page never scrolls: only when the content cannot fit, such as at 200 percent zoom,
            this column scrolls, with the thin brand scrollbar. my-auto centres it while it fits and
            keeps its top reachable once it does not. */}
        <div
          data-slot="scroll"
          className="flex min-h-0 flex-col overflow-y-auto overscroll-contain scrollbar-brand px-6 py-3 @tablet:p-10"
        >
          <div className="group/column mx-auto my-auto flex w-full max-w-100 flex-col gap-3 @tablet:gap-6">
            {banner && (
              <div data-slot="banner" className="empty:hidden *:min-h-0">
                {banner}
              </div>
            )}
            <Logo
              variant="full"
              size="sm"
              name={productName}
              label={productName}
              className={cn('@desktop:hidden', yieldToBanner)}
            />
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
