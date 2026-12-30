import { Stack } from '@mikairo/ui';
import { Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { HabitLogs, HabitResults } from '@/features/habits/habit-detail/habit-history-lists';
import { HabitRules } from '@/features/habits/habit-detail/habit-rules';
import { BestStreakKpi, CompletionKpi, HabitTrend } from '@/features/habits/habit-detail/habit-stats';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import {
  type DetailAction,
  DetailDialog,
  DetailPanel,
} from '@/features/today/detail/detail-dialog';
import { HabitDayPanel } from '@/features/today/detail/habit-day';
import { useHabitWeek } from '@/features/today/detail/use-habit-week';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import type { HabitDay } from '@/features/today/use-habit-day';
import type { TodayHabit } from '@/features/today/use-today';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

const shortDay = { weekday: 'short', day: 'numeric' } as const;

/**
 * The detail of a habit of Today (flow 08): how it goes on the day on screen, its week, its last
 * seven days and its rules. A habit to quit is read against its limit.
 */
export function HabitDetailDialog({
  item,
  day,
  when,
  habitDay,
  onClose,
}: {
  item: TodayHabit;
  /** The day on screen: the history ends on it. */
  day: LocalDate;
  when: DayOnScreen;
  /** The status and the actions of the card, which the detail shares. */
  habitDay: HabitDay;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['today', 'habitForm']);
  const locale = i18n.language;
  const { habit, period } = item;
  const tree = useLifeTree();
  const branch = branchesOf(tree.data ?? []).get(habit.subcategory);
  const { habit: full, stats, history } = useHabitWeek(habit.id, day, when === 'today');

  // One action: the sheet for an amount, the first answer, or the way back from an answer.
  const main = habitDay.actions.find(({ id }) => id === 'log') ?? habitDay.actions[0];
  const action: DetailAction | undefined =
    main?.id === 'change'
      ? { label: t('card.clear'), icon: Undo2, onSelect: habitDay.clear }
      : main;

  // Only the rule of a daily habit is on the scale of the points of the week, one per day.
  const line =
    period.horizon === 'day' && habit.unit !== 'yes_no' && period.minimum > 0
      ? [
          {
            label: t(`habitForm:create.measure.${habit.kind === 'negative' ? 'limit' : 'minimum'}`),
            value: period.minimum,
          },
        ]
      : [];

  return (
    <DetailDialog
      title={habit.title}
      path={
        branch
          ? [branch.area, branch.category, branch.subcategory].map((step) => nameIn(step, locale))
          : []
      }
      detailTo={`/habits/${habit.id}`}
      action={action}
      onClose={onClose}
      tabs={[
        {
          value: 'day',
          label: when === 'today' ? t('detail.tabs.today') : formatLocalDate(day, locale, shortDay),
          panel: <HabitDayPanel item={item} day={day} when={when} habitDay={habitDay} />,
        },
        {
          value: 'progress',
          label: t('detail.tabs.progress'),
          panel: (
            <DetailPanel
              loading={!stats.data && !stats.error}
              error={stats.error}
              onRetry={stats.refetch}
            >
              {stats.data ? (
                <>
                  <HabitTrend habit={habit} stats={stats.data} guides={line} />
                  <Stack direction="horizontal" gap={3} wrap>
                    <CompletionKpi stats={stats.data} />
                    <BestStreakKpi best={stats.data.best_streak} />
                  </Stack>
                </>
              ) : null}
            </DetailPanel>
          ),
        },
        {
          value: 'history',
          label: t('detail.tabs.history'),
          empty:
            !history.loading &&
            !history.error &&
            !history.results?.length &&
            !history.logs?.length,
          panel: (
            <DetailPanel
              loading={history.loading}
              error={history.error}
              onRetry={history.refetch}
            >
              {history.results ? (
                <HabitResults habit={habit} results={history.results} headingLevel="h3" />
              ) : null}
              {history.logs ? (
                <HabitLogs habit={habit} logs={history.logs} headingLevel="h3" />
              ) : null}
            </DetailPanel>
          ),
        },
        {
          value: 'rules',
          label: t('detail.tabs.rules'),
          panel: (
            <DetailPanel
              loading={!full.data && !full.error}
              error={full.error}
              onRetry={full.refetch}
            >
              {full.data ? <HabitRules habit={full.data} brief /> : null}
            </DetailPanel>
          ),
        },
      ]}
    />
  );
}
