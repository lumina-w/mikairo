import { useId } from 'react';
import { CategoryDot } from '@/components/atoms/category-dot/category-dot';
import { Label } from '@/components/atoms/label/label';
import { Radio, type RadioDisabledProps } from '@/components/atoms/radio/radio';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type SeriesRowProps = RadioDisabledProps & {
  /** The colour of the calendar, as the provider sends it in the source's `color`; slate when null. */
  calendarColor?: string | null;
  /** The name of the calendar the series belongs to, the `source_name` of the series. */
  calendarName: string;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /**
   * When the series meets next, written by the product in the person's language and time zone
   * from `next_instance`, such as "Next: Mon 23 Dec, 07:00 to 08:00". Left out when none is left.
   */
  next?: string;
  /**
   * How often the series repeats, written by the product from its `recurrence`, such as "Every
   * weekday"; left out for a single event.
   */
  recurrence?: string;
  /** The title of the series, as the calendar names it; it names the radio. */
  title: string;
  /** The id of the series, the value the radio group reports. */
  value: string;
};

/**
 * One calendar series in a SeriesPicker: a Radio named by the series title and described by its
 * calendar, its recurrence and its next meeting. It only works inside a Radix radio group, which
 * the SeriesPicker provides; the whole row takes the click. A series another habit holds stays
 * focusable, blocked, and says why in the radio's tooltip.
 */
export function SeriesRow({
  calendarColor,
  calendarName,
  className,
  disabled = false,
  disabledReason,
  next,
  recurrence,
  title,
  value,
}: SeriesRowProps) {
  const id = useId();
  const radioId = `${id}-radio`;
  const metaId = `${id}-meta`;
  const nextId = `${id}-next`;
  const blocked: RadioDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason ?? '' }
    : {};
  const tone = disabled ? 'subtle' : 'muted';

  return (
    <div
      data-slot="series-row"
      className={cn(
        'relative flex items-start gap-3 px-4 py-3 transition-control',
        // The row rings itself when its radio has keyboard focus, in place of the circle.
        'has-[:focus-visible]:outline-(length:--mk-border-width-focus) has-[:focus-visible]:-outline-offset-(--mk-border-width-focus) has-[:focus-visible]:outline-action has-[:focus-visible]:outline-solid',
        disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-surface-sunken',
        className,
      )}
    >
      {/* Above the label's overlay, so the tooltip of a blocked radio still opens. */}
      <span className="relative z-10 flex h-lh shrink-0 items-center text-style-label [&_[role=radio]:focus-visible]:outline-none">
        <Radio
          {...blocked}
          id={radioId}
          value={value}
          aria-describedby={[metaId, next ? nextId : undefined].filter(Boolean).join(' ')}
        />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {/* The label's overlay covers the row, so a click anywhere on it checks the radio. */}
        <Label
          htmlFor={radioId}
          disabled={disabled}
          className="after:absolute after:inset-0 after:content-['']"
        >
          <Text as="span" variant="label" tone={disabled ? 'subtle' : 'default'}>
            {title}
          </Text>
        </Label>
        <Text id={metaId} variant="bodySm" tone={tone} className="flex items-center gap-1.5">
          {calendarColor ? <CategoryDot hex={calendarColor} /> : <CategoryDot color="slate" />}
          <span className="min-w-0 truncate">
            {calendarName}
            {recurrence && (
              <>
                {' · '}
                {recurrence}
              </>
            )}
          </span>
        </Text>
        {next && (
          <Text id={nextId} variant="bodySm" tone={tone}>
            {next}
          </Text>
        )}
      </div>
    </div>
  );
}
