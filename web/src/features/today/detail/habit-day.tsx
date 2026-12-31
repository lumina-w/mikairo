import { ListRow, ProgressBar, Stack, Text } from '@mikairo/ui';
import { CalendarClock, CircleCheck, Flame } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { RoutineItems } from '@/features/routines/routine-items';
import { useMarkItem } from '@/features/routines/use-routine';
import { type DayOnScreen, progressOf, STREAK_UNITS } from '@/features/today/today-habit-progress';
import type { HabitDay } from '@/features/today/use-habit-day';
import type { TodayHabit } from '@/features/today/use-today';
import { deviceTimeZone, type LocalDate } from '@/shared/lib/dates';

const BAR_TONES = {
  pending: 'action',
  'in-progress': 'action',
  'min-met': 'success',
  'goal-met': 'achievement',
  missed: 'action',
  'over-limit': 'action',
  protected: 'action',
} as const;

/** How a habit goes on the day on screen: its progress, its streak, its block and its list. */
export function HabitDayPanel({
  item,
  day,
  when,
  habitDay: { view, status, statusLabel },
  readOnly = false,
}: {
  item: TodayHabit;
  day: LocalDate;
  when: DayOnScreen;
  habitDay: HabitDay;
  /** Its list shows and is ticked in Today. */
  readOnly?: boolean;
}) {
  const { t, i18n } = useTranslation(['today', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const timeZone = useMe().data?.timezone ?? deviceTimeZone();
  const { minimum, summary, ...progress } = progressOf(item, t, locale);
  const { block } = view;
  return (
    <Stack gap={3}>
      <Stack gap={1}>
        <ProgressBar
          {...progress}
          {...(minimum === undefined ? {} : { minimum })}
          label={item.habit.title}
          tone={progress.tone ?? BAR_TONES[status]}
        />
        <Text as="p" variant="bodySm">
          {summary}
        </Text>
      </Stack>
      <Stack as="ul" gap={1}>
        <ListRow
          as="li"
          icon={CircleCheck}
          title={t('detail.status')}
          value={statusLabel}
          {...(item.period.at_risk && !view.closed ? { description: t('card.atRisk') } : {})}
        />
        <ListRow
          as="li"
          icon={Flame}
          title={t('habitDetail:kpi.current')}
          value={t(`detail.streak.${STREAK_UNITS[item.period.horizon]}`, {
            count: item.streak.current,
          })}
        />
        {block ? (
          <ListRow
            as="li"
            icon={CalendarClock}
            title={block.title}
            description={new Intl.DateTimeFormat(locale, {
              hour: 'numeric',
              minute: '2-digit',
              timeZone,
            }).formatRange(new Date(block.start_at), new Date(block.end_at))}
          />
        ) : null}
      </Stack>
      {item.routine ? (
        <HabitDayList routine={item.routine} day={day} when={when} readOnly={readOnly} />
      ) : null}
    </Stack>
  );
}

/** Its list of the day; ticking it never logs the habit (flow 23). */
function HabitDayList({
  routine,
  day,
  when,
  readOnly,
}: {
  routine: NonNullable<TodayHabit['routine']>;
  day: LocalDate;
  /** On a day other than today its items show, and none is ticked (R1). */
  when: DayOnScreen;
  readOnly: boolean;
}) {
  const { t } = useTranslation('routines');
  const mark = useMarkItem();
  return (
    <>
      <Text as="h3" variant="label">
        {t('today', {
          name: routine.name,
          done: routine.items.filter((row) => row.done).length,
          total: routine.items.length,
        })}
      </Text>
      <RoutineItems
        name={routine.name}
        items={routine.items}
        readOnlyReason={readOnly ? t('markedInToday') : when === 'today' ? undefined : t(when)}
        onTick={(row, next) =>
          void mark({ routine: routine.routine, item: row, local_date: day }, next)
        }
      />
    </>
  );
}
