import {
  ListRow,
  ListSection,
  type ListSectionHeadingLevel,
  LogRow,
  PeriodResultRow,
  type PeriodResultRowFreezeProps,
} from '@mikairo/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { HabitLog, PeriodResult } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { formatLocalDate } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short' } as const;

type Measured = Pick<Habit, 'currency' | 'extra_unit' | 'unit'>;

/** The closed results of a habit. */
export function HabitResults({
  habit,
  results,
  headingLevel = 'h2',
  extrasOf,
}: {
  habit: Measured;
  results: readonly PeriodResult[];
  headingLevel?: ListSectionHeadingLevel;
  /** A note and an action on a result, such as the freeze that can still protect it. */
  extrasOf?: (result: PeriodResult) => { note?: string; action?: ReactNode };
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'onboarding']);
  const locale = i18n.language;
  const date = (value: string) => formatLocalDate(value, locale, shortDate);
  return (
    <ListSection title={t('page.results')} headingLevel={headingLevel}>
      {results.length === 0 ? (
        <ListRow as="li" title={t('page.noResults')} />
      ) : (
        results.map((result, index) => {
          const freeze: PeriodResultRowFreezeProps = result.protected_by_freeze
            ? { protectedByFreeze: true, freezeLabel: t('page.freeze') }
            : {};
          const { note, action } = extrasOf?.(result) ?? {};
          return (
            <PeriodResultRow
              key={result.id}
              as="li"
              divider={index < results.length - 1}
              locale={locale}
              period={
                result.period_start === result.period_end
                  ? date(result.period_start)
                  : t('page.range', {
                      start: date(result.period_start),
                      end: date(result.period_end),
                    })
              }
              state={result.state}
              stateLabel={t(`page.state.${result.state}`)}
              total={amountText(result.total_value, habit.unit, habit.currency, t, locale)}
              compliance={t('page.compliance', { value: Math.round(result.compliance_pct) })}
              streak={{ count: result.streak_after, label: t('kpi.current') }}
              note={note}
              action={action}
              {...freeze}
            />
          );
        })
      )}
    </ListSection>
  );
}

/** The logs of a habit. */
export function HabitLogs({
  habit,
  logs,
  headingLevel = 'h2',
}: {
  habit: Measured;
  logs: readonly HabitLog[];
  headingLevel?: ListSectionHeadingLevel;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm', 'onboarding']);
  const amount = (value: number, unit = habit.unit) =>
    amountText(value, unit, habit.currency, t, i18n.language);
  return (
    <ListSection title={t('history.title')} headingLevel={headingLevel}>
      {logs.length === 0 ? (
        <ListRow as="li" title={t('noHistory')} />
      ) : (
        logs.map((log, index) => (
          <LogRow
            key={log.id}
            as="li"
            divider={index < logs.length - 1}
            source={log.source}
            sourceLabel={t(`page.source.${log.source}`)}
            value={amount(log.value)}
            when={formatLocalDate(log.local_date, i18n.language, shortDate)}
            {...(log.moment ? { moment: t(`habitForm:create.measure.${log.moment}`) } : {})}
            {...(log.note ? { note: log.note } : {})}
            {...(log.extra_value !== null && habit.extra_unit
              ? { extra: amount(log.extra_value, habit.extra_unit) }
              : {})}
          />
        ))
      )}
    </ListSection>
  );
}
