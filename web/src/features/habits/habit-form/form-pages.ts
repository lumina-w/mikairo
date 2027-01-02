import type { StepPart } from '@/features/habits/habit-form/form-helpers';
import {
  canRepeat,
  type DraftProblem,
  type HabitDraft,
  unitOf,
} from '@/features/habits/habit-form/habit-draft';

/** More reminders than these take a page of their own on the wide card too. */
const TIMES_BESIDE = 6;

/** The steps of the form of a habit (owner, 29-12-2026). */
export const DIALOG_TABS = ['place', 'name', 'frequency', 'measure', 'reminders'] as const;
export type DialogTab = (typeof DIALOG_TABS)[number];

/** The questions of the form; `fixed` lists what an edit cannot change (R26). */
export type FormStep =
  'place' | 'name' | 'link' | 'fixed' | 'frequency' | 'measure' | 'horizon' | 'reminders';

/** What the form shows at once: a question, or some of its parts when it does not fit whole. */
export interface FormPage {
  tab: DialogTab;
  step: FormStep;
  /** Empty when the question has no parts. */
  parts: readonly StepPart[];
}

/** The part that holds the field of each problem, whatever question its page belongs to. */
export const PROBLEM_PARTS: Record<DraftProblem, StepPart> = {
  title: 'name',
  titleDigits: 'name',
  description: 'name',
  series: 'series',
  goal: 'goal',
  days: 'days',
  nthDay: 'days',
  monthDays: 'days',
  endDate: 'end',
  endCount: 'end',
  minimum: 'amounts',
  target: 'amounts',
};

/** Which fields of the measure a draft has; `fixed` is an edit, whose unit is set (R26). */
export function measureFields(draft: HabitDraft, fixed: boolean) {
  const unit = unitOf(draft);
  const free = draft.linkType !== 'calendar';
  const choosesExtra = draft.subcategory.allowed_units.some((value) => value !== unit);
  return {
    choosesUnit: !fixed && free && draft.subcategory.allowed_units.length > 1,
    choosesCurrency: !fixed && unit === 'money',
    choosesServing: !fixed && free && unit === 'milliliters',
    choosesExtra,
    hasAmounts: unit !== 'yes_no',
    hasMore: canRepeat(draft) || choosesExtra,
  };
}

/**
 * The pages of the form, in order. A phone shows one part at a time and a wide card joins the
 * short ones, so nothing scrolls. Without a draft only the place can be asked. `freeOnly` leaves out
 * the free or calendar question.
 */
export function habitPages(
  draft: HabitDraft | undefined,
  {
    wide,
    editing = false,
    freeOnly = false,
  }: { wide: boolean; editing?: boolean; freeOnly?: boolean },
): FormPage[] {
  const place: FormPage = { tab: 'place', step: 'place', parts: [] };
  if (!draft) return [place];
  /** The parts that share a page of the wide card; a part that does not apply is false. */
  type Group = readonly (StepPart | false)[];
  const pages = (tab: DialogTab, step: FormStep, groups: readonly Group[]): FormPage[] =>
    groups
      .map((group) => group.filter((part) => part !== false))
      .flatMap((group) => (wide ? [group] : group.map((part) => [part])))
      .filter((parts) => parts.length > 0)
      .map((parts) => ({ tab, step, parts }));
  // A checkpoint takes the place of the goal (R34).
  const inCheckpoint = draft.checkpoint !== undefined;
  const { choosesUnit, choosesCurrency, choosesServing, choosesExtra, hasAmounts, hasMore } =
    measureFields(draft, editing);
  const unit: StepPart | false = (choosesUnit || choosesCurrency || choosesServing) && 'unit';
  const amounts: StepPart | false = hasAmounts && 'amounts';
  const goal: StepPart | false = draft.linkType === 'calendar' && !inCheckpoint && 'goal';
  const series: StepPart | false = draft.linkType === 'calendar' && 'series';
  // The days of a month add a row, so its end goes on another page.
  const calendar = draft.linkType === 'calendar';
  const endBeside = calendar || draft.frequency !== 'monthly';
  // An edit asks no start, so its horizon is one row and closes the measure, second unit or not.
  // In a new habit a second unit takes its room.
  const horizonBeside =
    wide && (editing ? hasAmounts || hasMore : hasMore && !choosesExtra) && 'horizon';
  // The month of days to pick from takes a page of its own on the wide card too.
  const month = !calendar && draft.frequency === 'monthly' && draft.monthlyMode === 'month_days';
  // The days of a calendar habit are the ones of its series, never chosen (R14).
  const days = !calendar && draft.frequency !== 'quarterly' && !month && 'days';
  const times = draft.reminders.length;
  // An edit asks no kind, so on the wide card its goal goes beside the description.
  const goalBeside = wide && editing && goal;
  // The goal sits where the free habit has its own, and the series take a page.
  const link: Group[] = editing ? [[series], [!goalBeside && goal]] : [['kind', goal], [series]];
  // The choice of unit and the serving are two rows, which leave no room for the amounts.
  const measure: Group[] = editing
    ? [[amounts, !hasMore && horizonBeside]]
    : choosesUnit && choosesServing
      ? [[unit], [amounts]]
      : [[unit, amounts]];
  return [
    ...(editing ? [] : [place]),
    ...pages('name', 'name', [['name', goalBeside, 'label']]),
    // A habit keeps its kind of link, but a calendar one can move to another series or goal (R26).
    ...(freeOnly ? [] : pages('name', 'link', link)),
    ...(editing ? [{ tab: 'name', step: 'fixed', parts: [] } as const] : []),
    ...pages('frequency', 'frequency', [
      ['frequency', days, endBeside && 'end'],
      [month && 'days'],
      [!endBeside && 'end'],
    ]),
    ...pages('measure', 'measure', [...measure, [hasMore && 'more', hasMore && horizonBeside]]),
    ...(horizonBeside ? [] : [{ tab: 'measure', step: 'horizon', parts: [] } as const]),
    ...pages('reminders', 'reminders', [
      ['reminders', times > 0 && times <= TIMES_BESIDE && 'times'],
      [times > TIMES_BESIDE && 'times'],
      [!editing && 'habit', !editing && 'plan'],
    ]),
  ];
}

/** Whether the field of a problem is on a page. */
export function holdsProblem(page: FormPage, problem: DraftProblem): boolean {
  return page.parts.includes(PROBLEM_PARTS[problem]);
}

/** Where a form is: its question and, when one was opened, the part of it. */
export interface PagePlace {
  step: FormStep;
  part?: StepPart | undefined;
}

/**
 * The page that shows a place, or the first one of its question when that part is gone. A part can
 * be on the page of another question: the horizon with the measure, the goal with the name.
 */
export function pageIndexOf(pages: readonly FormPage[], place: PagePlace): number {
  const part = place.part ?? (place.step === 'horizon' ? 'horizon' : undefined);
  const exact = pages.findIndex(({ step, parts }) =>
    part === undefined ? step === place.step : parts.includes(part),
  );
  return Math.max(0, exact >= 0 ? exact : pages.findIndex(({ step }) => step === place.step));
}
