import {
  ListRow,
  ListSection,
  LogRow,
  PeriodResultRow,
  type PeriodResultRowFreezeProps,
  Skeleton,
  SkeletonRegion,
} from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { useHabitHistory, useHabitLogs } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { addDaysLocal, formatLocalDate } from '@/shared/lib/dates';

const HISTORY_DAYS = 90;
const LOG_DAYS = 30;
const shortDate = { day: 'numeric', month: 'short' } as const;

/** The History tab of the habit detail (flow 07): closed results, then the latest logs. */
export function HabitHistory({ habit, today }: { habit: Habit; today: string }) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm']);
  const locale = i18n.language;
  const history = useHabitHistory(habit.id, addDaysLocal(today, -HISTORY_DAYS), today);
  const logs = useHabitLogs(habit.id, addDaysLocal(today, -LOG_DAYS), today);
  const amount = (value: number, unit = habit.unit) =>
    amountText(value, unit, habit.currency, t, locale);
  const date = (value: string) => formatLocalDate(value, locale, shortDate);

  const results = (history.data ?? [])
    .filter((result) => result.is_primary)
    .sort((a, b) => b.period_start.localeCompare(a.period_start));
  const entries = (logs.data ?? []).filter((log) => !log.is_deleted);
  const loading = (
    <SkeletonRegion label={t('page.loading')}>
      <Skeleton />
    </SkeletonRegion>
  );

  return (
    <>
      {history.isPending ? (
        loading
      ) : (
        <ListSection title={t('page.results')} headingLevel="h2">
          {results.length === 0 ? (
            <ListRow as="li" title={t('page.noResults')} />
          ) : (
            results.map((result, index) => {
              const freeze: PeriodResultRowFreezeProps = result.protected_by_freeze
                ? { protectedByFreeze: true, freezeLabel: t('page.freeze') }
                : {};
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
                  total={amount(result.total_value)}
                  compliance={t('page.compliance', { value: Math.round(result.compliance_pct) })}
                  streak={{ count: result.streak_after, label: t('kpi.current') }}
                  {...freeze}
                />
              );
            })
          )}
        </ListSection>
      )}
      {logs.isPending ? (
        loading
      ) : (
        <ListSection title={t('history.title')} headingLevel="h2">
          {entries.length === 0 ? (
            <ListRow as="li" title={t('noHistory')} />
          ) : (
            entries.map((log, index) => (
              <LogRow
                key={log.id}
                as="li"
                divider={index < entries.length - 1}
                source={log.source}
                sourceLabel={t(`page.source.${log.source}`)}
                value={amount(log.value)}
                when={date(log.local_date)}
                {...(log.moment ? { moment: t(`habitForm:create.measure.${log.moment}`) } : {})}
                {...(log.note ? { note: log.note } : {})}
                {...(log.extra_value !== null && habit.extra_unit
                  ? { extra: amount(log.extra_value, habit.extra_unit) }
                  : {})}
              />
            ))
          )}
        </ListSection>
      )}
    </>
  );
}
