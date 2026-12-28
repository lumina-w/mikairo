import type { ReactNode } from 'react';
import { Text } from '@/components/atoms/text/text';
import { AuthShell, yieldToBanner } from '@/components/templates/auth-template/auth-shell';
import { stretchedActions } from '@/lib/actions';
import { cn } from '@/lib/cn';

export interface InterstitialTemplateProps {
  /**
   * The two answers, each a Button with `fullWidth`: the one that goes on first, such as "Accept", then
   * the other, such as "Delete account".
   */
  actions: ReactNode;
  /** A Banner at the top of the column, such as an error of the last answer. */
  banner?: ReactNode;
  /** What the person reads before answering, such as the summary of the policy changes. */
  children?: ReactNode;
  /** Extra classes for the page, such as a height for documentation previews. */
  className?: string;
  /** The text of the browser tab, such as "New privacy policy · Mi Kairo"; the product composes it. */
  documentTitle?: string;
  /** Links under the actions, such as the full policy and the terms. */
  footer?: ReactNode;
  /** The id of the `main` landmark, the target of the product's skip link, such as "main". */
  mainId?: string;
  /** The product name beside the logo, from the product's settings, never written in a screen. */
  productName: string;
  /** One sentence under the title that says what is asked, such as "Accept it to keep going". */
  subtitle: string;
  /** The line of the brand panel on wide screens, passed by the product in its language. */
  tagline: string;
  /** The question of the screen, the page's only `h1`, such as "Our privacy policy changed". */
  title: string;
}

/**
 * The page that stops the person before the app until they answer: the policy renewal (Accept or
 * Delete account) and the restore at sign-in of an account being deleted (Cancel the deletion or
 * Exit). It has the frame of AuthTemplate: one column on a phone, a centred 400 px column from
 * 768 px and the brand panel beside it from 1024 px. The whole page is the `main` landmark.
 */
export function InterstitialTemplate({
  actions,
  banner,
  children,
  className,
  documentTitle,
  footer,
  mainId,
  productName,
  subtitle,
  tagline,
  title,
}: InterstitialTemplateProps) {
  return (
    <AuthShell
      banner={banner}
      className={className}
      mainId={mainId}
      productName={productName}
      tagline={tagline}
    >
      {documentTitle && <title>{documentTitle}</title>}
      <div className="flex flex-col gap-2">
        <Text as="h1" variant="heading1">
          {title}
        </Text>
        <Text as="p" variant="body" tone="muted" className={yieldToBanner}>
          {subtitle}
        </Text>
      </div>
      {children}
      <div data-slot="actions" className={cn('flex flex-col gap-3', stretchedActions)}>
        {actions}
      </div>
      {footer && <div className="flex flex-col items-center gap-3 text-center">{footer}</div>}
    </AuthShell>
  );
}
