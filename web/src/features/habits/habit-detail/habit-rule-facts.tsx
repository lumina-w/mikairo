import { ListRow, Stack, Text } from '@mikairo/ui';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { habitFrequencyText } from '@/features/habits/habit-detail/habit-frequency';
import type { Habit } from '@/features/habits/use-habits';
import { formatLocalDate } from '@/shared/lib/dates';

/** What a habit asks for, how often and since when, as facts in two columns. */
export function HabitRuleFacts({ habit }: { habit: Habit }) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm', 'onboarding']);
  const titleId = useId();
  const quit = habit.kind === 'negative';
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, i18n.language);
  const unitName = (unit: NonNullable<Habit['extra_unit']>) =>
    t(`onboarding:firstHabit.units.${unit}.name`);
  const facts = [
    // A yes or no has no amounts to ask for.
    ...(habit.unit === 'yes_no'
      ? [{ title: t('habitForm:create.measure.unit'), description: unitName(habit.unit) }]
      : [
          {
            title: t(`habitForm:create.measure.${quit ? 'limit' : 'minimum'}`),
            description: amount(habit.minimum),
          },
          {
            title: t(`habitForm:create.measure.${quit ? 'ideal' : 'target'}`),
            description: amount(habit.target),
          },
        ]),
    { title: t('habitForm:create.frequency.label'), description: habitFrequencyText(habit, t) },
    ...(habit.extra_unit
      ? [
          {
            title: t('habitForm:create.measure.extraUnit'),
            description: unitName(habit.extra_unit),
          },
        ]
      : []),
    {
      title: t('page.link'),
      description:
        habit.link_type === 'calendar'
          ? (habit.calendar_series_detail?.title ?? t('page.calendarLink'))
          : t('link.free'),
    },
    {
      title: t('page.started'),
      description: formatLocalDate(habit.start_date, i18n.language, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    },
  ];
  return (
    <Stack as="section" gap={2} aria-labelledby={titleId}>
      <Text as="h2" id={titleId} variant="heading3">
        {t('page.rules')}
      </Text>
      <Stack as="ul" gap={2} columns={2} aria-labelledby={titleId}>
        {facts.map((fact) => (
          <ListRow key={fact.title} as="li" {...fact} />
        ))}
      </Stack>
    </Stack>
  );
}
