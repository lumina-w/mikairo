import { Dialog, ListRow, ListSection, LogRow, Pagination, Stack, StatusPill } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import type { HabitPeriod } from '@/features/habits/habit-detail/habit-periods';
import { mergeLogs } from '@/features/habits/habit-detail/merge-logs';
import { type Measured, usePeriodText } from '@/features/habits/habit-detail/use-period-text';
import { type HabitLog, useEveryLog } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import { usePages } from '@/shared/hooks/use-pages';
import { formatInstant, formatLocalDate, type LocalDate, todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

const ROWS = 6;

/** The logs of a period, the ones of this device included, the newest first. */
function usePeriodLogs(habit: string, { start, end }: HabitPeriod) {
  const server = useEveryLog(habit, start, end);
  const local = useLiveQuery(
    () =>
      db.habit_logs
        .where('[habit+local_date]')
        .between([habit, start], [habit, end], true, true)
        .toArray(),
    [habit, start, end],
  );
  return {
    logs: mergeLogs(server.data ?? [], local ?? []),
    loading: server.isPending || local === undefined,
    error: server.data ? null : server.error,
    refetch: () => void server.refetch(),
  };
}

/** What was logged in one period of the history, over it. */
export function PeriodLogsDialog({
  habit,
  period,
  today,
  onClose,
}: {
  habit: Measured & Pick<Habit, 'id'>;
  period: HabitPeriod;
  today: LocalDate;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm', 'onboarding']);
  const timezone = useMe().data?.timezone ?? 'UTC';
  const text = usePeriodText(habit, today);
  const { logs, loading, error, refetch } = usePeriodLogs(habit.id, period);
  const { shown, pagination } = usePages(logs, ROWS, t('history.logPages'));
  const mark = text.mark(period);

  /** The day in a longer period, and the time unless it was logged on another day. */
  const whenOf = (log: HabitLog) => {
    const day = formatLocalDate(log.local_date, i18n.language, { day: 'numeric', month: 'short' });
    if (todayIn(timezone, new Date(log.client_created_at)) !== log.local_date) return day;
    const time = formatInstant(log.client_created_at, timezone, i18n.language, {
      hour: 'numeric',
      minute: '2-digit',
    });
    return period.start === period.end ? time : `${day}, ${time}`;
  };

  return (
    <Dialog
      open
      title={text.name(period)}
      description={text.amount(period.total)}
      closeLabel={t('page.closeDialog')}
      onClose={onClose}
    >
      <Stack gap={4}>
        <Stack direction="horizontal" gap={2} wrap>
          <StatusPill icon={mark.icon} tone={mark.tone}>
            {mark.label}
          </StatusPill>
        </Stack>
        <DetailPanel loading={loading} error={error} onRetry={refetch}>
          {/* Without an answer, "nothing logged" would be a guess. */}
          {error && logs.length === 0 ? null : (
            <>
              <ListSection title={t('history.logs')} headingLevel="h3">
                {logs.length === 0 ? (
                  <ListRow as="li" title={t('history.noLogs')} />
                ) : (
                  shown.map((log) => (
                    <LogRow
                      key={log.id}
                      as="li"
                      divider
                      source={log.source}
                      sourceLabel={t(`page.source.${log.source}`)}
                      value={text.amount(log.value)}
                      when={whenOf(log)}
                      {...(log.moment
                        ? { moment: t(`habitForm:create.measure.${log.moment}`) }
                        : {})}
                      {...(log.note ? { note: log.note } : {})}
                      {...(log.extra_value !== null && habit.extra_unit
                        ? { extra: text.amount(log.extra_value, habit.extra_unit) }
                        : {})}
                    />
                  ))
                )}
              </ListSection>
              <Pagination {...pagination} />
            </>
          )}
        </DetailPanel>
      </Stack>
    </Dialog>
  );
}
