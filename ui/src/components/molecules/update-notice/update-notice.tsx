import { RefreshCw } from 'lucide-react';
import { type ComponentProps, useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { placementClasses, type ToasterPlacement } from '@/components/molecules/toast/toaster';
import { cn } from '@/lib/cn';

export interface UpdateNoticeProps extends Omit<
  ComponentProps<'section'>,
  'children' | 'ref' | 'title'
> {
  /** What the new version means for the person, passed by the product in its language. */
  children: string;
  /**
   * Draws the notice in the flow of its parent instead of floating over the page. Only for
   * documentation previews, where several notices share one page.
   */
  inline?: boolean;
  /** The label of the button that keeps the current version for now, such as "Later". */
  laterLabel: string;
  /** Runs when the person presses Later; the product then removes the notice. */
  onLater: () => void;
  /** Runs when the person presses the update button, such as to reload on the new version. */
  onUpdate: () => void;
  /** Where the notice sits on a phone, as a toast does; on a wide screen it sits at the bottom right. */
  placement?: ToasterPlacement;
  /** A short heading in bold that names the notice, such as "A new version is ready". */
  title: string;
  /**
   * Keeps the update button visible but unavailable, with this reason in its tooltip, such as
   * "It updates when your focus session ends".
   */
  updateDisabledReason?: string;
  /** The label of the button that applies the new version, such as "Update now". */
  updateLabel: string;
}

/**
 * The notice that a new version of the app is ready: a floating, non-modal card over the page,
 * with Later and Update now. It never takes the focus nor blocks the page, so it never interrupts
 * a log. It sits where a toast sits, at the bottom of a phone and at the bottom right of a wide
 * screen, and is a region named by its title.
 */
export function UpdateNotice({
  children,
  className,
  inline = false,
  laterLabel,
  onLater,
  onUpdate,
  placement = 'edge',
  title,
  updateDisabledReason,
  updateLabel,
  ...props
}: UpdateNoticeProps) {
  const titleId = useId();
  const bodyId = useId();
  return (
    <section
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      className={cn(
        'flex animate-toast-in flex-col gap-stack rounded-card border border-border bg-surface-elevated p-inset-card text-fg shadow-float',
        inline
          ? 'w-full max-w-(--mk-size-dialog-sm)'
          : 'fixed inset-x-3 z-(--mk-z-index-toast) md:inset-x-auto md:right-6 md:bottom-6 md:w-(--mk-size-dialog-sm)',
        !inline && placementClasses[placement],
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-inline">
        {/* One line of the label style high, so the icon sits on the line of the title. */}
        <span className="flex h-lh shrink-0 items-center text-style-label">
          <Icon icon={RefreshCw} tone="info" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Text
            as="p"
            id={titleId}
            variant="label"
            className="font-(weight:--mk-font-weight-semibold)"
          >
            {title}
          </Text>
          <Text as="p" id={bodyId} variant="bodySm" tone="muted">
            {children}
          </Text>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-inline">
        <Button variant="ghost" size="sm" onClick={onLater}>
          {laterLabel}
        </Button>
        {updateDisabledReason ? (
          <Button
            size="sm"
            icon={RefreshCw}
            onClick={onUpdate}
            disabled
            disabledReason={updateDisabledReason}
          >
            {updateLabel}
          </Button>
        ) : (
          <Button size="sm" icon={RefreshCw} onClick={onUpdate}>
            {updateLabel}
          </Button>
        )}
      </div>
    </section>
  );
}
