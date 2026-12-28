import type { components } from '@/shared/api/schema.gen';

export type Week = components['schemas']['Week'];
export type DayStatus = components['schemas']['DayStatus'];

/** The day kept its minimum: `partial` is between the minimum and the target (R3, R4). */
const MET: DayStatus[] = ['minimum', 'partial', 'target', 'protected'];
const EVALUATED: DayStatus[] = ['failed', ...MET];

export const isMet = (status: DayStatus): boolean => MET.includes(status);

/** Share of due habits that met their minimum on a day (week footer, Today week strip); null when nothing was due yet. */
export function dayCompletion(week: Week, dayIndex: number): number | null {
  let due = 0;
  let met = 0;
  for (const row of week.habits) {
    const cell = row.cells[dayIndex];
    if (!cell || !EVALUATED.includes(cell.status)) continue;
    due += 1;
    if (isMet(cell.status)) met += 1;
  }
  return due === 0 ? null : met / due;
}

/** Week total: met cells over evaluated cells. */
export function weekCompletion(week: Week): number | null {
  let due = 0;
  let met = 0;
  for (const row of week.habits) {
    for (const cell of row.cells) {
      if (!EVALUATED.includes(cell.status)) continue;
      due += 1;
      if (isMet(cell.status)) met += 1;
    }
  }
  return due === 0 ? null : met / due;
}
