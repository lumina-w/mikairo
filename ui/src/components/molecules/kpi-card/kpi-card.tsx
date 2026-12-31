import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { InfoPopover, type InfoPopoverProps } from '@/lib/info-popover';

export type KpiCardDeltaTone = 'improvement' | 'neutral' | 'risk';
export type KpiCardIconTone = 'action' | 'reward' | 'streak' | 'warning';
export type KpiCardVariant = 'coins' | 'default';

export interface KpiCardProps {
  /** Extra classes for its place in a layout, such as a grid span; never to restyle the card. */
  className?: string;
  /**
   * The line under the value that explains it, passed by the product in its language, such as
   * "+6 pts vs. week 44" or "Self-study and Stretching". The words carry the meaning; the
   * `deltaTone` only repeats it in colour.
   */
  delta?: string;
  /**
   * The colour of the delta: `improvement` in `success-text`, `risk` in `warning-text`, `neutral`
   * in `fg-muted`; `neutral` by default.
   */
  deltaTone?: KpiCardDeltaTone;
  /**
   * Takes an equal share of a horizontal Stack, so the cards of a row are as wide as each other.
   * Without it the card is as wide as its content there.
   */
  fill?: boolean;
  /**
   * The Lucide icon of the indicator, drawn before the label and imported from `lucide-react` by
   * the product, such as `Target` or `Flame`. It is decorative, since the label names the
   * indicator.
   */
  icon: LucideIcon;
  /**
   * The colour of the icon: `action`, `reward`, `streak` or `warning`, each its `-text` role.
   * Without it the icon takes the colour of the label.
   */
  iconTone?: KpiCardIconTone;
  /** Explains how the figure is worked out: an info button in the top end corner opens it in a Popover. */
  info?: InfoPopoverProps;
  /** What the indicator measures, passed by the product in its language, such as "Focus minutes". */
  label: string;
  /** The BCP 47 locale the value is formatted in with `Intl.NumberFormat`, such as "es-CO". */
  locale: string;
  /**
   * The options of `Intl.NumberFormat` for the value, such as `{ style: 'percent' }` for a rate
   * or `{ style: 'unit', unit: 'day', unitDisplay: 'long' }` for a streak.
   */
  numberFormat?: Intl.NumberFormatOptions;
  /** The figure of the indicator, as a number; the card formats it with `locale`. */
  value: number;
  /** `default` on `surface`; `coins` on `reward-subtle` with the label in `reward-text`. */
  variant?: KpiCardVariant;
}

const deltaToneClasses: Record<KpiCardDeltaTone, string> = {
  improvement: 'text-success-text',
  neutral: 'text-fg-muted',
  risk: 'text-warning-text',
};

const iconToneClasses: Record<KpiCardIconTone, string> = {
  action: 'text-action-text',
  reward: 'text-reward-text',
  streak: 'text-streak-text',
  warning: 'text-warning-text',
};

const variantClasses: Record<KpiCardVariant, { label: string; surface: string }> = {
  coins: { label: 'text-reward-text', surface: 'border-transparent bg-reward-subtle' },
  default: { label: 'text-fg-muted', surface: 'border-border bg-surface' },
};

/**
 * One indicator of the dashboard or a detail screen, such as the overall completion: a label
 * row with an icon, the value in large tabular figures and an optional delta line under it. It is
 * text, never a control: only the button of its `info` takes the focus, and its words carry every meaning its colours repeat.
 */
export function KpiCard({
  className,
  delta,
  deltaTone = 'neutral',
  fill = false,
  icon: Glyph,
  iconTone,
  info,
  label,
  locale,
  numberFormat,
  value,
  variant = 'default',
}: KpiCardProps) {
  const { label: labelColour, surface } = variantClasses[variant];
  return (
    <div
      data-variant={variant}
      className={cn(
        'relative flex min-w-0 flex-col gap-1 rounded-card border px-4 py-3.5 text-fg',
        fill && 'flex-1',
        surface,
        className,
      )}
    >
      <p
        className={cn(
          'm-0 flex min-w-0 items-center gap-1.5 text-xs font-(weight:--mk-font-weight-medium) whitespace-nowrap',
          info && 'pe-8',
          labelColour,
        )}
      >
        <span className={cn('flex shrink-0', iconTone && iconToneClasses[iconTone])}>
          {/* The 14 px glyph sits between the Icon sizes, so it is drawn here with the Icon stroke. */}
          <Glyph
            aria-hidden
            focusable="false"
            strokeWidth={1.75}
            className="size-(--mk-size-icon-kpi) shrink-0"
          />
        </span>
        <span className="min-w-0 truncate">{label}</span>
      </p>
      <p className="m-0 text-kpi font-(weight:--mk-font-weight-semibold) tabular-nums">
        {new Intl.NumberFormat(locale, numberFormat).format(value)}
      </p>
      {delta ? (
        <p
          data-tone={deltaTone}
          className={cn(
            'm-0 text-xs font-(weight:--mk-font-weight-medium)',
            deltaToneClasses[deltaTone],
          )}
        >
          {delta}
        </p>
      ) : null}
      {info ? (
        <div data-part="info" className="absolute end-1 top-1">
          <InfoPopover {...info} />
        </div>
      ) : null}
    </div>
  );
}
