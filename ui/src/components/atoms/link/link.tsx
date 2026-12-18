import { ArrowRight, ExternalLink } from 'lucide-react';
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type LinkTone = 'action' | 'muted';
export type LinkVariant = 'inline' | 'standalone';

interface LinkOwnProps<E extends ElementType> {
  /** The element or router component to render, such as a router's `Link`. Defaults to `a`. */
  as?: E;
  /** Shows a trailing arrow. Only for the standalone variant. */
  arrow?: boolean;
  children: ReactNode;
  className?: string;
  /**
   * Opens in a new tab: adds an external icon and this visually hidden text,
   * such as "(opens in a new tab)", passed in the product's language.
   */
  externalLabel?: string;
  tone?: LinkTone;
  variant?: LinkVariant;
}

export type LinkProps<E extends ElementType = 'a'> = LinkOwnProps<E> &
  Omit<ComponentPropsWithoutRef<E>, keyof LinkOwnProps<E>>;

const variantClasses: Record<LinkVariant, string> = {
  inline: 'underline decoration-1 underline-offset-2 hover:decoration-2',
  standalone:
    'inline-flex min-h-tap items-center gap-inline text-style-label font-(weight:--mk-font-weight-semibold) no-underline hover:underline',
};

const toneClasses: Record<LinkTone, string> = {
  action: 'text-action-text',
  muted: 'text-fg-muted hover:text-fg',
};

export function Link<E extends ElementType = 'a'>({
  as,
  arrow = false,
  children,
  className,
  externalLabel,
  tone = 'action',
  variant = 'inline',
  ...props
}: LinkProps<E>) {
  const Component: ElementType = as ?? 'a';
  const external = externalLabel !== undefined;
  return (
    <Component
      className={cn(
        'rounded-sm transition-colors duration-micro',
        variantClasses[variant],
        toneClasses[tone],
        className,
      )}
      {...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
      {...props}
    >
      {children}
      {external && (
        <>
          <Icon icon={ExternalLink} size="xs" className="ms-1 inline align-baseline" />{' '}
          <VisuallyHidden>{externalLabel}</VisuallyHidden>
        </>
      )}
      {arrow && variant === 'standalone' && !external && <Icon icon={ArrowRight} size="sm" />}
    </Component>
  );
}
