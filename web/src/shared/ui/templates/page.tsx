import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { shouldFocusHeading } from '@/app/routing/route-focus';
import { cn } from '@/shared/lib/cn';

export interface PageProps {
  /** Document title part; the product name is appended. */
  title: string;
  /** Visible h1; defaults to the title. */
  heading?: ReactNode;
  /** Visually hide the h1 when the design has no visible page title. */
  hideHeading?: boolean;
  actions?: ReactNode;
  /** Let the actions wrap under the title when both do not fit (instead of narrowing the title). */
  wrapActions?: boolean;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Page frame: sets the document title (React 19 hoists <title> into the
 * head), renders the single h1 of the route and receives focus after a
 * navigation.
 */
export function Page({
  title,
  heading,
  hideHeading = false,
  actions,
  wrapActions = false,
  description,
  children,
  className,
}: PageProps) {
  const { t } = useTranslation('common');
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (shouldFocusHeading()) headingRef.current?.focus({ preventScroll: false });
  }, []);

  return (
    <div className={cn('flex animate-fade-in flex-col gap-4', className)}>
      <title>{t('pageTitle', { page: title })}</title>
      <div className={cn('flex flex-wrap items-start gap-3', hideHeading && 'sr-only')}>
        <div className={cn('min-w-0', wrapActions ? 'flex-auto' : 'flex-1')}>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-2xl font-bold text-ink focus:outline-none lg:text-3xl"
          >
            {heading ?? title}
          </h1>
          {description ? <p className="mt-1 text-sm text-ink-2">{description}</p> : null}
        </div>
        {actions ? (
          <div className="flex flex-none flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {children}
    </div>
  );
}
