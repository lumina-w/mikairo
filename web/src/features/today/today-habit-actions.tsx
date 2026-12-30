import { Button } from '@mikairo/ui';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TodayRoutine } from '@/features/routines/today-routine';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import type { HabitDay, HabitDayAction } from '@/features/today/use-habit-day';
import type { TodayHabit } from '@/features/today/use-today';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * The buttons of a habit of Today: the ways to log it, main one first, and its list of the day. No
 * two share a variant. An answered yes or no habit shows only "Change", which brings its answers
 * back; the focus follows the buttons that replace the pressed one.
 */
export function TodayHabitActions({
  item,
  day,
  when,
  habitDay,
}: {
  item: TodayHabit;
  day: LocalDate;
  when: DayOnScreen;
  habitDay: HabitDay;
}) {
  const { t } = useTranslation('today');
  const [changing, setChanging] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  const follow = useRef(false);
  const answered = habitDay.actions[0]?.id === 'change';
  const choosing = answered && changing;
  const shown = choosing ? habitDay.answers : habitDay.actions;
  const key = shown.map(({ id }) => id).join();

  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    first.current?.focus();
  }, [key]);

  const press = (action: HabitDayAction) => {
    const swaps = action.id === 'change' || habitDay.answers.some(({ id }) => id === action.id);
    follow.current = swaps;
    if (action.id === 'change') {
      setChanging(true);
      return;
    }
    if (swaps) setChanging(false);
    action.onSelect();
  };
  const outlined = answered || shown.length > 1;

  return (
    <>
      {shown.map((action, index) => (
        <Button
          key={action.id}
          ref={index === 0 ? first : undefined}
          type="button"
          size="sm"
          variant={index === 0 && action.id !== 'change' ? 'primary' : 'secondary'}
          icon={action.icon}
          aria-label={action.name}
          onClick={() => press(action)}
          {...(action.disabledReason
            ? { disabled: true as const, disabledReason: action.disabledReason }
            : {})}
        >
          {action.label}
        </Button>
      ))}
      {choosing ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('card.actionOf', { action: t('card.clear'), habit: item.habit.title })}
          onClick={() => {
            follow.current = true;
            setChanging(false);
            habitDay.clear();
          }}
        >
          {t('card.clear')}
        </Button>
      ) : item.routine ? (
        // Its list waits while an answer is chosen: that step already takes the three variants.
        <TodayRoutine
          item={item}
          day={day}
          upcoming={when === 'tomorrow' || when === 'later'}
          variant={outlined ? 'ghost' : 'secondary'}
        />
      ) : null}
    </>
  );
}
