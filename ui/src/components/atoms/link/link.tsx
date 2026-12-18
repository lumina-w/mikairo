import { Slot } from '@radix-ui/react-slot';
import { ExternalLink } from 'lucide-react';
import { Children, cloneElement, type ComponentProps, isValidElement, type ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type LinkTone = 'action' | 'muted';
export type LinkVariant = 'inline' | 'standalone';

export interface LinkProps extends ComponentProps<'a'> {
  /**
   * Renders its only child, such as a router's `Link`, with the link's classes and content,
   * instead of an `a`. The child receives the routing props (`to`).
   */
  asChild?: boolean;
  /**
   * Opens in a new tab: adds an external icon and this visually hidden text,
   * such as "(opens in a new tab)", passed in the product's language.
   */
  externalLabel?: string;
  /** The text colour: `action` for links that lead somewhere, `muted` for secondary ones such as legal links. */
  tone?: LinkTone;
  /** Inline sits inside a sentence; standalone stands on its own in the label style with a 44 px hit area. */
  variant?: LinkVariant;
}

/*
 * No resting underline: the line is a background that grows from the left on hover and focus,
 * and on the way out shrinks towards the right, so it always travels left to right. Inline links
 * are semibold, because the link colour alone does not reach 3:1 against body text (WCAG 1.4.1).
 */
// The line sits on a span around the text, not on the link box, so it keeps the same distance
// from the text whatever the height of the box (a standalone link is 44 px high).
const underlineClasses =
  'bg-[linear-gradient(currentColor,currentColor)] bg-no-repeat bg-[position:100%_100%] bg-[length:0%_var(--mk-border-width-default)] transition-[background-size] duration-base ease-standard group-hover:bg-[position:0%_100%] group-hover:bg-[length:100%_var(--mk-border-width-default)] group-focus-visible:bg-[position:0%_100%] group-focus-visible:bg-[length:100%_var(--mk-border-width-default)]';

const variantClasses: Record<LinkVariant, string> = {
  inline: 'font-(weight:--mk-font-weight-semibold)',
  standalone:
    'inline-flex min-h-tap items-center text-style-label font-(weight:--mk-font-weight-semibold)',
};

const toneClasses: Record<LinkTone, string> = {
  action: 'text-action-text',
  muted: 'text-fg-muted hover:text-fg',
};

export function Link({
  asChild = false,
  children,
  className,
  externalLabel,
  tone = 'action',
  variant = 'inline',
  ...props
}: LinkProps) {
  const external = externalLabel !== undefined;
  const content = (text: ReactNode) => (
    <>
      <span className={underlineClasses}>{text}</span>
      {/* The only icon a link carries: external, centred on the text. */}
      {external && (
        <>
          <Icon icon={ExternalLink} size="xs" className="ms-1 inline-block align-middle" />{' '}
          <VisuallyHidden>{externalLabel}</VisuallyHidden>
        </>
      )}
    </>
  );
  // With asChild the child keeps its element and props; only its text is wrapped.
  const child = asChild ? Children.only(children) : null;
  const Component = asChild ? Slot : 'a';
  return (
    <Component
      className={cn(
        'group rounded-sm no-underline transition-colors duration-base ease-standard',
        variantClasses[variant],
        toneClasses[tone],
        className,
      )}
      {...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
      {...props}
    >
      {isValidElement<{ children?: ReactNode }>(child)
        ? cloneElement(child, undefined, content(child.props.children))
        : content(children)}
    </Component>
  );
}
