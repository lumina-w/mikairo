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
 * narrower widths. The whole page is the `main` landmark, so the skip link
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
    <main id={mainId} className={cn('@container flex min-h-dvh flex-col bg-bg text-fg', className)}>
      <div className="grid flex-1 @min-[1024px]:grid-cols-2">
        <aside
          aria-hidden="true"
          className="hidden flex-col justify-between gap-8 bg-action p-12 text-on-action @min-[1024px]:flex"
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
        <div className="flex flex-col items-center justify-center px-6 py-10 @min-[768px]:px-10">
          <div className="flex w-full max-w-100 flex-col gap-6">
            {banner && <div data-slot="banner">{banner}</div>}
            <Logo
              variant="full"
              size="sm"
              name={productName}
              label={productName}
              className="@min-[1024px]:hidden"
            />
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
