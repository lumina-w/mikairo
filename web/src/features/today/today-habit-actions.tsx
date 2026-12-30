import { Button, type ButtonDisabledProps, HabitLogRowAction } from '@mikairo/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TodayRoutine } from '@/features/routines/today-routine';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import type { HabitAside } from '@/features/today/detail/habit-detail-dialog';
import type { HabitDay, HabitDayAction } from '@/features/today/use-habit-day';
import type { TodayHabit } from '@/features/today/use-today';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * The buttons of a habit of Today: its list of the day and the ways to log it, the main one last, at
 * the right. No
 * two share a variant. An answered yes or no habit shows only "Change", which brings its answers
 * back; the focus follows the buttons that replace the pressed one.
 */
export function TodayHabitActions({
  item,
  day,
  when,
  habitDay,
  view,
  aside,
}: {
  item: TodayHabit;
  day: LocalDate;
  when: DayOnScreen;
  habitDay: HabitDay;
  /** In the list each variant keeps its column, filled or not (owner, 30-12-2026). */
  view: 'cards' | 'list';
  /** Puts the habit aside for the day, or brings it back; left out while it cannot be. */
  aside?: HabitAside | undefined;
}) {
  const { t } = useTranslation('today');
  const [changing, setChanging] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  const follow = useRef(false);
  const answered = habitDay.actions[0]?.id === 'change';
  // The answer is gone: the next one starts closed.
  if (changing && !answered) setChanging(false);
  const choosing = answered && changing;
  const shown = choosing ? habitDay.answers : habitDay.actions;
  const key = shown.map(({ id }) => id).join();

  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    first.current?.focus();
  }, [key, choosing]);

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
  const list = view === 'list';
  const outlined = answered || shown.length > 1;
  const place = (column: 'ghost' | 'secondary' | 'primary', button: ReactNode, key?: string) =>
    list ? (
      <HabitLogRowAction key={key} column={column}>
        {button}
      </HabitLogRowAction>
    ) : (
      button
    );

  return (
    <>
      {choosing
        ? place(
            'ghost',
            <Button
              type="button"
              fullWidth={list}
              size="sm"
              variant="ghost"
              aria-label={t('card.actionOf', { action: t('card.clear'), habit: item.habit.title })}
              onClick={() => {
                follow.current = true;
                habitDay.clear();
              }}
            >
              {t('card.clear')}
            </Button>,
          )
        : item.routine
          ? // Its list waits while an answer is chosen: that step already takes the three variants.
            place(
              'ghost',
              <TodayRoutine
                fullWidth={list}
                item={item}
                day={day}
                when={when}
                variant={list || outlined ? 'ghost' : 'secondary'}
              />,
            )
          : aside
            ? // With a list of the day, which takes this place, it stays in the detail.
              place(
                'ghost',
                <Button
                  type="button"
                  fullWidth={list}
                  size="sm"
                  variant="ghost"
                  aria-label={t('card.actionOf', {
                    action: t(aside.on ? 'aside.show' : 'aside.hide'),
                    habit: item.habit.title,
                  })}
                  onClick={() => aside.set(!aside.on)}
                >
                  {t(`aside.${aside.on ? 'show' : 'hide'}${list ? 'Short' : ''}`)}
                </Button>,
              )
            : null}
      {/* Right to left by importance: the main button is the last one, at the right. */}
      {[...shown].reverse().map((action) => {
        const blocked: ButtonDisabledProps = action.disabledReason
          ? { disabled: true, disabledReason: action.disabledReason }
          : {};
        const variant = action === shown[0] && action.id !== 'change' ? 'primary' : 'secondary';
        return place(
          variant,
          <Button
            key={action.id}
            ref={action === shown[0] ? first : undefined}
            type="button"
            size="sm"
            fullWidth={list}
            variant={variant}
            icon={action.icon}
            aria-label={action.name}
            onClick={() => press(action)}
            {...blocked}
          >
            {list ? action.shortLabel : action.label}
          </Button>,
          action.id,
        );
      })}
    </>
  );
}
