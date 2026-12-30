import type { AreaName } from '@/features/categories/use-area-name';
import type { TodaySaving } from '@/features/savings/use-savings';
import type { LocalDate } from '@/shared/lib/dates';

/** The savings plans of Today of one objective. */
export interface TodaySavingGroup {
  /** The objective. */
  key: string;
  title: string;
  plans: TodaySaving[];
}

/** The savings plans of Today of one life area. */
export interface TodaySavingArea {
  key: string;
  /** The name of the area, when the tree is known. */
  name: string | undefined;
  /** How many of its plans ask for nothing by today. */
  done: number;
  total: number;
  objectives: TodaySavingGroup[];
}

/**
 * Whether a plan asks for nothing by today: its period has its amount, or the day to put it aside
 * is still ahead. It is the opposite of what makes the API list a plan in `contributions`.
 */
export const isUpToDate = (
  { amount, due_on: dueOn }: Pick<TodaySaving, 'amount' | 'due_on'>,
  today: LocalDate,
) => amount === 0 || dueOn === null || dueOn > today;

/** How many plans ask for nothing by today. */
export const countUpToDate = (savings: readonly TodaySaving[], today: LocalDate) => ({
  done: savings.filter((line) => isUpToDate(line, today)).length,
  total: savings.length,
});

/** The plans of Today by area and objective, the nearest date first, then by name. */
export function groupTodaySavings(
  savings: readonly TodaySaving[],
  { today, areaName, locale }: { today: LocalDate; areaName: AreaName; locale: string },
): TodaySavingArea[] {
  const { compare } = new Intl.Collator(locale);
  // A plan with nothing due goes last.
  const dueOf = (line: TodaySaving) => line.due_on ?? '9999';
  const inOrder = [...savings].sort(
    (a, b) => dueOf(a).localeCompare(dueOf(b)) || compare(a.name, b.name),
  );
  // Each group takes the place of its first plan.
  return [...new Set(inOrder.map((line) => line.area))].map((area) => {
    const ofArea = inOrder.filter((line) => line.area === area);
    return {
      key: area,
      name: areaName(area),
      ...countUpToDate(ofArea, today),
      objectives: [...new Set(ofArea.map((line) => line.objective))].map((key) => {
        const plans = ofArea.filter((line) => line.objective === key);
        return { key, title: plans[0]?.objective_title ?? '', plans };
      }),
    };
  });
}
