import { Card } from '@/components/atoms/card/card';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface WeekStartPreviewDay {
  /** The day letter in the product's language, such as "M"; only seen, the range says the dates. */
  letter: string;
  /** Marks today in the strip. */
  today?: boolean;
}

export interface WeekStartPreviewWeek {
  /** The days of the week in order, from its first day to its last. */
  days: WeekStartPreviewDay[];
  /** What the week is, such as "Transition week" or "First new week". */
  label: string;
  /** How long it is, such as "5 days" or "7 days". */
  length: string;
  /** Its dates, formatted by the product, such as "Monday 14 to Friday 18 December". */
  range: string;
}

export interface WeekStartPreviewProps {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** The first week on the new start day. */
  firstWeek: WeekStartPreviewWeek;
  /** One sentence under the weeks, such as "Weeks that already ended keep their results." */
  note?: string;
  /** The current week, cut the day before the new start day. */
  transition: WeekStartPreviewWeek;
}

type Part = 'transition' | 'first';

const cellClasses: Record<Part, string> = {
  transition: 'bg-surface-sunken text-fg-muted',
  first: 'bg-action-subtle text-action-text',
};

const swatchClasses: Record<Part, string> = {
  transition: 'border border-border bg-surface-sunken',
  first: 'bg-action',
};

/**
 * What a change of the week start day does before it is saved: the current week becomes a
 * transition week that ends the day before the new start day, then the new weeks begin. A strip of
 * day letters draws the two weeks side by side; the list under it says each week in words.
 */
export function WeekStartPreview({
  className,
  firstWeek,
  note,
  transition,
}: WeekStartPreviewProps) {
  const weeks: Array<[Part, WeekStartPreviewWeek]> = [
    ['transition', transition],
    ['first', firstWeek],
  ];
  return (
    <Card className={cn('flex flex-col gap-4', className)}>
      <div aria-hidden="true" className="flex gap-2">
        {weeks.map(([part, week]) => (
          <div
            key={part}
            data-part={part}
            className="flex gap-0.5"
            style={{ flexGrow: week.days.length, flexBasis: 0 }}
          >
            {week.days.map((day, index) => (
              <span
                // The letters repeat, so the place in the week is the key.
                key={index}
                data-today={day.today || undefined}
                className={cn(
                  'flex h-8 min-w-0 flex-1 items-center justify-center rounded-control text-2xs font-(weight:--mk-font-weight-semibold)',
                  cellClasses[part],
                  day.today &&
                    'outline-(length:--mk-border-width-emphasis) outline-fg outline-offset-1 outline-solid',
                )}
              >
                {day.letter}
              </span>
            ))}
          </div>
        ))}
      </div>
      <dl className="flex flex-col gap-3">
        {weeks.map(([part, week]) => (
          // A dl takes only dt and dd inside each div, so the swatch sits in the term and the
          // details are indented past it.
          <div key={part} className="flex min-w-0 flex-col">
            <dt className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={cn('size-3 shrink-0 rounded-full', swatchClasses[part])}
              />
              <Text as="span" variant="label">
                {week.label}
              </Text>
            </dt>
            <dd className="ms-6">
              <Text as="span" variant="bodySm">
                {week.range}
              </Text>
            </dd>
            <dd className="ms-6">
              <Text as="span" variant="caption" tone="muted">
                {week.length}
              </Text>
            </dd>
          </div>
        ))}
      </dl>
      {note && (
        <Text as="p" variant="bodySm" tone="muted">
          {note}
        </Text>
      )}
    </Card>
  );
}
