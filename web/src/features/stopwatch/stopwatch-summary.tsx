import { SummaryCard } from '@mikairo/ui';
import { Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { countsAsMet } from '@/features/today/day-progress';
import type { TodayHabit } from '@/features/today/use-today';
import { formatPercent } from '@/shared/lib/format';

/** How the day goes: the habits to time that are met, out of those due, and the minutes logged. */
export function StopwatchSummary({
  items,
  minutes,
  known,
}: {
  items: readonly TodayHabit[];
  minutes: number;
  /** Whether Today has loaded; without it nobody knows which habits are due. */
  known: boolean;
}) {
  const { t, i18n } = useTranslation(['stopwatch', 'today', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const time = amountText(minutes, 'minutes', null, t, locale);
  const due = items.filter((item) => item.is_due_today);
  if (due.length === 0)
    return (
      <SummaryCard
        headingLevel={2}
        title={t('summary.label')}
        value={time}
        icon={Timer}
        {...(known ? { detail: t('summary.nothingDue') } : {})}
      />
    );
  const met = due.filter((item) => countsAsMet(item, false)).length;
  const ratio = met / due.length;
  return (
    <SummaryCard
      headingLevel={2}
      title={t('summary.label')}
      value={t('today:summary.title', { done: met, total: due.length })}
      detail={t('summary.minutes', { minutes: time })}
      progress={{ value: ratio, text: formatPercent(ratio, locale) }}
    />
  );
}
