import { useTranslation } from 'react-i18next';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { formatInstant, formatLocalDate, type LocalDate } from '@/shared/lib/dates';

const shortDay = { day: 'numeric', month: 'short' } as const;

interface Dated {
  done_at: string | null;
  due_date: string | null;
}

/** The date props of a `TaskRow`. */
interface TaskDate {
  dateLabel?: string;
  dateTime?: string;
  lateLabel?: string;
}

/** The words every view of a task shares: its day, whether it is late and why a write failed. */
export function useTaskText(today: LocalDate, timeZone: string) {
  const { t, i18n } = useTranslation('tasks');
  const locale = i18n.language;
  return {
    /** The day of a task. A closed list has no late tasks: nothing is due there. */
    dateOf: (task: Dated, open = true): TaskDate => {
      if (task.done_at)
        return {
          dateLabel: t('row.doneOn', {
            day: formatInstant(task.done_at, timeZone, locale, shortDay),
          }),
          dateTime: task.done_at,
        };
      if (!task.due_date) return {};
      return {
        dateLabel:
          task.due_date === today
            ? t('row.dueToday')
            : t('row.dueOn', { day: formatLocalDate(task.due_date, locale, shortDay) }),
        dateTime: task.due_date,
        ...(open && task.due_date < today ? { lateLabel: t('row.late') } : {}),
      };
    },
    explain: (error: unknown): string => {
      const known = isApiError(error)
        ? t(`errors.${error.code}`, { defaultValue: '', limit: error.limit })
        : '';
      return known || describeError(error);
    },
  };
}
