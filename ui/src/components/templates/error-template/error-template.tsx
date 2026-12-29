import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Logo } from '@/components/atoms/logo/logo';
import { Stack } from '@/components/atoms/stack/stack';
import { Text } from '@/components/atoms/text/text';
import { stretchedActions } from '@/lib/actions';
import { cn } from '@/lib/cn';

/** The colour of the icon: `action` for a page or a step to take, `streak` for a failure. */
export type ErrorTemplateTone = 'action' | 'streak';

/** The support reference: its label in the product's language and the id support can trace. */
export interface ErrorTemplateReference {
  /** Names the id, such as "Support reference". */
  label: string;
  /** The id of the failed request, such as a UUID; one click selects it whole to copy it. */
  value: string;
}

export interface ErrorTemplateProps {
  /**
   * The way out, one or two full-width Buttons or Links in a column, the primary first, such as
   * "Go to Today", or "Try again" and "Report the problem".
   */
  actions: ReactNode;
  /** What happened and what the person can do, in one or two sentences of plain language. */
  body: string;
  /** Extra classes for the page, such as a height for documentation previews. */
  className?: string;
  /** The browser tab title, such as "Page not found · Mi Kairo". */
  documentTitle?: string;
  /** The big decorative Lucide icon above the title, such as `Compass` for a page not found. */
  icon: LucideIcon;
  /** The id of the `main` landmark, the target of the product's skip link. */
  mainId?: string;
  /** The product name, written beside the mark and the accessible name of the logo. */
  productName: string;
  /**
   * The support reference: a small line under the actions the person can quote to support, such
   * as the id of the failed request. Never an HTTP status.
   */
  reference?: ErrorTemplateReference;
  /** What happened, in a few words: the page's only `h1`, such as "Page not found". */
  title: string;
  /** The colour of the icon; `action` by default. */
  tone?: ErrorTemplateTone;
}

const toneClasses: Record<ErrorTemplateTone, string> = {
  action: 'bg-action-subtle text-action-text',
  streak: 'bg-streak-subtle text-streak-text',
};

/**
 * The full page of a state with no content to show: a page that does not exist, a failure, an
 * expired session, no connection, a service that is down, too many attempts or a new version.
 * The full logo, a big decorative icon, the title, the body, the ways out in a column and an optional
 * support reference, always centred both ways on a page exactly as high as the window. It speaks
 * only in words, never with an HTTP code. The document never scrolls; only the column does, when
 * its content cannot fit.
 */
export function ErrorTemplate({
  actions,
  body,
  className,
  documentTitle,
  icon,
  mainId,
  productName,
  reference,
  title,
  tone = 'action',
}: ErrorTemplateProps) {
  return (
    <main
      id={mainId}
      className={cn('flex h-dvh flex-col overflow-hidden bg-bg text-fg', className)}
    >
      {documentTitle && <title>{documentTitle}</title>}
      {/* m-auto centres the column both ways while it fits and keeps its top reachable once it
          does not. */}
      <div
        data-slot="scroll"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain scrollbar-brand px-6 py-10"
      >
        <Stack
          align="center"
          gap={6}
          data-slot="content"
          className="m-auto w-full max-w-96 text-center"
        >
          <Logo variant="full" size="md" name={productName} label={productName} />
          <span
            aria-hidden="true"
            data-slot="icon"
            className={cn(
              'grid size-[calc(var(--mk-size-icon-hero)+var(--mk-space-6)*2)] place-items-center rounded-full',
              toneClasses[tone],
            )}
          >
            <Icon icon={icon} className="size-(--mk-size-icon-hero)" />
          </span>
          <Stack gap={2}>
            <Text as="h1" variant="heading1">
              {title}
            </Text>
            <Text as="p" variant="body" tone="muted">
              {body}
            </Text>
          </Stack>
          <Stack gap={3} data-slot="actions" className={cn('w-full max-w-80', stretchedActions)}>
            {actions}
          </Stack>
          {reference && (
            <Text as="p" variant="caption" tone="subtle" data-slot="reference">
              {reference.label}{' '}
              <span className="tabular-nums select-all wrap-anywhere">{reference.value}</span>
            </Text>
          )}
        </Stack>
      </div>
    </main>
  );
}
