import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, weekStartFor } from '@/shared/lib/dates';

type Schemas = components['schemas'];
type Routine = Schemas['Routine'];
type Version = NonNullable<Routine['current']>;

/** The routines of the mocked account by the checkpoint or goal they hang from (flow 23). */
export const routineVersions = new Map<string, Version[]>();
export const routineMarks = new Map<string, Schemas['RoutineMark']>();

const keyOf = (item: string, date: string) => `${item}:${date}`;

export function resetMockRoutines(): void {
  const sample = example<Routine>('getCheckpointRoutine');
  routineVersions.clear();
  routineMarks.clear();
  if (sample.current)
    routineVersions.set(sample.checkpoint ?? '', [structuredClone(sample.current)]);
  for (const mark of sample.marks) routineMarks.set(keyOf(mark.item, mark.local_date), { ...mark });
}
resetMockRoutines();

/** The weeks of the mocks start on Monday, as the mocked account does. */
export const mockWeek = (day: string) => {
  const start = weekStartFor(day, 0);
  return { start, end: addDaysLocal(start, 6) };
};

export function mockRoutine(
  owner: string,
  links: Pick<Routine, 'checkpoint' | 'goal'>,
  today: string,
  week: string,
  open: boolean,
): Routine {
  const { start, end } = mockWeek(week);
  const versions = routineVersions.get(owner) ?? [];
  const [first] = versions;
  const now = mockWeek(today);
  const inFirstWeek =
    first !== undefined && versions.length === 1 && today <= mockWeek(first.effective_from).end;
  const items = versions.flatMap((v) => v.lists.flatMap((list) => list.items.map(({ id }) => id)));
  return {
    ...links,
    editable: open,
    saves_on: !open
      ? null
      : first === undefined
        ? today
        : inFirstWeek
          ? first.effective_from
          : addDaysLocal(now.end, 1),
    week_start: start,
    week_end: end,
    current: versions.filter((v) => v.effective_from <= end).at(-1) ?? null,
    waiting: start === now.start ? (versions.find((v) => v.effective_from > end) ?? null) : null,
    marks: [...routineMarks.values()].filter(
      (mark) => items.includes(mark.item) && mark.local_date >= start && mark.local_date <= end,
    ),
    copy_from: null,
  };
}

export function saveMockRoutine(
  owner: string,
  starts: string,
  lists: readonly Schemas['RoutineListInput'][],
): void {
  const saved: Version['lists'] = lists.map((list) => ({
    ...list,
    id: list.id ?? crypto.randomUUID(),
    items: list.items.map((item) => ({ id: item.id ?? crypto.randomUUID(), text: item.text })),
    in_today: true,
  }));
  const versions = routineVersions.get(owner) ?? [];
  const same = versions.find((v) => v.effective_from === starts);
  if (same) same.lists = saved;
  else versions.push({ id: crypto.randomUUID(), effective_from: starts, lists: saved });
  routineVersions.set(owner, versions);
}

/** A tick from `/sync/push`: one row per item and day, whose id the device takes. */
export function pushMark(data: Schemas['RoutineMarkSync']): Schemas['RoutineMark'] {
  const key = keyOf(data.item, data.local_date);
  const mark = { ...data, id: routineMarks.get(key)?.id ?? data.id };
  routineMarks.set(key, mark);
  return mark;
}

export const isMockMarked = (item: string, date: string) =>
  routineMarks.get(keyOf(item, date))?.done ?? false;
