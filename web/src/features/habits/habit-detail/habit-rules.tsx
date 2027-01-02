import { ListRow, ListSection } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { habitFrequencyText } from '@/features/habits/habit-detail/habit-frequency';
import type { Habit } from '@/features/habits/use-habits';
import { formatLocalDate } from '@/shared/lib/dates';

const longDate = { day: 'numeric', month: 'long', year: 'numeric' } as const;

/** The rules of a habit: what it asks for, how often and since when. */
export function HabitRules({
  habit,
  brief = false,
}: {
  habit: Habit;
  /** Only the minimum or the limit, the target, the frequency and the start, for a small space. */
  brief?: boolean;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm', 'onboarding']);
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, i18n.language);
  return (
    <ListSection title={t('page.rules')} headingLevel={brief ? 'h3' : 'h2'}>
      <ListRow
        as="li"
        divider
        title={t(`habitForm:create.measure.${habit.kind === 'negative' ? 'limit' : 'minimum'}`)}
        value={amount(habit.minimum)}
      />
      <ListRow
        as="li"
        divider
        title={t(`habitForm:create.measure.${habit.kind === 'negative' ? 'ideal' : 'target'}`)}
        value={amount(habit.target)}
      />
      <ListRow
        as="li"
        divider
        title={t('habitForm:create.frequency.label')}
        value={habitFrequencyText(habit, t)}
      />
      {habit.extra_unit && !brief ? (
        <ListRow
          as="li"
          divider
          title={t('habitForm:create.measure.extraUnit')}
          value={t(`onboarding:firstHabit.units.${habit.extra_unit}.name`)}
        />
      ) : null}
      {brief ? null : (
        <ListRow
          as="li"
          divider
          title={t('page.link')}
          value={
            habit.link_type === 'calendar'
              ? (habit.calendar_series_detail?.title ?? t('page.calendarLink'))
              : t('link.free')
          }
        />
      )}
      <ListRow
        as="li"
        divider={brief}
        title={t('page.started')}
        value={formatLocalDate(habit.start_date, i18n.language, longDate)}
      />
    </ListSection>
  );
}
