import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** The fill of a result bar; `action` is for a figure that is neither good nor bad, such as time. */
export type MarkedBarTone = 'achievement' | 'action' | 'danger' | 'success' | 'warning';

const toneClasses: Record<MarkedBarTone, string> = {
  achievement: 'bg-achievement',
  action: 'bg-action',
  danger: 'bg-danger',
  success: 'bg-success',
  warning: 'bg-warning',
};

const markClasses =
  'h-(--mk-size-progress-marker-height) w-(--mk-size-progress-marker-width) rounded-full bg-fg forced-colors:bg-[CanvasText]';

/** The mark of a bar on its own, for a legend. */
export function BarMark({ className }: { className?: string }) {
  return <span className={cn('inline-block shrink-0', markClasses, className)} />;
}

const place = (share: number) => `${Math.min(Math.max(share, 0), 100)}%`;

/**
 * The bar of the report charts: a track, a fill from 0 to 100 and, with `mark`, where the needed or
 * planned share falls. It only draws: the caller names it or hides it from assistive technology.
 */
export function MarkedBar({
  mark,
  tone,
  value,
  ...props
}: Omit<ComponentProps<'div'>, 'children' | 'className'> & {
  /** Where the mark falls, from 0 to 100; left out, no mark shows. */
  mark?: number | undefined;
  tone: MarkedBarTone;
  /** How far the fill goes, from 0 to 100. */
  value: number;
}) {
  return (
    <div
      data-tone={tone}
      className="relative h-(--mk-size-progress-track) w-full rounded-full bg-track forced-colors:border forced-colors:border-[CanvasText]"
      {...props}
    >
      <div
        data-part="fill"
        className={cn('h-full rounded-full forced-colors:bg-[CanvasText]', toneClasses[tone])}
        style={{ width: place(value) }}
      />
      {mark !== undefined && (
        <span
          data-part="mark"
          className={cn(
            'absolute top-1/2 -translate-1/2 shadow-[0_0_0_2px_var(--mk-color-surface)]',
            markClasses,
          )}
          style={{ left: place(mark) }}
        />
      )}
    </div>
  );
}
