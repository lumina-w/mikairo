import type { components } from '@/shared/api/schema.gen';

type Schemas = components['schemas'];
export type Routine = Schemas['Routine'];
export type RoutineList = Schemas['RoutineList'];
export type RoutineListInput = Schemas['RoutineListInput'];
export type RoutineMark = Schemas['RoutineMark'];
type Habit = Schemas['Habit'];

export const NAME_MAX = 40;
export const ITEM_MAX = 120;
export const ITEMS_MAX = 20;
export const LISTS_PER_DAY = 3;
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

/** The weekdays a habit can be due on: any of them for "X times a month" and quarterly (decision 4). */
export function weekdaysOf(
  habit: Pick<Habit, 'frequency' | 'monthly_mode' | 'schedule_days'>,
): readonly Weekday[] {
  if (
    habit.frequency === 'quarterly' ||
    habit.monthly_mode === 'month_days' ||
    habit.monthly_mode === 'any_day' ||
    !habit.schedule_days?.length
  )
    return WEEKDAYS;
  return WEEKDAYS.filter((day) => habit.schedule_days?.includes(day));
}

/** One item per line, as the form edits them. */
export function linesOf(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * The items of the text, each with the id it had: a line that did not change keeps its own, and an
 * edited one takes the id left at its place, so the marks of the week stay with it.
 */
export function itemsFrom(
  text: string,
  before: readonly { id: string; text: string }[],
): { id?: string; text: string }[] {
  const lines = linesOf(text);
  const left = [...before];
  const same = lines.map((line) => {
    const index = left.findIndex((item) => item.text === line);
    return index < 0 ? undefined : left.splice(index, 1)[0]?.id;
  });
  const spare = new Set(left.map((item) => item.id));
  return lines.map((line, index) => {
    const own = same[index];
    if (own) return { id: own, text: line };
    const edited = before[index]?.id;
    if (edited && spare.delete(edited)) return { id: edited, text: line };
    return { text: line };
  });
}

export interface ListDraft {
  habit: string;
  days: readonly Weekday[];
  name: string;
  text: string;
}

const asInput = ({ id, habit, weekday, name, items }: RoutineList): RoutineListInput => ({
  id,
  habit,
  weekday,
  name,
  items: items.map((item) => ({ id: item.id, text: item.text })),
});

/**
 * The week after saving a draft: the edited list stays on its day, or moves to the first one chosen,
 * and every other day takes a list of its own.
 */
export function withList(
  lists: readonly RoutineList[],
  draft: ListDraft,
  edited?: RoutineList,
): RoutineListInput[] {
  const days = [...draft.days].sort((a, b) => a - b);
  const home = edited && days.find((day) => day === edited.weekday) ? edited.weekday : days[0];
  const name = draft.name.trim();
  const saved = days.map((weekday): RoutineListInput => {
    const own = edited !== undefined && weekday === home;
    return {
      ...(own ? { id: edited.id } : {}),
      habit: draft.habit,
      weekday,
      name,
      items: own
        ? itemsFrom(draft.text, edited.items)
        : linesOf(draft.text).map((text) => ({ text })),
    };
  });
  return [...lists.filter((list) => list.id !== edited?.id).map(asInput), ...saved];
}

export function withoutList(lists: readonly RoutineList[], id: string): RoutineListInput[] {
  return lists.filter((list) => list.id !== id).map(asInput);
}

export type ListProblem =
  'habit' | 'days' | 'notDue' | 'taken' | 'name' | 'items' | 'tooMany' | 'long';

/** The first rule a draft breaks, in the order of the form. */
export function listProblem(
  draft: ListDraft,
  habit: Pick<Habit, 'frequency' | 'monthly_mode' | 'schedule_days'> | undefined,
  others: readonly RoutineList[],
): ListProblem | undefined {
  if (!habit) return 'habit';
  if (draft.days.length === 0) return 'days';
  const due = weekdaysOf(habit);
  if (draft.days.some((day) => !due.includes(day))) return 'notDue';
  if (
    others.some((list) => list.habit === draft.habit && draft.days.some((d) => d === list.weekday))
  )
    return 'taken';
  if (!draft.name.trim()) return 'name';
  const lines = linesOf(draft.text);
  if (lines.length === 0) return 'items';
  if (lines.length > ITEMS_MAX) return 'tooMany';
  if (lines.some((line) => line.length > ITEM_MAX)) return 'long';
  return undefined;
}
