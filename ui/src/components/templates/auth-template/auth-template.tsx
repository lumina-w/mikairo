import type { ReactNode } from 'react';
import { Text } from '@/components/atoms/text/text';
import { AuthShell, yieldToBanner } from '@/components/templates/auth-template/auth-shell';

export interface AuthTemplateProps {
  /** A Banner at the top of the form column, such as a server error or an unverified email. */
  banner?: ReactNode;
  /** The form of the screen, laid out with a Stack. */
  children: ReactNode;
  /** Extra classes for the page, such as a height for documentation previews. */
  className?: string;
  /** The text of the browser tab, such as "Sign in · Mi Kairo"; the product composes it. */
  documentTitle?: string;
  /** Links and the language switch below the form, such as "Don't have an account? Create one". */
  footer?: ReactNode;
  /** The id of the `main` landmark, the target of the product's skip link, such as "main". */
  mainId?: string;
  /** The product name beside the logo, from the product's settings, never written in a screen. */
  productName: string;
  /** One sentence under the title that says what to do, such as "Use your email or Google". */
  subtitle: string;
  /** The line of the brand panel on wide screens, passed by the product in its language. */
  tagline: string;
  /** The name of the screen, the page's only `h1`, such as "Sign in". */
  title: string;
}

/**
 * The page of the screens before signing in: sign in, sign up, verify the email and recover the
 * password. One column on a phone, a centred 400 px column from 768 px, and from 1024 px a brand
 * panel with the logo, the tagline and a motif beside the form. An optional banner opens the
 * column, above the logo and the title. The layout follows the width of
 * the template itself, not the window. The whole page is the `main` landmark; the brand panel is
 * decorative and hidden from assistive technology.
 */
export function AuthTemplate({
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
}: AuthTemplateProps) {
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
      {footer && <div className="flex flex-col items-center gap-3 text-center">{footer}</div>}
    </AuthShell>
  );
}
