import { ListRow, ListSection, Stack, toast } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Branch } from '@/features/habits/habit-list/habit-groups';
import { moneyFactor } from '@/features/onboarding/first-habit';
import { TimeSheet } from '@/features/stopwatch/stop-sheet';
import { asksAmount } from '@/features/stopwatch/stopwatch-time';
import { TimeDetailDialog } from '@/features/stopwatch/time-detail-dialog';
import { withoutProgress } from '@/features/stopwatch/timed-items';
import type { TimedLog } from '@/features/stopwatch/timed-logs';
import type { StopInput } from '@/features/stopwatch/use-stopwatch';
import { useTimeList } from '@/features/stopwatch/use-time-list';
import type { useLogActions } from '@/features/today/use-today';
import { formatInstant, formatLocalDate } from '@/shared/lib/dates';

const OFFERED = ['stopwatch', 'manual'] as const;

/** The amount of a log as the person types it: USD is stored in cents. */
const factorOf = ({ unit, currency }: TimedLog['habit']) => moneyFactor(unit, currency ?? 'cop');

/**
 * The times of the days before today (flow 09), as every history of the app: rows, the newest
 * first, with one filter and ten a page. A row opens its log, to edit or delete it; a past day
 * takes no new one (R1).
 */
export function TimeHistory({
  times,
  branches,
  timeZone,
  saveLog,
  removeLog,
}: {
  /** The latest first. */
  times: readonly TimedLog[];
  branches: ReadonlyMap<string, Branch>;
  timeZone: string;
} & Pick<ReturnType<typeof useLogActions>, 'removeLog' | 'saveLog'>) {
  const { t, i18n } = useTranslation(['stopwatch', 'today', 'habitDetail', 'common']);
  const locale = i18n.language;
  const [openedId, setOpenedId] = useState<string>();
  const [edited, setEdited] = useState<TimedLog>();
  // A sync may take the log away while its detail is open.
  const opened = times.find(({ log }) => log.id === openedId);
  const { count, filter, rows, pages } = useTimeList({
    times,
    branches,
    offered: OFFERED,
    detailOf: ({ log }) => [
      formatLocalDate(log.local_date, locale, { day: 'numeric', month: 'short', year: 'numeric' }),
      formatInstant(log.client_created_at, timeZone, locale, {
        hour: 'numeric',
        minute: '2-digit',
      }),
      t(`habitDetail:page.source.${log.source}`),
    ],
    openOf: ({ log }) => {
      return () => setOpenedId(log.id);
    },
    pagesLabel: t('history.pages'),
  });

  const itemOf = ({ habit, log }: TimedLog) =>
    withoutProgress(habit, branches.get(habit.subcategory), log.local_date);

  const save = (time: TimedLog, { minutes, value, moment, note }: StopInput) => {
    const { habit, log } = time;
    const main = habit.unit === 'minutes';
    const factor = factorOf(habit);
    // An amount left as it was keeps its decimals, which the field does not take.
    const amount =
      !asksAmount(habit) || value === null || value === log.value / factor
        ? log.value
        : Math.round(value * factor);
    return saveLog(
      itemOf(time),
      {
        value: main ? minutes : amount,
        // Without its extra unit any more, the habit takes no extra value.
        extraValue: main ? (habit.extra_unit ? log.extra_value : null) : minutes,
        moment,
        note: note.trim(),
        localDate: log.local_date,
      },
      log,
    ).then(
      () => {
        setEdited(undefined);
        toast(t('history.saved'));
      },
      // The sheet stays open with what was typed.
      () => toast(t('history.saveFailed'), { tone: 'info' }),
    );
  };

  return (
    <Stack gap={4}>
      {filter}
      <ListSection
        title={t('views.past')}
        {...(count > 0 ? { footer: t('times.count', { count }) } : {})}
      >
        {count === 0 ? (
          <ListRow as="li" title={t(times.length === 0 ? 'history.empty' : 'history.none')} />
        ) : (
          rows
        )}
      </ListSection>
      {pages}
      {opened ? (
        <TimeDetailDialog
          time={opened}
          timeZone={timeZone}
          onEdit={() => setEdited(opened)}
          onDelete={() => {
            removeLog(itemOf(opened), opened.log).then(
              () => toast(t('today:sheet.logs.deleted')),
              () => toast(t('today:sheet.logs.deleteFailed'), { tone: 'info' }),
            );
          }}
          onClose={() => setOpenedId(undefined)}
        />
      ) : null}
      {edited ? (
        <TimeSheet
          habit={edited.habit}
          title={t('today:sheet.logs.editing', { habit: edited.habit.title })}
          about={t('history.editing', {
            date: formatLocalDate(edited.log.local_date, locale, {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }),
          })}
          cancelLabel={t('common:actions.cancel')}
          initial={{
            minutes: edited.minutes,
            value: asksAmount(edited.habit) ? edited.log.value / factorOf(edited.habit) : null,
            // The habit may no longer have that moment, which the API would refuse.
            moment:
              edited.log.moment && edited.habit.moments?.includes(edited.log.moment)
                ? edited.log.moment
                : null,
            note: edited.log.note ?? '',
          }}
          onClose={() => setEdited(undefined)}
          onSave={(input) => save(edited, input)}
        />
      ) : null}
    </Stack>
  );
}
