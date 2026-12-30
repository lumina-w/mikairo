import { ListRow, ListSection, Skeleton, SkeletonRegion, Stack, Text } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { frequencyText } from '@/features/habits/habit-detail/habit-frequency';
import { type Habit, useHabit } from '@/features/habits/use-habits';
import { useReminders } from '@/features/habits/use-reminders';
import type { TodayHabit } from '@/features/today/use-today';
import { deviceTimeZone, formatLocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

type Rule = Pick<Habit, 'currency' | 'kind' | 'minimum' | 'target' | 'unit'>;

export interface Level {
  /** What the day adds up to. */
  when: string;
  /** What it means for the day. */
  result: string;
}

/** What each amount of a day means, in words (R3, R4), the best result first. */
export function levelsOf(habit: Rule, t: TFunction, locale: string): Level[] {
  const { kind, minimum, target, unit } = habit;
  const amount = (value: number) => amountText(value, unit, habit.currency, t, locale);
  const result = (name: string) => t(`today:measure.result.${name}`);
  const level = (key: string, name: string, values: Record<string, string> = {}): Level => ({
    when: t(`today:measure.when.${key}`, values),
    result: result(name),
  });
  if (unit === 'yes_no')
    return kind === 'negative'
      ? [level('noRelapse', 'target'), level('relapse', 'failed')]
      : [level('done', 'target'), level('notDone', 'failed')];
  if (kind === 'negative')
    return [
      target === 0
        ? level('nothing', 'target')
        : level('upTo', 'target', { amount: amount(target) }),
      ...(minimum > target
        ? [level('between', 'limit', { from: amount(target), to: amount(minimum) })]
        : []),
      level('moreThan', 'failed', { amount: amount(minimum) }),
    ];
  return [
    level('from', 'target', { amount: amount(target) }),
    ...(minimum < target
      ? [level('fromBelow', 'minimum', { from: amount(minimum), to: amount(target) })]
      : []),
    level('lessThan', 'failed', { amount: amount(minimum) }),
  ];
}

/** How many days a period needs, for the habits judged over more than a day (R3). */
export function periodRule(
  habit: Pick<Habit, 'frequency' | 'kind' | 'times_per_period'>,
  t: TFunction,
): string | undefined {
  const { frequency, times_per_period: count } = habit;
  if (frequency === 'daily') return undefined;
  const times = habit.kind === 'negative' ? 'timesQuit' : 'times';
  if (count) return t(`today:measure.period.${times}`, { count, context: frequency });
  return t(
    `today:measure.period.${frequency === 'monthly' || frequency === 'quarterly' ? 'most' : 'all'}`,
  );
}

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
