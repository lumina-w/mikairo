import { cloneElement, type ReactElement } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** One day of the strip, from the API's `week_days`. */
export interface WeekStripDay {
  /** The ISO date, used as the key, such as "2026-12-16". */
  date: string;
  /** The occurrences due that day; 0 draws a dashed day with nothing scheduled. */
  due: number;
  /** The address of the day, such as "/calendar/2026-12-16"; left out, the day is not a link. */
  href?: string;
  /** The day in words with its result, its accessible name, such as "Tuesday 16: 3 of 4 met". */
  label: string;
  /** The short weekday over the day, such as "T". */
  letter: string;
  /** A router link the day renders as, with its `to` and no content, in place of `href`. */
  link?: ReactElement;
  /** The occurrences met that day. */
  met: number;
  /** The day of the month in the ring, such as "16". */
  number: string;
}

export interface WeekStripProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The days of the week in order: seven, or fewer in a week whose first day changed. */
  days: WeekStripDay[];
  /** Names the strip, such as "This week". */
  label: string;
  /** The ISO date of the day on screen, when the strip changes the day of its page. */
  selected?: string;
  /** The ISO date of today, marked as the current date. */
  today: string;
}

const RADIUS = 15;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * The days of the current week in a row: each the weekday over its date in a ring that fills with
 * the share of what was due and met, green once all was met, dashed when nothing was scheduled.
 * Today is marked, and so is the day on screen. A day with an address is a link to it.
 */
export function WeekStrip({ className, days, label, selected, today }: WeekStripProps) {
  return (
    <ol
      aria-label={label}
      data-slot="week-strip"
      className={cn('m-0 grid list-none grid-flow-col auto-cols-fr gap-1 p-0', className)}
    >
      {days.map((day) => {
        const isToday = day.date === today;
        const isSelected = day.date === selected;
        const share = day.due > 0 ? Math.min(Math.max(day.met / day.due, 0), 1) : 0;
        const complete = day.due > 0 && share >= 1;
        // The letter stays outside the link, so the link's visible text is only the day number,
        // which its name holds (WCAG 2.5.3); the full weekday is in the name too.
        const letter = (
          <Text as="span" variant="caption" tone="muted" aria-hidden="true">
            {day.letter}
          </Text>
        );
        const content = (
          <span
            aria-hidden="true"
            className={cn(
              'relative grid size-control-sm place-items-center rounded-full text-style-label tabular-nums',
              isToday && 'bg-action-subtle text-action-text',
              day.due === 0 && 'border border-dashed border-border',
            )}
          >
            {day.due > 0 && (
              <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90">
                <circle
                  cx={18}
                  cy={18}
                  r={RADIUS}
                  fill="none"
                  strokeWidth={3}
                  className="stroke-track"
                />
                {share > 0 && (
                  <circle
                    data-part="fill"
                    cx={18}
                    cy={18}
                    r={RADIUS}
                    fill="none"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray={`${share * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                    className={complete ? 'stroke-success' : 'stroke-action'}
                  />
                )}
              </svg>
            )}
            <span
              className={cn(
                'relative grid size-6 place-items-center rounded-full',
                isSelected && 'bg-action text-on-action',
              )}
            >
              {day.number}
            </span>
          </span>
        );
        const itemClasses =
          'flex min-h-tap w-full items-center justify-center rounded-control text-fg no-underline';
        const linkClasses = cn(
          itemClasses,
          'cursor-pointer transition-control hover:bg-surface-sunken hover:text-fg',
        );
        const common = {
          'aria-current': isSelected ? ('page' as const) : isToday ? ('date' as const) : undefined,
          'aria-label': day.label,
        };

        return (
          <li
            key={day.date}
            data-today={isToday ? '' : undefined}
            data-selected={isSelected ? '' : undefined}
            data-complete={complete ? '' : undefined}
            className="flex flex-col items-center gap-1"
          >
            {letter}
            {day.link ? (
              cloneElement(day.link as ReactElement<Record<string, unknown>>, {
                ...common,
                className: linkClasses,
                children: content,
              })
            ) : day.href ? (
              <a href={day.href} className={linkClasses} {...common}>
                {content}
              </a>
            ) : (
              <span role="img" className={itemClasses} {...common}>
                {content}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
