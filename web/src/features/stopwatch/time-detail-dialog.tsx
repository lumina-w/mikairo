import { ListRow, Stack } from '@mikairo/ui';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { asksAmount } from '@/features/stopwatch/stopwatch-time';
import type { TimedLog } from '@/features/stopwatch/timed-logs';
import { DetailDialog } from '@/features/today/detail/detail-dialog';
import { formatInstant, formatLocalDate } from '@/shared/lib/dates';

/**
 * One time of a past day (flow 09): what it holds, its edit and its delete, and the link to its
 * habit. As the API rules, a log can always be deleted, but not edited once its habit is archived
 * (R8) or takes its time from focus sessions (R16).
 */
export function TimeDetailDialog({
  time: { habit, log, minutes },
  timeZone,
  onEdit,
  onDelete,
  onClose,
}: {
  time: TimedLog;
  timeZone: string;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['stopwatch', 'today', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const extra = habit.unit === 'minutes' && habit.extra_unit ? log.extra_value : null;
  const amount = asksAmount(habit)
    ? amountText(log.value, habit.unit, habit.currency, t, locale)
    : habit.extra_unit && extra !== null
      ? amountText(extra, habit.extra_unit, habit.currency, t, locale)
      : undefined;
  const facts = [
    { title: t('history.time'), value: amountText(minutes, 'minutes', null, t, locale) },
    ...(amount ? [{ title: t('stopSheet.value'), value: amount }] : []),
    {
      title: t('history.day'),
      value: formatLocalDate(log.local_date, locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    },
    {
      title: t('history.loggedAt'),
      value: formatInstant(log.client_created_at, timeZone, locale, {
        hour: 'numeric',
        minute: '2-digit',
      }),
    },
    { title: t('times.filter'), value: t(`habitDetail:page.source.${log.source}`) },
    ...(log.moment
      ? [{ title: t('stopSheet.moment'), value: t(`today:card.segments.${log.moment}`) }]
      : []),
  ];
  return (
    <DetailDialog
      title={habit.title}
      path={[]}
      detailTo={`/habits/${habit.id}`}
      detailLabel={t('history.seeHabit')}
      action={{
        label: t('today:sheet.logs.edit'),
        icon: Pencil,
        onSelect: onEdit,
        disabledReason:
          habit.status === 'archived'
            ? t('history.archived')
            : habit.link_type === 'calendar'
              ? t('history.sessions')
              : undefined,
      }}
      secondary={{ label: t('today:sheet.logs.delete'), icon: Trash2, onSelect: onDelete }}
      onClose={onClose}
      tabs={[
        {
          value: 'log',
          label: habit.title,
          panel: (
            <Stack as="ul" gap={1}>
              {facts.map((fact) => (
                <ListRow key={fact.title} as="li" divider title={fact.title} value={fact.value} />
              ))}
              {log.note ? (
                <ListRow as="li" divider title={t('stopSheet.note')} description={log.note} />
              ) : null}
            </Stack>
          ),
        },
      ]}
    />
  );
}
