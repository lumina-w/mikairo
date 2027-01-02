import { ListRow, ListSection, type ListSectionHeadingLevel, StatusPill } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import type { HabitPeriod } from '@/features/habits/habit-detail/habit-periods';
import { type Measured, usePeriodText } from '@/features/habits/habit-detail/use-period-text';
import type { LocalDate } from '@/shared/lib/dates';

/** A row per period: when it was, what was logged in it and how it ended. */
export function PeriodList({
  habit,
  periods,
  today,
  empty,
  footer,
  headingLevel = 'h2',
  onOpen,
}: {
  habit: Measured;
  /** The newest first. */
  periods: readonly HabitPeriod[];
  today: LocalDate;
  /** What it says without any. */
  empty: string;
  footer?: string;
  headingLevel?: ListSectionHeadingLevel;
  /** Opens what was logged in the period; left out, the rows are only read. */
  onOpen?: (period: HabitPeriod) => void;
}) {
  const { t } = useTranslation('habitDetail');
  const text = usePeriodText(habit, today);
  return (
    <ListSection
      title={t('history.title')}
      headingLevel={headingLevel}
      {...(footer ? { footer } : {})}
    >
      {periods.length === 0 ? (
        <ListRow as="li" title={empty} />
      ) : (
        periods.map((period) => {
          const { icon, tone, label } = text.mark(period);
          return (
            <ListRow
              key={period.id}
              as="li"
              divider
              title={text.name(period)}
              description={[
                text.amount(period.total),
                ...(period.frozen ? [t('page.freeze')] : []),
              ].join(' · ')}
              trailing={
                <StatusPill icon={icon} tone={tone}>
                  {label}
                </StatusPill>
              }
              {...(onOpen ? { control: 'chevron' as const, onClick: () => onOpen(period) } : {})}
            />
          );
        })
      )}
    </ListSection>
  );
}
