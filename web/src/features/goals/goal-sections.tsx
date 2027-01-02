import { SegmentedControl, Stack, Text } from '@mikairo/ui';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { GoalLook } from '@/features/goals/goal-card';
import { MAX_GOALS_PER_PERIOD } from '@/features/goals/goal-periods';
import type { GoalTab } from '@/features/goals/goals-view';
import { type GoalSectionKind, useGoalOrganize } from '@/features/goals/use-goal-organize';
import type { Goal } from '@/features/goals/use-goals';
import { type ItemLevel, nestGroups } from '@/features/today/organize/nested-groups';
import type { ChosenValues } from '@/features/today/organize/organize';
import { useOrganize } from '@/features/today/organize/use-organize';
import { TodayGroupedSection } from '@/features/today/today-section';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import type { LocalDate } from '@/shared/lib/dates';

export type RenderGoal = (goal: Goal, look: GoalLook, headingLevel: ItemLevel) => ReactElement;

/** The columns of the list fit from 1280 px, beside the navigation, as in Today. */
const LIST_QUERY = '(min-width: 80rem)';

/**
 * The ids Today has for the sections of Goals, each remembered on its own. `goalsQuarter` was free,
 * since a quarter is an objective of Vision (R34).
 */
const SECTION_ID = {
  due: 'goalsDue',
  month: 'goals',
  week: 'goalsWeek',
  weeks: 'goalsQuarter',
  weekMonth: 'goalsWeekMonth',
} as const satisfies Record<GoalSectionKind, string>;

const NO_FILTERS: ChosenValues = {};

/**
 * The goals of a week with those of its month below, or those of a month with its weeks, after the
 * ones to close. Each section has its own filters, order and look, as the habits of Today.
 */
export function GoalSections({
  tab,
  start,
  goals,
  monthGoals,
  due,
  today,
  asked,
  search,
  empty,
  render,
}: {
  tab: Exclude<GoalTab, 'past'>;
  /** The first day of the period on screen. */
  start: LocalDate;
  /** Every goal of the tab, also the ones to close. */
  goals: readonly Goal[];
  /** The goals of the month a week starts in; the other tabs leave it empty. */
  monthGoals: readonly Goal[];
  /** The goals to close, of any period. */
  due: readonly Goal[];
  today: LocalDate;
  /** The filters the address brings; `period` says which section of the month they are for. */
  asked: ChosenValues;
  /** The parameters that lead back to this tab and its period. */
  search: string;
  /** What shows with no goal at all, in place of the sections. */
  empty: ReactElement;
  render: RenderGoal;
}) {
  const { t } = useTranslation('goals');
  const nothing = goals.length === 0 && due.length === 0;
  const shared = { due, day: `${today}/${tab}/${start}`, render };
  /** The filters of a section; another one in the address starts only that section again. */
  const askedOf = (horizon: 'monthly' | 'weekly') =>
    asked.period?.length && !asked.period.includes(horizon) ? NO_FILTERS : asked;
  const keyOf = (values: ChosenValues) => JSON.stringify(values);
  const weekly = goals.filter((goal) => goal.horizon === 'weekly');
  const monthly = goals.filter((goal) => goal.horizon === 'monthly');
  const ofLimit = (items: readonly Goal[]) =>
    t('ofLimit', { count: items.length, limit: MAX_GOALS_PER_PERIOD });
  return (
    <Stack gap={6}>
      {nothing ? empty : null}
      <GoalSection
        {...shared}
        kind="due"
        title={t('toClose')}
        progress={t('count', { count: due.length })}
        goals={due}
        due={[]}
        hidden={due.length === 0}
        asked={NO_FILTERS}
        search={search}
        none=""
      />
      {tab === 'week' ? (
        <>
          <GoalSection
            {...shared}
            key={`week ${keyOf(askedOf('weekly'))}`}
            kind="week"
            title={t('sections.week')}
            progress={ofLimit(weekly)}
            goals={weekly}
            hidden={nothing}
            asked={askedOf('weekly')}
            search={`${search}&horizon=weekly`}
            none={t('sections.noWeek')}
          />
          <GoalSection
            {...shared}
            key={`weekMonth ${keyOf(askedOf('monthly'))}`}
            kind="weekMonth"
            title={t('sections.weekMonth')}
            progress={ofLimit(monthGoals)}
            goals={monthGoals}
            hidden={monthGoals.length === 0}
            asked={askedOf('monthly')}
            search={`${search}&horizon=monthly`}
            none=""
          />
        </>
      ) : null}
      {tab === 'month' ? (
        <>
          <GoalSection
            {...shared}
            key={`month ${keyOf(askedOf('monthly'))}`}
            kind="month"
            title={t('sections.month')}
            progress={ofLimit(monthly)}
            goals={monthly}
            hidden={nothing}
            asked={askedOf('monthly')}
            search={`${search}&horizon=monthly`}
            none={t('sections.noMonth')}
          />
          <GoalSection
            {...shared}
            key={`weeks ${keyOf(askedOf('weekly'))}`}
            kind="weeks"
            title={t('sections.weeks')}
            progress={t('count', { count: weekly.length })}
            goals={weekly}
            hidden={nothing}
            asked={askedOf('weekly')}
            search={`${search}&horizon=weekly`}
            none={t('sections.noWeeks')}
          />
        </>
      ) : null}
    </Stack>
  );
}

