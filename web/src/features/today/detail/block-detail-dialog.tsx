import { ListRow, Stack, Text } from '@mikairo/ui';
import { CalendarClock, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { habitPlanPath } from '@/features/habits/habit-plan/habit-plan-overview';
import { type DetailAction, DetailDialog } from '@/features/today/detail/detail-dialog';
import { HabitPlanPanel } from '@/features/today/detail/habit-plan-panel';
import { progressOf } from '@/features/today/today-habit-progress';
import type { Today, TodayHabit } from '@/features/today/use-today';

/**
 * The detail of a calendar block of Today (flow 08): its hour, how each habit it counts for goes,
 * and the plan of each one, which is what the block is for (flow 15).
 */
export function BlockDetailDialog({
  block,
  habits,
  timeZone,
  notice,
  action,
  onClose,
}: {
  block: Today['calendar_blocks'][number];
  /** The habits of the block that show in Today. */
  habits: readonly TodayHabit[];
  timeZone: string;
  /** The blocks it overlaps, in words. */
  notice?: string | undefined;
  /** The button of its card. */
  action: DetailAction;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['today', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const only = habits.length === 1 ? habits[0]?.habit : undefined;
  return (
    <DetailDialog
      title={block.title}
      path={[]}
      detailTo={only ? habitPlanPath(only.id) : '/calendar'}
      detailLabel={t(only ? 'detail.openPlan' : 'detail.openCalendar')}
      action={action}
      onClose={onClose}
      tabs={[
        {
          value: 'block',
          label: t('detail.tabs.block'),
          panel: (
            <Stack gap={3}>
              <Stack as="ul" gap={1}>
                <ListRow
                  as="li"
                  icon={CalendarClock}
                  title={t('detail.hour')}
                  value={new Intl.DateTimeFormat(locale, {
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone,
                  }).formatRange(new Date(block.start_at), new Date(block.end_at))}
                  {...(notice ? { description: notice } : {})}
                />
                {habits.map((item) => (
                  <ListRow
                    key={item.habit.id}
                    as="li"
                    icon={Target}
                    title={item.habit.title}
                    description={progressOf(item, t, locale).summary}
                  />
                ))}
              </Stack>
              {habits.length === 0 ? <Text tone="muted">{t('blocks.noHabit')}</Text> : null}
            </Stack>
          ),
        },
        ...habits.map(({ habit }) => ({
          value: `plan-${habit.id}`,
          label: only ? t('detail.tabs.plan') : t('detail.tabs.planOf', { habit: habit.title }),
          panel: <HabitPlanPanel habit={habit} onLeave={onClose} />,
        })),
      ]}
    />
  );
}
