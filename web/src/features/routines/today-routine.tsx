import { Button } from '@mikairo/ui';
import { ListChecks } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RoutineListSheet } from '@/features/routines/routine-list-sheet';
import { useMarkItem } from '@/features/routines/use-routine';
import type { TodayHabit } from '@/features/today/use-today';
import type { LocalDate } from '@/shared/lib/dates';

/** The list of the day of a habit, on its card (flow 23, step 5): how much is done, and its items. */
export function TodayRoutine({
  item,
  day,
  upcoming,
  variant = 'secondary',
}: {
  item: TodayHabit;
  day: LocalDate;
  /** The day has not come yet: its items show, and none is ticked. */
  upcoming: boolean;
  /** `ghost` beside a secondary Button: the actions of a card never repeat a variant. */
  variant?: 'ghost' | 'secondary';
}) {
  const { t } = useTranslation('routines');
  const mark = useMarkItem();
  const [open, setOpen] = useState(false);
  const routine = item.routine;
  if (!routine) return null;
  const done = routine.items.filter((row) => row.done).length;
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        icon={ListChecks}
        onClick={() => setOpen(true)}
      >
        {t('today', { name: routine.name, done, total: routine.items.length })}
      </Button>
      {open ? (
        <RoutineListSheet
          name={routine.name}
          habit={item.habit.title}
          items={routine.items}
          readOnlyReason={upcoming ? t('future') : undefined}
          onTick={(row, next) =>
            void mark({ routine: routine.routine, item: row, local_date: day }, next)
          }
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
