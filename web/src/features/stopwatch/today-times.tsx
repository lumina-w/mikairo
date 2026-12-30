import { CategoryDot, ListRow, ListSection } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { Branch } from '@/features/habits/habit-list/habit-groups';
import type { components } from '@/shared/api/schema.gen';
import { formatInstant } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

type Habit = components['schemas']['Habit'];
type HabitLog = components['schemas']['HabitLog'];

/** The minutes of a log, whether they are the unit of the habit or its extra unit. */
const minutesOf = (habit: Habit, log: HabitLog) =>
  (habit.unit === 'minutes' ? log.value : log.extra_value) ?? 0;

/** The times logged today, the latest first, with their total (flow 09). */
export function TodayTimes({
  habits,
  logs,
  branches,
  timeZone,
}: {
  habits: readonly Habit[];
  logs: readonly HabitLog[];
  branches: ReadonlyMap<string, Branch>;
  timeZone: string;
}) {
  const { t, i18n } = useTranslation(['stopwatch', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const times = logs
    .flatMap((log) => {
      const habit = habits.find(({ id }) => id === log.habit);
      const minutes = habit ? minutesOf(habit, log) : 0;
      return habit && minutes > 0 ? [{ habit, log, minutes }] : [];
    })
    .sort((a, b) => b.log.client_created_at.localeCompare(a.log.client_created_at));
  if (times.length === 0) return null;
  const amount = (minutes: number) => amountText(minutes, 'minutes', null, t, locale);
  return (
    <ListSection
      title={t('times.title', {
        total: amount(times.reduce((sum, { minutes }) => sum + minutes, 0)),
      })}
    >
      {times.map(({ habit, log, minutes }, index) => {
        const area = branches.get(habit.subcategory)?.area.key;
        return (
          <ListRow
            key={log.id}
            as="li"
            divider={index > 0}
            leading={<CategoryDot color={(area && areaColor[area]) ?? 'slate'} />}
            title={habit.title}
            description={[
              formatInstant(log.client_created_at, timeZone, locale, {
                hour: 'numeric',
                minute: '2-digit',
              }),
              t(`habitDetail:page.source.${log.source}`),
              log.note,
            ]
              .filter(Boolean)
              .join(' · ')}
            value={amount(minutes)}
          />
        );
      })}
    </ListSection>
  );
}
