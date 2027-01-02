import { ListRow, Stack } from '@mikairo/ui';
import { CalendarClock, CircleDot, Hourglass, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { habitPlanPath } from '@/features/habits/habit-plan/habit-plan-overview';
import type { SessionBlock } from '@/features/sessions/session-blocks';
import type { BlockView } from '@/features/sessions/use-block-view';
import { DetailDialog } from '@/features/today/detail/detail-dialog';
import { HabitPlanPanel } from '@/features/today/detail/habit-plan-panel';
import type { components } from '@/shared/api/schema.gen';
import { formatInstant } from '@/shared/lib/dates';

type FocusSession = components['schemas']['FocusSession'];

/**
 * The detail of a block (flow 16): its hour, its state, its minutes, the sessions it had and the
 * plan of its habits, with the same button as its card.
 */
export function SessionBlockDialog({
  block,
  view,
  sessions,
  titleOf,
  timeZone,
  onClose,
}: {
  block: SessionBlock;
  view: BlockView;
  /** The closed sessions of the block. */
  sessions: readonly FocusSession[];
  titleOf: (habitId: string) => string;
  timeZone: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['sessions', 'today']);
  const locale = i18n.language;
  const [first, ...others] = block.habits;
  const only = others.length === 0 ? first : undefined;
  return (
    <DetailDialog
      title={block.title}
      path={[]}
      detailTo={only ? habitPlanPath(only) : '/calendar'}
      detailLabel={t(only ? 'today:detail.openPlan' : 'today:detail.openCalendar')}
      action={view.action}
      onClose={onClose}
      tabs={[
        {
          value: 'block',
          label: t('today:detail.tabs.block'),
          panel: (
            <Stack as="ul" gap={1}>
              <ListRow
                as="li"
                icon={CalendarClock}
                title={t('today:detail.hour')}
                value={new Intl.DateTimeFormat(locale, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
                  timeZone,
                }).formatRange(new Date(block.start_at), new Date(block.end_at))}
                {...(view.notice ? { description: view.notice } : {})}
              />
              <ListRow
                as="li"
                icon={CircleDot}
                title={t('today:detail.status')}
                value={t(`blocks.state.${view.state}`)}
                {...(view.chip ? { description: view.chip } : {})}
              />
              <ListRow as="li" icon={Hourglass} title={t('blocks.time')} value={view.time} />
              <ListRow
                as="li"
                icon={Target}
                title={t('blocks.habits', { count: block.habits.length })}
                value={block.habits.map(titleOf).join(' · ')}
              />
              {sessions.map((session) => (
                <ListRow
                  key={session.id}
                  as="li"
                  control="chevron"
                  title={t('blocks.sessionAt', {
                    time: formatInstant(session.started_at, timeZone, locale, {
                      hour: 'numeric',
                      minute: '2-digit',
                    }),
                  })}
                  description={t(`list.status.${session.status}`)}
                  value={t('past.minutes', { minutes: Math.floor(session.focused_seconds / 60) })}
                  asChild
                >
                  <RouterLink to={`/sessions/${session.id}/summary`} onClick={onClose} />
                </ListRow>
              ))}
            </Stack>
          ),
        },
        ...block.habits.map((id) => ({
          value: `plan-${id}`,
          label: only
            ? t('today:detail.tabs.plan')
            : t('today:detail.tabs.planOf', { habit: titleOf(id) }),
          panel: <HabitPlanPanel habit={{ id, title: titleOf(id) }} onLeave={onClose} />,
        })),
      ]}
    />
  );
}
