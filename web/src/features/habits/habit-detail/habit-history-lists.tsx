import {
  ListRow,
  ListSection,
  type ListSectionHeadingLevel,
  LogRow,
  Pagination,
  PeriodResultRow,
  type PeriodResultRowFreezeProps,
  Stack,
} from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { useHistoryFilter } from '@/features/habits/habit-detail/use-history-filter';
import type { HabitLog, PeriodResult } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { usePages } from '@/shared/hooks/use-pages';
import { formatLocalDate } from '@/shared/lib/dates';

/** The rows of a history on a page and in a dialog (`web/docs/frontend-architecture.md`, "History"). */
const PAGE_ROWS = 10;
const DIALOG_ROWS = 6;

const shortDate = { day: 'numeric', month: 'short' } as const;

type Measured = Pick<Habit, 'currency' | 'extra_unit' | 'kind' | 'unit'>;

/** The closed results of a habit, in pages; on its page (`full`) with a filter by result. */
export function HabitResults({
  habit,
  results,
  headingLevel = 'h2',
  full = false,
}: {
  habit: Measured;
  results: readonly PeriodResult[];
  headingLevel?: ListSectionHeadingLevel;
  full?: boolean;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'onboarding']);
  const locale = i18n.language;
  const date = (value: string) => formatLocalDate(value, locale, shortDate);
  const stateName = (state: PeriodResult['state']) =>
    t(`page.${habit.kind === 'negative' ? 'stateQuit' : 'state'}.${state}`);
  const { filtered, filter } = useHistoryFilter({
    rows: results,
    kindOf: ({ state }) => state,
    label: t('history.byResult'),
    nameOf: stateName,
    onChange: () => goTo(1),
  });
  const { shown, pagination, goTo } = usePages(
    filtered,
    full ? PAGE_ROWS : DIALOG_ROWS,
    t('history.resultPages'),
  );
  return (
    <Stack gap={4}>
      {full ? filter : null}
      <ListSection title={t('page.results')} headingLevel={headingLevel}>
        {results.length === 0 ? (
          <ListRow as="li" title={t('page.noResults')} />
        ) : (
          shown.map((result, index) => {
            const freeze: PeriodResultRowFreezeProps = result.protected_by_freeze
              ? { protectedByFreeze: true, freezeLabel: t('page.freeze') }
              : {};
            return (
              <PeriodResultRow
                key={result.id}
                as="li"
                divider={index < shown.length - 1}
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
                stateLabel={stateName(result.state)}
                total={amountText(result.total_value, habit.unit, habit.currency, t, locale)}
                compliance={t('page.compliance', { value: Math.round(result.compliance_pct) })}
                streak={{ count: result.streak_after, label: t('kpi.current') }}
                {...freeze}
              />
            );
          })
        )}
      </ListSection>
      <Pagination {...pagination} />
    </Stack>
  );
}

/** The logs of a habit, in pages; on its page (`full`) with a filter by source. */
export function HabitLogs({
  habit,
  logs,
  headingLevel = 'h2',
  full = false,
}: {
  habit: Measured;
  logs: readonly HabitLog[];
  headingLevel?: ListSectionHeadingLevel;
  full?: boolean;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm', 'onboarding']);
  const amount = (value: number, unit = habit.unit) =>
    amountText(value, unit, habit.currency, t, i18n.language);
  const { filtered, filter } = useHistoryFilter({
    rows: logs,
    kindOf: ({ source }) => source,
    label: t('history.bySource'),
    nameOf: (source) => t(`page.source.${source}`),
    onChange: () => goTo(1),
  });
  const { shown, pagination, goTo } = usePages(
    filtered,
    full ? PAGE_ROWS : DIALOG_ROWS,
    t('history.logPages'),
  );
  return (
    <Stack gap={4}>
      {full ? filter : null}
      <ListSection title={t('history.title')} headingLevel={headingLevel}>
        {logs.length === 0 ? (
          <ListRow as="li" title={t('noHistory')} />
        ) : (
          shown.map((log, index) => (
            <LogRow
              key={log.id}
              as="li"
              divider={index < shown.length - 1}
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
      <Pagination {...pagination} />
    </Stack>
  );
}
