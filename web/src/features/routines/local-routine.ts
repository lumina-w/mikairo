import type { Routine } from '@/features/routines/routine-week';
import { periodOf } from '@/features/tasks/local-tasks';
import type { TaskOwner } from '@/features/tasks/use-tasks';
import { type LocalDate, weekDates, weekStartFor, type WeekStartDay } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** A week of the routine pulled to this device, as the API answers it, or `null` without its owner. */
export async function localRoutine(
  owner: TaskOwner,
  week: LocalDate,
  today: LocalDate,
  weekStartDay: WeekStartDay,
): Promise<Routine | null> {
  const period = await periodOf(owner, today);
  if (!period) return null;
  const days = weekDates(weekStartFor(week, weekStartDay));
  const start = days[0] ?? week;
  const end = days[6] ?? week;
  const versions = (await db.routines.where(owner.kind).equals(owner.id).toArray()).sort((a, b) =>
    a.effective_from.localeCompare(b.effective_from),
  );
  const shown = (version: (typeof versions)[number] | undefined) =>
    version
      ? {
          id: version.id,
          effective_from: version.effective_from,
          lists: version.lists.map((list) => ({ ...list, in_today: true })),
        }
      : null;
  const thisWeek = start <= today && today <= end;
  return {
    checkpoint: owner.kind === 'checkpoint' ? owner.id : null,
    goal: owner.kind === 'goal' ? owner.id : null,
    editable: period.open,
    // Nothing is saved offline, so nothing says from when it would apply.
    saves_on: null,
    week_start: start,
    week_end: end,
    current: shown(versions.filter((version) => version.effective_from <= end).at(-1)),
    waiting: thisWeek ? shown(versions.find((version) => version.effective_from > end)) : null,
    marks: await db.routine_marks.where('local_date').between(start, end, true, true).toArray(),
    copy_from: null,
  };
}
