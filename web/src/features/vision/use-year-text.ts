import { useTranslation } from 'react-i18next';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { valueAt } from '@/features/vision/year-shares';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** The words of what an objective expects in a quarter, for the Year view and its details. */
export function useYearText(today: LocalDate) {
  const { t, i18n } = useTranslation('vision');
  const { amount } = useVisionText();
  const day = (date: LocalDate) =>
    formatLocalDate(date, i18n.language, { day: 'numeric', month: 'long' });
  const ended = ({ period_end }: Checkpoint) => period_end < today;
  const started = ({ period_start }: Checkpoint) => period_start <= today;

  const expected = (objective: Objective, { expected_text, expected_value }: Checkpoint) =>
    expected_value === null ? (expected_text ?? undefined) : amount(objective, expected_value);
  /** How much is done of it in words; none without a number or before it starts. */
  const done = (objective: Objective, checkpoint: Checkpoint) => {
    if (!started(checkpoint)) return undefined;
    if (checkpoint.expected_value !== null)
      return amount(objective, valueAt(objective, checkpoint));
    return checkpoint.tasks_count > 0
      ? t('checkpoint.tasksDone', { done: checkpoint.tasks_done, total: checkpoint.tasks_count })
      : undefined;
  };
  return {
    day,
    done,
    ended,
    expected,
    /** What the cell shows: what is expected, or how a closed quarter ended against it. */
    value: (objective: Objective, checkpoint: Checkpoint) => {
      const target = expected(objective, checkpoint);
      return checkpoint.closed_at && checkpoint.final_value !== null && target
        ? t('card.figure', { value: amount(objective, checkpoint.final_value), target })
        : target;
    },
    /** One sentence with what is done and until when. */
    hint: (objective: Objective, checkpoint: Checkpoint) => {
      const target = expected(objective, checkpoint) ?? '';
      const value = checkpoint.expected_value === null ? undefined : done(objective, checkpoint);
      const what = value ? t('yearGrid.hint.figure', { value, target }) : target;
      const when = !started(checkpoint)
        ? t('yearGrid.hint.starts', { date: day(checkpoint.period_start) })
        : ended(checkpoint)
          ? t('yearGrid.hint.ended', { date: day(checkpoint.period_end) })
          : t('yearGrid.hint.ends', { date: day(checkpoint.period_end) });
      return [what, when].filter(Boolean).join('. ');
    },
  };
}
