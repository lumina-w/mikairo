import { Banner, Stack } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import type { GoalLinks } from '@/features/goals/use-goal-links';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { HabitFeeds } from '@/features/habits/habit-detail/habit-feeds';
import { habitFrequencyText } from '@/features/habits/habit-detail/habit-frequency';
import { HabitHorizon } from '@/features/habits/habit-detail/habit-horizon';
import { HabitFigures, HabitState } from '@/features/habits/habit-detail/habit-overview';
import { HabitRuleFacts } from '@/features/habits/habit-detail/habit-rule-facts';
import type { Habit } from '@/features/habits/use-habits';
import { BrokenLinkNotice } from '@/features/integrations/broken-link-notice';
import { formatLocalDate } from '@/shared/lib/dates';

const longDate = { day: 'numeric', month: 'long', year: 'numeric' } as const;

/** The Summary tab of the habit detail (flow 07): how it stands, what it feeds and its rules. */
export function HabitSummary({
  habit,
  links,
  onError,
}: {
  habit: Habit;
  links: GoalLinks;
  onError: (message: string) => void;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm', 'onboarding']);
  const locale = i18n.language;
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, locale);
  const pending = habit.scheduled_config;

  return (
    <Stack gap={6}>
      {pending ? (
        <Banner
          tone="info"
          title={t('page.pending.title', {
            date: formatLocalDate(pending.effective_from, locale, longDate),
          })}
          dismissLabel={t('page.dismiss')}
          action={null}
        >
          {t(habit.kind === 'negative' ? 'page.pending.bodyQuit' : 'page.pending.body', {
            minimum: amount(pending.minimum),
            target: amount(pending.target),
            frequency: habitFrequencyText(pending, t),
          })}
        </Banner>
      ) : null}
      {habit.calendar_link_broken && habit.status === 'active' ? (
        <BrokenLinkNotice habitId={habit.id} habitTitle={habit.title} />
      ) : null}
      <HabitState habit={habit} />
      <HabitFigures habit={habit} />
      <HabitHorizon habit={habit} onError={onError} />
      <HabitFeeds habit={habit} links={links} />
      <HabitRuleFacts habit={habit} />
    </Stack>
  );
}