/**
 * A section of goals, filtered, grouped and sorted on its own, by area and category until told
 * otherwise and the weeks of a month by week. It shows cards or a list, remembered on this device.
 */
function GoalSection({
  kind,
  title,
  progress,
  goals,
  due,
  hidden,
  day,
  asked,
  search,
  none,
  render,
}: {
  kind: GoalSectionKind;
  title: string;
  progress: string;
  /** Every goal the section counts. */
  goals: readonly Goal[];
  /** The goals the section above already lists. */
  due: readonly Goal[];
  /** Draws nothing and keeps the filters for the next period with goals. */
  hidden: boolean;
  /** The day and the period on screen; another one takes its own starting state. */
  day: string;
  asked: ChosenValues;
  search: string;
  /** What it says when it has no goal. */
  none: string;
  render: RenderGoal;
}) {
  const { t } = useTranslation(['goals', 'today']);
  const id = SECTION_ID[kind];
  const listed = goals.filter((goal) => !due.includes(goal));
  const desktop = useMediaQuery(LIST_QUERY);
  const {
    groups,
    grouping,
    view: chosen,
    setView,
    section,
    sheet,
  } = useOrganize({
    id,
    title,
    items: listed,
    nameOf: (goal) => goal.title,
    emptyText: t('filters.empty'),
    initial: asked,
    ...useGoalOrganize(listed, kind, search),
  });
  if (hidden) return null;

  // The list lines up in columns; narrower screens keep the cards, as in Today.
  const look: GoalLook = desktop && chosen === 'list' ? 'list' : 'cards';
  /** How many goals a group has; a week says how many of its three places are taken. */
  const countOf = (items: readonly Goal[]) => {
    const week = grouping === 'week' ? items[0]?.period_start : undefined;
    return week
      ? t('ofLimit', {
          count: goals.filter((goal) => goal.period_start === week).length,
          limit: MAX_GOALS_PER_PERIOD,
        })
      : t('count', { count: items.length });
  };
  return (
    <>
      <TodayGroupedSection
        id={id}
        day={day}
        title={title}
        progress={progress}
        {...section}
        {...(section.showAll
          ? {}
          : {
              empty: (
                <Text as="p" tone="muted">
                  {goals.length > 0 ? t('onlyToClose') : none}
                </Text>
              ),
            })}
        action={
          <>
            {desktop && listed.length > 0 ? (
              <Stack>
                <SegmentedControl
                  size="sm"
                  aria-label={t('today:view.label', { section: title })}
                  value={look}
                  onValueChange={setView}
                  options={[
                    { value: 'cards', label: t('today:view.cards') },
                    { value: 'list', label: t('today:view.list') },
                  ]}
                />
              </Stack>
            ) : null}
            {section.action}
          </>
        }
        {...(look === 'list' ? { columns: 1 as const, gap: 1 as const } : {})}
        groups={nestGroups(groups, {
          grouping,
          // Nothing is ticked off here: a group says how many goals it has.
          count: (items) => ({ done: 0, total: items.length, progress: countOf(items) }),
          render: (goal, headingLevel) => render(goal, look, headingLevel),
          // The goals of the month only go with the week, so they start closed.
        }).map((group) => (kind === 'weekMonth' ? { ...group, daily: true } : group))}
      />
      {sheet}
    </>
  );
}
