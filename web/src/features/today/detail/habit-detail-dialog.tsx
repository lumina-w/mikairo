import { Stack, Text } from '@mikairo/ui';
import { Eye, EyeOff, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { HabitLogs, HabitResults } from '@/features/habits/habit-detail/habit-history-lists';
import { HabitRules } from '@/features/habits/habit-detail/habit-rules';
import {
  BestStreakKpi,
  CompletionKpi,
  HabitTrend,
} from '@/features/habits/habit-detail/habit-stats';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import {
  type DetailAction,
  DetailDialog,
  DetailPanel,
} from '@/features/today/detail/detail-dialog';
import { HabitPlanPanel } from '@/features/today/detail/habit-plan-panel';
import { HabitDayPanel } from '@/features/today/detail/habit-day';
import { useHabitWeek } from '@/features/today/detail/use-habit-week';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import type { HabitDay } from '@/features/today/use-habit-day';
import type { TodayHabit } from '@/features/today/use-today';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** Whether a habit is put aside for the day, and the way to change it (flow 08). */
export interface HabitAside {
  on: boolean;
  set: (on: boolean) => void;
}

/** The habits of a step of the path. */
const listOf = (branch: Record<string, string>) => `/habits?${new URLSearchParams(branch)}`;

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
  readOnly = false,
  aside,
  onClose,
}: {
  item: TodayHabit;
  /** The day on screen: the history ends on it. */
  day: LocalDate;
  when: DayOnScreen;
  /** The status and the actions of the card, which the detail shares. */
  habitDay: HabitDay;
  /** Only to look at, such as from the calendar: no action, no list to tick. */
  readOnly?: boolean;
  /** Left out while the habit cannot be put aside. */
  aside?: HabitAside | undefined;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['today', 'habitForm', 'common']);
  const locale = i18n.language;
  const { habit, period } = item;
  const tree = useLifeTree();
  const branch = branchesOf(tree.data ?? []).get(habit.subcategory);
  const { habit: full, stats, history } = useHabitWeek(habit.id, day, when === 'today');

  // One action: the sheet for an amount, the first answer, or the way back from an answer.
  const main =
    habitDay.actions.find(({ id }) => id === 'log' || id === 'logUse') ?? habitDay.actions[0];
  const action: DetailAction | undefined =
    main?.id === 'change'
      ? {
          label: t('card.clear'),
          icon: Undo2,
          onSelect: habitDay.clear,
          disabledReason: main.disabledReason,
        }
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
      path={[
        { label: t('common:nav.habits'), to: '/habits' },
        ...(branch
          ? [
              { label: nameIn(branch.area, locale), to: listOf({ area: branch.area.key }) },
              {
                label: nameIn(branch.category, locale),
                to: listOf({ area: branch.area.key, category: branch.category.key }),
              },
              {
                label: nameIn(branch.subcategory, locale),
                to: listOf({
                  area: branch.area.key,
                  category: branch.category.key,
                  subcategory: habit.subcategory,
                }),
              },
            ]
          : []),
      ]}
      detailTo={`/habits/${habit.id}`}
      action={readOnly ? undefined : action}
      secondary={
        aside && !readOnly
          ? {
              label: t(aside.on ? 'aside.show' : 'aside.hide'),
              icon: aside.on ? Eye : EyeOff,
              onSelect: () => aside.set(!aside.on),
            }
          : undefined
      }
      onClose={onClose}
      tabs={[
        {
          value: 'day',
          label: when === 'today' ? t('detail.tabs.today') : formatLocalDate(day, locale, shortDay),
          panel: (
            <HabitDayPanel
              item={item}
              day={day}
              when={when}
              habitDay={habitDay}
              readOnly={readOnly}
            />
          ),
        },
        // The work of a calendar habit is its plan (flow 15).
        ...(habit.link_type === 'calendar'
          ? [
              {
                value: 'plan',
                label: t('detail.tabs.plan'),
                panel: <HabitPlanPanel habit={habit} onLeave={onClose} />,
              },
            ]
          : []),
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
                  {stats.data.series.some((point) => point.total_value > 0) ? (
                    <HabitTrend habit={habit} stats={stats.data} guides={line} />
                  ) : (
                    <Text tone="muted">
                      {t(history.hasLogs ? 'detail.weekAtZero' : 'detail.weekEmpty')}
                    </Text>
                  )}
                  <Stack direction="horizontal" gap={3}>
                    <CompletionKpi stats={stats.data} fill />
                    <BestStreakKpi best={stats.data.best_streak} frequency={habit.frequency} fill />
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
            !history.loading && !history.error && !history.results?.length && !history.logs?.length,
          panel: (
            <DetailPanel loading={history.loading} error={history.error} onRetry={history.refetch}>
              {history.results?.length ? (
                <HabitResults habit={habit} results={history.results} headingLevel="h3" />
              ) : null}
              {history.logs?.length ? (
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
