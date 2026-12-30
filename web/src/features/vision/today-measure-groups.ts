import type { AreaName } from '@/features/categories/use-area-name';
import type { TodayMeasure } from '@/features/vision/measure-writes';
import { type LocalDate, type WeekRule, weekStartFor } from '@/shared/lib/dates';

/** The measures of Today of one life area. */
export interface TodayMeasureArea {
  key: string;
  /** The name of the area, when the tree is known. */
  name: string | undefined;
  /** How many of them have a value this week. */
  done: number;
  total: number;
  measures: TodayMeasure[];
}

/** The week that today is in, for the person. */
export interface MeasureWeek {
  today: LocalDate;
  weekRule: WeekRule;
}

/** Whether a measure has a value of this week of the person. */
export const isRecordedThisWeek = (
  { last_date: last }: Pick<TodayMeasure, 'last_date'>,
  { today, weekRule }: MeasureWeek,
) => last !== null && last >= weekStartFor(today, weekRule);

export const countRecorded = (measures: readonly TodayMeasure[], week: MeasureWeek) => ({
  done: measures.filter((row) => isRecordedThisWeek(row, week)).length,
  total: measures.length,
});

/** The measures of Today by area, areas and measures by name. */
export function groupTodayMeasures(
  measures: readonly TodayMeasure[],
  { week, areaName, locale }: { week: MeasureWeek; areaName: AreaName; locale: string },
): TodayMeasureArea[] {
  const { compare } = new Intl.Collator(locale);
  const inOrder = [...measures].sort((a, b) => compare(a.title, b.title));
  return [...new Set(inOrder.map((row) => row.area))]
    .map((key) => {
      const ofArea = inOrder.filter((row) => row.area === key);
      return { key, name: areaName(key), ...countRecorded(ofArea, week), measures: ofArea };
    })
    .sort((a, b) => compare(a.name ?? '', b.name ?? ''));
}
