import { Pagination, Stack } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { HabitPeriod } from '@/features/habits/habit-detail/habit-periods';
import { PeriodList } from '@/features/habits/habit-detail/period-list';
import { PeriodLogsDialog } from '@/features/habits/habit-detail/period-logs-dialog';
import { useEveryPeriod } from '@/features/habits/habit-detail/use-habit-periods';
import { usePeriodText } from '@/features/habits/habit-detail/use-period-text';
import type { PeriodResult } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import { HistoryFilter } from '@/shared/filters/history-filter';
import { usePages } from '@/shared/hooks/use-pages';
import type { LocalDate } from '@/shared/lib/dates';

const ROWS = 10;

/** From the best to the worst, as the filter lists them. */
const RESULTS = ['target', 'approved_target', 'partial', 'approved', 'minimum', 'failed'] as const;

/**
 * The History tab of the habit detail (flow 07), as every history of the app: a row per period from
 * its first day, the newest first, with one filter, ten a page. A row opens the logs of its period.
 */
export function HabitHistory({ habit, today }: { habit: Habit; today: LocalDate }) {
  const { t } = useTranslation('habitDetail');
  const text = usePeriodText(habit, today);
  const { periods = [], loading, error, refetch } = useEveryPeriod(habit, today);
  const [picked, setPicked] = useState<PeriodResult['state']>();
  const [opened, setOpened] = useState<HabitPeriod>();

  // A day and a week do not end in the same results: only the ones this habit has.
  const options = RESULTS.filter((state) => periods.some((period) => period.state === state));
  // A result that goes away with its last period filters nothing.
  const result = options.find((state) => state === picked);
  const filtered = periods.filter((period) => !result || period.state === result);
  const { shown, pagination, goTo } = usePages(filtered, ROWS, t('history.pages'));

  return (
    <>
      <DetailPanel loading={loading} error={error} onRetry={refetch}>
        {error && periods.length === 0 ? null : (
          <Stack gap={4}>
            {options.length > 1 ? (
              <HistoryFilter
                label={t('history.byResult')}
                allLabel={t('history.all')}
                options={options.map((value) => ({ value, label: text.stateName(value) }))}
                value={result}
                onChange={(value) => {
                  setPicked(value);
                  goTo(1);
                }}
              />
            ) : null}
            <PeriodList
              habit={habit}
              periods={shown}
              today={today}
              empty={t('progress.noPeriods')}
              {...(filtered.length > 0
                ? { footer: t('history.count', { count: filtered.length }) }
                : {})}
              onOpen={setOpened}
            />
            <Pagination {...pagination} />
          </Stack>
        )}
      </DetailPanel>
      {opened ? (
        <PeriodLogsDialog
          habit={habit}
          period={opened}
          today={today}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </>
  );
}
