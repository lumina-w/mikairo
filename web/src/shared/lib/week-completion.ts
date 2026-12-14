import type { components } from '@/shared/api/schema.gen';

export type Week = components['schemas']['Week'];
export type DayStatus = components['schemas']['DayStatus'];

const MET: DayStatus[] = ['met', 'clean', 'protected'];
const EVALUATED: DayStatus[] = ['met', 'partial', 'missed', 'clean', 'relapse', 'protected'];

/** Share of due habits that met their minimum on a day (week footer, Today week strip); null when nothing was due yet. */
export function dayCompletion(week: Week, dayIndex: number): number | null {
  let due = 0;
  let met = 0;
  for (const row of week.habits) {
    const cell = row.cells[dayIndex];
    if (!cell || !EVALUATED.includes(cell.status)) continue;
    due += 1;
    if (MET.includes(cell.status)) met += 1;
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
      if (MET.includes(cell.status)) met += 1;
    }
  }
  return due === 0 ? null : met / due;
}
