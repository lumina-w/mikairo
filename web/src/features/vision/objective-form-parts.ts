import {
  type ObjectiveDraft,
  type ObjectiveRules,
  periodsFor,
} from '@/features/vision/objective-draft';
import type { VisionPeriod } from '@/features/vision/vision-periods';

/** The months of each quarter, a row for each. */
type MonthRow = `months${1 | 2 | 3 | 4}`;

/** The parts of the first step (title and area, type, model, image and its words) and of the last one. */
export type FormPart =
  | 'what'
  | 'type'
  | 'model'
  | 'image'
  | 'words'
  | 'deadline'
  | 'priority'
  | 'halves'
  | 'firstQuarters'
  | 'lastQuarters'
  | MonthRow;

/** The rows of the periods, each one a part or a piece of one. */
export const CHECKPOINT_ROWS = [
  'halves',
  'firstQuarters',
  'lastQuarters',
  'months1',
  'months2',
  'months3',
  'months4',
] as const satisfies readonly FormPart[];

export const rowOf = ({ number, span }: VisionPeriod): (typeof CHECKPOINT_ROWS)[number] =>
  span === 'half_year'
    ? 'halves'
    : span === 'quarter'
      ? number <= 2
        ? 'firstQuarters'
        : 'lastQuarters'
      : (`months${Math.ceil(number / 3)}` as MonthRow);

/** The parts that still ask something: one whose periods all ended or go past the deadline is left out. */
export function partsWithPeriods(
  parts: readonly (readonly FormPart[])[],
  draft: ObjectiveDraft,
  rules: ObjectiveRules,
): readonly (readonly FormPart[])[] {
  // Without a date no period is known yet.
  if (!draft.deadline) return parts;
  const rows: readonly FormPart[] = periodsFor(draft, rules).map(rowOf);
  return parts.filter(
    (part) => part.includes('deadline') || part.some((row) => rows.includes(row)),
  );
}
