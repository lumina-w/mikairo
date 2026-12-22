import type { ReactNode } from 'react';
import { Logo } from '@/components/atoms/logo/logo';
import { Stack } from '@/components/atoms/stack/stack';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** The colour of the big code: `action` for a page that is not there, `streak` for a failure. */
export type ErrorTemplateTone = 'action' | 'streak';

export interface ErrorTemplateProps {
  /**
   * The way out, one or two full-width Buttons or Links in a column, the primary first, such as
   * "Go to Today", or "Reload" and "Report the problem".
   */
  actions: ReactNode;
  /** What happened and what the person can do, in one or two sentences. */
  body: string;
  /** Extra classes for the page, such as a height for documentation previews. */
  className?: string;
  /** The big word above the title, such as "404" or "Oops!"; decorative, hidden from assistive technology. */
  code: string;
  /** The browser tab title, such as "Page not found · Mi Kairo". */
  documentTitle?: string;
  /** The id of the `main` landmark, the target of the product's skip link. */
  mainId?: string;
  /** The product name, the accessible name of the logo. */
  productName: string;
  /** A small line under the actions that support can trace, such as "Error 500 · ref 7F3A". */
  reference?: string;
  /** What the person is looking at, the page's only `h1`, such as "Page not found". */
  title: string;
  /** The colour of the code; `action` by default. */
  tone?: ErrorTemplateTone;
}

const toneClasses: Record<ErrorTemplateTone, string> = {
  action: 'text-action-text',
  streak: 'text-streak-text',
};

/**
 * The full page of a state with no content to show: a page that does not exist, a failure of the
 * app or an expired session. The logo, a big decorative code, the title, the body, the ways out in
 * a column and an optional reference, centred on a page exactly as high as the window. The
 * document never scrolls; only the column does, when its content cannot fit.
 */
export function ErrorTemplate({
  actions,
  body,
  className,
  code,
  documentTitle,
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
      {/* m-auto centres the column while it fits and keeps its top reachable once it does not. */}
      <div
        data-slot="scroll"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain scrollbar-brand px-6 py-10"
      >
        <Stack align="center" gap={6} className="m-auto w-full max-w-96 text-center">
          <Logo variant="isotype" size="md" label={productName} />
          <Text
            as="p"
            variant="display"
            aria-hidden="true"
            data-slot="code"
            className={toneClasses[tone]}
          >
            {code}
          </Text>
          <Stack gap={2}>
            <Text as="h1" variant="heading1">
              {title}
            </Text>
            <Text as="p" variant="body" tone="muted">
              {body}
            </Text>
          </Stack>
          <Stack gap={3} data-slot="actions" className="w-full max-w-80">
            {actions}
          </Stack>
          {reference && (
            <Text as="p" variant="caption" tone="subtle" className="tabular-nums">
              {reference}
            </Text>
          )}
        </Stack>
      </div>
    </main>
  );
}
