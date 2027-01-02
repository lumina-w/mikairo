import { useTranslation } from 'react-i18next';
import { usePlanGroups } from '@/features/vision/plan-groups';
import type { PlanEntry } from '@/features/vision/plan-summary';
import type { PlanLine } from '@/features/vision/plan-rows';
import type { Checkpoint } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { addDaysLocal, formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** The days before a period when its tasks, habits and routine can be planned (R33). */
const WINDOW_DAYS = 3;

/** The words of an objective of a period in the Quarter view: its row and its detail. */
export function usePlanText(today: LocalDate) {
  const { t, i18n } = useTranslation('vision');
  const { amount, checkpointName } = useVisionText();
  const { savingsOf } = usePlanGroups();
  const day = (date: LocalDate) =>
    formatLocalDate(date, i18n.language, { day: 'numeric', month: 'long' });

  /** What it expects at its end: a number with its unit, or what should be ready. */
  const expected = (objective: PlanEntry['objective'], { checkpoint }: PlanLine) =>
    checkpoint.expected_value === null
      ? (checkpoint.expected_text ?? '')
      : amount(objective, checkpoint.expected_value);

  const title = (objective: PlanEntry['objective'], line: PlanLine) => {
    const period = checkpointName(line.checkpoint);
    const what = expected(objective, line);
    return what ? t('plan.rowTitle', { period, what }) : period;
  };

  /** What it has now or ended with; none before it starts or without a number. */
  const current = (objective: PlanEntry['objective'], { checkpoint }: PlanLine) => {
    if (checkpoint.expected_value === null || checkpoint.period_start > today) return undefined;
    const { final_value: final } = checkpoint;
    if (final !== null) return t('checkpoint.endedWith', { value: amount(objective, final) });
    return objective.current_value === null
      ? undefined
      : t('plan.have', { value: amount(objective, objective.current_value) });
  };

  /** The day its tasks, habits and routine can be planned, while it waits. */
  const opens = ({ state, checkpoint }: PlanLine, whole: Checkpoint | undefined) =>
    state === 'locked'
      ? t('checkpoint.opensOn', {
          date: day(whole?.opens_on ?? addDaysLocal(checkpoint.period_start, -WINDOW_DAYS)),
        })
      : undefined;

  const savingsLate = (state: NonNullable<PlanEntry['savings']>['state']) =>
    state === 'behind' || state === 'overdue' ? t('plan.savingsLate') : undefined;

  /** The second line of its row: how it stands, what it has and what is late. */
  const summary = (
    { objective, savings }: PlanEntry,
    line: PlanLine,
    whole: Checkpoint | undefined,
    planned: boolean,
  ) => {
    const { tasks, state, goal, checkpoint } = line;
    return [
      t(`checkpoint.state.${state}`),
      // Without a connection the main ones are not above: they say here what they are.
      goal ? t('plan.main.badge') : undefined,
      current(objective, line),
      tasks.total > 0 ? t('plan.tasks', { done: tasks.done, total: tasks.total }) : undefined,
      tasks.late > 0 ? t('plan.lateTasks', { count: tasks.late }) : undefined,
      checkpoint.span === 'quarter' && savings ? savingsLate(savings.state) : undefined,
      opens(line, whole),
      state === 'open' && !planned ? t('plan.nothing') : undefined,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  return { current, day, expected, opens, savingsLate, savingsOf, summary, title };
}
