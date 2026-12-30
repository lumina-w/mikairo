import {
  Banner,
  Button,
  EmptyState,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  RoutineDayCard,
  type RoutineDayCardList,
  SegmentedControl,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { RoutineListDialog } from '@/features/routines/routine-list-dialog';
import { RoutineListSheet } from '@/features/routines/routine-list-sheet';
import { LISTS_PER_DAY, type RoutineList, type Weekday } from '@/features/routines/routine-week';
import { useCopyRoutine, useMarkItem, useRoutine } from '@/features/routines/use-routine';
import type { TaskOwner } from '@/features/tasks/use-tasks';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import {
  addDaysLocal,
  formatLocalDate,
  isoWeekday,
  type LocalDate,
  weekDates,
  type WeekRule,
  weekStartDayOn,
} from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';
import { db } from '@/shared/offline/db';

type View = 'week' | 'plan';
const shortDay = { day: 'numeric', month: 'short' } as const;

/**
 * The weekly routine of a goal or a checkpoint (flow 23). "This week" shows the lists with their
 * marks and the past weeks; the typical week is edited apart once a change waits for the next one.
 */
export function RoutineBoard({
  owner,
  habitIds,
  today,
  weekRule,
  online,
}: {
  owner: TaskOwner;
  /** The habits linked to the goal, its sub-goals or the checkpoint. */
  habitIds: readonly string[];
  today: LocalDate;
  weekRule: WeekRule;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('routines');
  const locale = i18n.language;
  const [week, setWeek] = useState(today);
  const [chosen, setChosen] = useState<View>();
  const [form, setForm] = useState<{ list?: RoutineList; day?: Weekday }>();
  const [opened, setOpened] = useState<{ list: string; date: LocalDate }>();
  const routine = useRoutine(owner, week, today, weekRule, online);
  const copy = useCopyRoutine(owner);
  const mark = useMarkItem();
  const tree = useLifeTree();
  const known = useLiveQuery(() => db.habits.toArray(), []) ?? [];

  const data = routine.data;
  if (!data) return null;

  const explain = (error: unknown) => {
    const message = isApiError(error)
      ? t(`errors.${error.code}`, { defaultValue: '', limit: error.limit })
      : '';
    return message || describeError(error);
  };
  const offline = online ? undefined : t('offline');
  const habits = known.filter((habit) => habitIds.includes(habit.id) && habit.status === 'active');
  const titleOf = (id: string) => known.find((habit) => habit.id === id)?.title ?? '';
  const branches = branchesOf(tree.data ?? []);
  const colorOf = (id: string) => {
    const subcategory = known.find((habit) => habit.id === id)?.subcategory ?? '';
    return areaColor[branches.get(subcategory)?.area.key ?? ''] ?? ('slate' as const);
  };
  // A weekday opens its card as a heading, so Spanish writes it with a capital letter.
  const titled = (text: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  const dayText = (date: LocalDate) => formatLocalDate(date, locale, shortDay);

  const thisWeek = data.week_start <= today && today <= data.week_end;
  // A change that starts after this week is made apart; the first version is corrected in place.
  const apart = Boolean(
    thisWeek && ((data.saves_on && data.saves_on > data.week_end) || data.waiting),
  );
  const view: View = apart ? (chosen ?? (data.current ? 'week' : 'plan')) : 'week';
  const plan = data.waiting ?? data.current;
  const shown = view === 'plan' ? plan : data.current;
  const canEdit = data.saves_on !== null && thisWeek && (view === 'plan' || !apart);
  const startsOn = data.saves_on ? dayText(data.saves_on) : '';
  const dates = weekDates(data.week_start);
  const marks = new Map(data.marks.map((row) => [`${row.item}:${row.local_date}`, row.done]));
  const isDone = (item: string, date: LocalDate) => marks.get(`${item}:${date}`) ?? false;

  const listsOf = (date: LocalDate): RoutineDayCardList[] => {
    // The first version may start in the middle of the week.
    if (view === 'week' && shown && date < shown.effective_from) return [];
    return (shown?.lists ?? [])
      .filter((list) => list.weekday === isoWeekday(date))
      .map((list) => ({
        id: list.id,
        name: list.name,
        habit: titleOf(list.habit),
        color: colorOf(list.habit),
        countLabel:
          view === 'plan'
            ? t('day.items', { count: list.items.length })
            : t('day.done', {
                done: list.items.filter((item) => isDone(item.id, date)).length,
                total: list.items.length,
              }),
        ...(list.in_today ? {} : { note: t('day.notInToday') }),
      }));
  };

  const add = (day?: Weekday) => (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      icon={Plus}
      {...blockedBy(offline ?? (habits.length === 0 ? t('noHabits') : undefined))}
      onClick={() => setForm(day ? { day } : {})}
    >
      {t('add')}
    </Button>
  );

  const open = opened && shown?.lists.find((list) => list.id === opened.list);
  const lockedReason = (date: LocalDate) =>
    !data.editable
      ? t('closed')
      : !thisWeek
        ? t('weekOver')
        : date > today
          ? t('future')
          : undefined;
  const nothing = !data.current && !data.waiting;
  const back: PeriodNavigatorCurrentProps = thisWeek
    ? {}
    : { currentLabel: t('week.current'), onCurrent: () => setWeek(today) };

  return (
    <Stack gap={4}>
      {!data.editable ? <Text tone="muted">{t('closed')}</Text> : null}
      {data.copy_from ? (
        <Banner
          tone="info"
          title={t('copy.title')}
          dismissLabel={t('close')}
          action={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={Copy}
              {...blockedBy(offline ?? (copy.isPending ? t('saving') : undefined))}
              onClick={() =>
                copy.mutate(
                  {
                    goal: data.copy_from?.goal ?? null,
                    checkpoint: data.copy_from?.checkpoint ?? null,
                  },
                  {
                    onSuccess: () => toast(t('copy.done'), { tone: 'success' }),
                    onError: (error) => toast(explain(error)),
                  },
                )
              }
            >
              {t('copy.action')}
            </Button>
          }
        >
          {t('copy.body', { title: data.copy_from.title })}
        </Banner>
      ) : null}
      {nothing && thisWeek ? (
        <EmptyState
          size="card"
          headingLevel={3}
          illustration="empty-today"
          title={t('empty.title')}
          action={canEdit || view === 'plan' ? add() : null}
        >
          {data.editable
            ? habits.length > 0
              ? t('empty.body')
              : t('noHabits')
            : t('empty.closed')}
        </EmptyState>
      ) : (
        <>
          {apart ? (
            <SegmentedControl
              aria-label={t('view.label')}
              value={view}
              onValueChange={(value) => setChosen(value === 'plan' ? 'plan' : 'week')}
              options={[
                { value: 'week', label: t('view.week') },
                {
                  value: 'plan',
                  label: t('view.plan', {
                    day: dayText(data.waiting?.effective_from ?? data.saves_on ?? today),
                  }),
                },
              ]}
            />
          ) : null}
          {view === 'week' ? (
            <PeriodNavigator
              aria-label={t('week.navigator')}
              label={t('week.range', {
                start: dayText(data.week_start),
                end: dayText(data.week_end),
              })}
              previousLabel={t('week.previous')}
              nextLabel={t('week.next')}
              {...(data.week_end >= today ? { nextDisabledReason: t('week.noFuture') } : {})}
              onPrevious={() => setWeek(addDaysLocal(data.week_start, -1))}
              onNext={() => setWeek(addDaysLocal(data.week_end, 1))}
              {...back}
            />
          ) : (
            <Text tone="muted">
              {data.waiting
                ? t('view.waiting', { day: dayText(data.waiting.effective_from) })
                : t('view.planHelp', { day: startsOn })}
            </Text>
          )}
          {data.editable && online && thisWeek && !data.saves_on ? (
            <Text tone="muted">{t('lastWeek')}</Text>
          ) : null}
          <Stack as="ul" columns={2} gap={3}>
            {dates.map((date) => {
              const lists = listsOf(date);
              const weekday = isoWeekday(date) as Weekday;
              return (
                <RoutineDayCard
                  key={date}
                  as="li"
                  day={titled(
                    formatLocalDate(
                      date,
                      locale,
                      view === 'plan' ? { weekday: 'long' } : { weekday: 'long', day: 'numeric' },
                    ),
                  )}
                  emptyLabel={t('day.empty')}
                  lists={lists}
                  {...(view === 'week' && date === today ? { todayLabel: t('day.today') } : {})}
                  onSelect={(id) => {
                    const list = shown?.lists.find((item) => item.id === id);
                    if (view === 'week') setOpened({ list: id, date });
                    else if (offline) toast(offline);
                    else if (canEdit && list) setForm({ list });
                  }}
                  {...(canEdit && lists.length < LISTS_PER_DAY ? { action: add(weekday) } : {})}
                />
              );
            })}
          </Stack>
        </>
      )}
      {open && shown ? (
        <RoutineListSheet
          name={open.name}
          habit={titleOf(open.habit)}
          items={open.items.map((item) => ({ ...item, done: isDone(item.id, opened.date) }))}
          readOnlyReason={lockedReason(opened.date)}
          onTick={(item, done) =>
            void mark({ routine: shown.id, item, local_date: opened.date }, done)
          }
          onEdit={
            canEdit && online
              ? () => {
                  setOpened(undefined);
                  setForm({ list: open });
                }
              : undefined
          }
          onClose={() => setOpened(undefined)}
        />
      ) : null}
      {form ? (
        <RoutineListDialog
          owner={owner}
          lists={plan?.lists ?? []}
          list={form.list}
          day={form.day}
          habits={habits}
          weekStart={(weekStartDayOn(today, weekRule) + 1) as Weekday}
          startsOn={startsOn}
          explain={explain}
          onClose={() => setForm(undefined)}
        />
      ) : null}
    </Stack>
  );
}
