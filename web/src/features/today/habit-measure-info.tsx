import { ListRow, ListSection, Skeleton, SkeletonRegion, Stack, Text } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { frequencyText } from '@/features/habits/habit-detail/habit-frequency';
import { useHabit } from '@/features/habits/use-habits';
import { useReminders } from '@/features/habits/use-reminders';
import { levelsOf, periodRule } from '@/features/today/habit-measure-rules';
import type { TodayHabit } from '@/features/today/use-today';
import { deviceTimeZone, formatLocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** A Monday, to name the days of the week from their ISO number. */
const MONDAY = '2026-01-05';
const weekday = (iso: number, locale: string) =>
  formatLocalDate(`${MONDAY.slice(0, 8)}${String(4 + iso).padStart(2, '0')}`, locale, {
    weekday: 'long',
  });

/** What the info button of a habit explains: when its day is met, its days and its reminders. */
export function HabitMeasureInfo({ item }: { item: TodayHabit }) {
  const { t, i18n } = useTranslation(['today', 'habitDetail', 'habitForm', 'onboarding']);
  const locale = i18n.language;
  const timeZone = useMe().data?.timezone ?? deviceTimeZone();
  const { id } = item.habit;
  const server = useHabit(id);
  const local = useLiveQuery(async () => (await db.habits.get(id)) ?? null, [id]);
  const habit = server.data ?? local;
  const reminders = useReminders(habit?.reminders_count ? id : undefined);

  if (!habit)
    return server.isError && local === null ? (
      <Text tone="muted">{t('measure.offline')}</Text>
    ) : (
      <SkeletonRegion label={t('detail.loading')}>
        <Skeleton />
      </SkeletonRegion>
    );

  const list = new Intl.ListFormat(locale, { type: 'conjunction' });
  const days = habit.schedule_days?.length
    ? list.format([...habit.schedule_days].sort().map((day) => weekday(day, locale)))
    : habit.month_days?.length
      ? t('measure.monthDays', { days: list.format(habit.month_days.map(String)) })
      : undefined;
  const times = (reminders.data ?? [])
    .filter((reminder) => reminder.enabled)
    .map((reminder) => reminder.local_time.slice(0, 5))
    .sort();
  const block = item.calendar_block;
  const period = periodRule(habit, t);
  const facts = [
    { title: t('habitForm:create.frequency.label'), value: frequencyText(habit, t) },
    ...(days ? [{ title: t('measure.days'), value: days }] : []),
    ...(block
      ? [
          {
            title: t('measure.schedule'),
            value: new Intl.DateTimeFormat(locale, {
              hour: 'numeric',
              minute: '2-digit',
              timeZone,
            }).formatRange(new Date(block.start_at), new Date(block.end_at)),
          },
        ]
      : []),
    ...(times.length > 0 ? [{ title: t('measure.reminders'), value: list.format(times) }] : []),
  ];
  return (
    <Stack gap={3}>
      <ListSection title={t('measure.title')} headingLevel="h3">
        {levelsOf(habit, t, locale).map(({ when, result }, index, { length }) => (
          <ListRow
            key={when}
            as="li"
            divider={index < length - 1}
            title={when}
            description={result}
          />
        ))}
      </ListSection>
      <Text variant="bodySm" tone="muted">
        {t(`measure.noLog.${habit.kind === 'negative' ? 'quit' : 'build'}`, {
          context: habit.link_type === 'calendar' ? 'calendar' : undefined,
        })}
        {period ? ` ${period}` : ''}
      </Text>
      <Stack as="ul" gap={1}>
        {facts.map(({ title, value }, index) => (
          <ListRow
            key={title}
            as="li"
            divider={index < facts.length - 1}
            title={title}
            description={value}
          />
        ))}
      </Stack>
    </Stack>
  );
}
