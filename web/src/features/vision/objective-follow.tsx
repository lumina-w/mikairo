import { ListRow, Stack, Text } from '@mikairo/ui';
import { Flag, History, ListChecks, type LucideIcon, Repeat, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatMoney } from '@/features/savings/savings-text';
import {
  type Objective,
  type ObjectiveProgress,
  useObjectiveProgress,
} from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { formatLocalDate } from '@/shared/lib/dates';

interface FollowLine {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  to: string;
}

type LastRecord = NonNullable<ObjectiveProgress['last']>;

/** Where each kind of record is made. */
const RECORDED_IN = {
  habit: '/today',
  savings: '/today',
  task: '/today',
  value: '/today',
} as const satisfies Record<LastRecord['kind'], string>;

/**
 * How an objective advances in each module: its habits, goals, tasks and savings and the last thing
 * recorded, each with the way to where it is changed (flow 27, step 5). It only reads.
 */
export function ObjectiveFollow({ objective, online }: { objective: Objective; online: boolean }) {
  const { t, i18n } = useTranslation('vision');
  const { amount, percent } = useVisionText();
  const { data } = useObjectiveProgress(objective.id, online);
  if (!data) return null;
  const { habits, goals, tasks, savings, last } = data;
  const money = (value: number) => formatMoney(value, objective.currency ?? 'cop', i18n.language);
  const lines: FollowLine[] = [
    ...habits.map((habit) => ({
      id: habit.id,
      icon: Repeat,
      title: habit.title,
      description:
        habit.due === 0
          ? t('follow.habitNew')
          : [
              t('follow.habit', { met: habit.met, due: habit.due }),
              habit.current_streak > 1
                ? t('follow.streak', { streak: habit.current_streak })
                : undefined,
            ]
              .filter(Boolean)
              .join(' · '),
      to: `/habits/${habit.id}`,
    })),
    ...goals.map((goal) => ({
      id: goal.id,
      icon: Flag,
      title: goal.title,
      description: t('plan.goal', { progress: percent(goal.progress_pct) }),
      to: `/goals/${goal.id}`,
    })),
    ...(tasks.total > 0
      ? [
          {
            id: 'tasks',
            icon: ListChecks,
            title: t('checkpoint.tasks'),
            description: [
              t('checkpoint.tasksDone', { done: tasks.done, total: tasks.total }),
              tasks.late > 0 ? t('plan.late', { count: tasks.late }) : undefined,
            ]
              .filter(Boolean)
              .join(' · '),
            to: tasksPage(objective),
          },
        ]
      : []),
    ...(savings
      ? [
          {
            id: 'savings',
            icon: Wallet,
            title: t('plan.savings'),
            description:
              savings.pending > 0
                ? t('plan.savingsPending', { amount: money(savings.pending) })
                : t(`plan.savingsState.${savings.state}`),
            to: '/today',
          },
        ]
      : []),
    ...(last
      ? [
          {
            id: 'last',
            icon: History,
            title: t('follow.last'),
            description: [
              last.title,
              last.value === null ? undefined : amount(measureOf(last), last.value),
              formatLocalDate(last.local_date, i18n.language, { day: 'numeric', month: 'long' }),
            ]
              .filter(Boolean)
              .join(' · '),
            to: RECORDED_IN[last.kind],
          },
        ]
      : []),
  ];
  return (
    <Stack as="section" gap={2} aria-labelledby="objective-follow">
      <Text as="h2" id="objective-follow" variant="heading3">
        {t('follow.title')}
      </Text>
      <Text tone="muted">{t(lines.length > 0 ? 'follow.about' : 'follow.nothing')}</Text>
      {lines.length > 0 ? (
        <Stack as="ul" gap={1} aria-label={t('follow.title')}>
          {lines.map(({ id, to, ...line }) => (
            <ListRow key={id} as="li" divider {...line} control="chevron" asChild>
              <Link to={to} />
            </ListRow>
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
}

/** The list of tasks to work on now: the one of an open checkpoint, or the last one with tasks. */
function tasksPage({ id, checkpoints }: Objective): string {
  const listed = checkpoints.filter((row) => row.tasks_count > 0 || row.goal);
  const shown = listed.find((row) => row.state === 'open') ?? listed.at(-1);
  if (!shown) return '/today';
  return shown.goal
    ? `/goals/${shown.goal}?tab=plan`
    : `/vision/objectives/${id}/checkpoints/${shown.id}`;
}

/** The measure a record was made in, as the amounts of the vision take it. */
const measureOf = ({ unit, currency }: LastRecord) =>
  ({ unit, currency }) as Pick<Objective, 'currency' | 'unit'>;
