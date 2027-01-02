import { Dialog, Skeleton, SkeletonRegion, Stack, Tabs, Text } from '@mikairo/ui';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { askToLeave } from '@/app/layout/timer-lock-store';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { HabitRules } from '@/features/habits/habit-detail/habit-rules';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { discardRun } from '@/features/stopwatch/open-run';
import { withoutProgress } from '@/features/stopwatch/timed-items';
import { useTimedHabits } from '@/features/stopwatch/use-stopwatch';
import { useStopwatchRun } from '@/features/stopwatch/use-stopwatch-run';
import { HabitDayPanel } from '@/features/today/detail/habit-day';
import { useHabitDay } from '@/features/today/use-habit-day';
import { type TodayHabit, useToday } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { deviceTimeZone, type LocalDate, todayIn } from '@/shared/lib/dates';

type Habit = components['schemas']['Habit'];

/**
 * The window of the stopwatch (flow 09), over any screen: the time of a habit with its buttons,
 * and its day with its rules. With `locked`, the run started on this device, so the X and Escape
 * ask before they lose its time. A run of another habit shows first, since only one is open at a
 * time.
 */
export function StopwatchDialog({
  habit: picked,
  locked,
  onClose,
}: {
  /** The habit it was opened for; none when the open run brought it up. */
  habit: { id: string; title: string } | undefined;
  locked: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation('stopwatch');
  const habits = useTimedHabits();
  // With another habit's run out of the way, the one it was opened for can start.
  const onEnded = (habitId: string) => {
    if (!picked || picked.id === habitId) onClose();
  };
  const { run, habit, panel, sheet, covered } = useStopwatchRun({
    picked: habits?.find((item) => item.id === picked?.id),
    onSaved: onEnded,
    onLeave: (open) =>
      askToLeave(
        locked
          ? {}
          : {
              timer: {
                startedAt: open.started_at,
                leave: async () => {
                  await discardRun(open.id);
                  onEnded(open.habit);
                },
              },
            },
      ),
  });
  return createPortal(
    <>
      <Dialog
        open={!covered}
        title={t('page.title')}
        closeLabel={t('dialog.close')}
        onClose={() => (locked ? askToLeave() : onClose())}
      >
        {run === undefined || !habits ? (
          <SkeletonRegion label={t('page.loading')}>
            <Skeleton />
            <Skeleton />
          </SkeletonRegion>
        ) : (
          <Tabs
            aria-label={t('dialog.tabs.label')}
            invalidLabel={t('tabsInvalid')}
            keepInParts
            items={[
              {
                value: 'time',
                label: t('dialog.tabs.time'),
                panel: (
                  <Stack gap={4}>
                    {run && picked && run.habit !== picked.id ? (
                      <Text as="p" variant="bodySm">
                        {t('dialog.other', { running: habit?.title ?? '', habit: picked.title })}
                      </Text>
                    ) : null}
                    {panel}
                  </Stack>
                ),
              },
              {
                value: 'day',
                label: t('dialog.tabs.day'),
                panel: habit ? <HabitToday habit={habit} /> : null,
              },
            ]}
          />
        )}
      </Dialog>
      {sheet}
    </>,
    document.body,
  );
}

/** How the habit goes today and its rules, as the detail of Today says them. */
function HabitToday({ habit }: { habit: Habit }) {
  const day = todayIn(useMe().data?.timezone ?? deviceTimeZone());
  const tree = useLifeTree();
  const today = useToday().data;
  // A cached Today may be from another day, whose progress is not the one of today.
  const item =
    (today?.date === day ? today.habits.find((entry) => entry.habit.id === habit.id) : undefined) ??
    withoutProgress(habit, branchesOf(tree.data ?? []).get(habit.subcategory), day);
  return (
    <Stack gap={4}>
      <HabitDayOf item={item} day={day} />
      <HabitRules habit={habit} brief />
    </Stack>
  );
}

const nothing = () => undefined;

/** Only what the day says: its ways to log stay out of the window. */
function HabitDayOf({ item, day }: { item: TodayHabit; day: LocalDate }) {
  const habitDay = useHabitDay({
    item,
    day,
    when: 'today',
    onServing: nothing,
    onOpenSheet: nothing,
  });
  return <HabitDayPanel item={item} day={day} when="today" habitDay={habitDay} />;
}
