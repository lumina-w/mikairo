import { CalendarDays } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { Card } from '@/components/atoms/card/card';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { ListRow } from '@/components/molecules/list-row/list-row';
import { cn } from '@/lib/cn';

export type RoutineDayCardElement = 'li' | 'section';
export type RoutineDayCardHeadingLevel = 2 | 3;

/** One list of the day, tied to a habit. */
export interface RoutineDayCardList {
  /** The colour of the area of the habit. */
  color: CategoryColor;
  /** How many items it has or are done, such as "2 of 6". */
  countLabel: string;
  /** The habit the list belongs to, such as "Go to the gym". */
  habit: string;
  /** The id of the list (`RoutineList.id`), its key. */
  id: string;
  /** The name of the list, such as "Legs". */
  name: string;
  /** A short remark after the habit, such as "Not in Today". */
  note?: string;
}

export interface RoutineDayCardProps {
  /** An action of the day under its lists, such as a small Button that adds one. */
  action?: ReactNode;
  /** `li` inside a list of days, `section` on its own. */
  as?: RoutineDayCardElement;
  /** Extra classes for layout, such as a margin; never to restyle the card. */
  className?: string;
  /** The weekday in words, such as "Monday"; the heading that names the card. */
  day: string;
  /** What a day without lists says, such as "Nothing planned". */
  emptyLabel: string;
  /** The level of the heading in the page; 3 by default. */
  headingLevel?: RoutineDayCardHeadingLevel;
  /** The lists of the day, in their order. */
  lists: readonly RoutineDayCardList[];
  /** Runs with the id of the list the person opens; left out, the lists only show. */
  onSelect?: (id: string) => void;
  /** Marks the card as the day of today, with this word, such as "Today". */
  todayLabel?: string;
}

/**
 * One day of a weekly routine: the weekday and its lists, each with the habit it belongs to and
 * how many of its items are done. Opening a list is up to the product.
 */
export function RoutineDayCard({
  action,
  as = 'section',
  className,
  day,
  emptyLabel,
  headingLevel = 3,
  lists,
  onSelect,
  todayLabel,
}: RoutineDayCardProps) {
  const headingId = useId();
  return (
    <Card as={as} aria-labelledby={headingId} padding="sm" className={cn('min-w-0', className)}>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Text as={`h${headingLevel}`} id={headingId} variant="title">
            {day}
          </Text>
          {todayLabel && (
            <StatusPill icon={CalendarDays} tone="info">
              {todayLabel}
            </StatusPill>
          )}
        </div>
        {lists.length === 0 ? (
          <Text variant="bodySm" tone="muted">
            {emptyLabel}
          </Text>
        ) : (
          <ul className="m-0 list-none p-0">
            {lists.map((list) => {
              const row = {
                as: 'li' as const,
                divider: true,
                leading: <CategoryDot color={list.color} />,
                title: list.name,
                description: list.note ? `${list.habit} · ${list.note}` : list.habit,
                value: list.countLabel,
              };
              return onSelect ? (
                <ListRow
                  key={list.id}
                  {...row}
                  control="chevron"
                  onClick={() => onSelect(list.id)}
                />
              ) : (
                <ListRow key={list.id} {...row} />
              );
            })}
          </ul>
        )}
        {action && <div className="flex">{action}</div>}
      </div>
    </Card>
  );
}
