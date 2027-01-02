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

/** The problems each question stops on. */
export const STEP_PROBLEMS: Record<FormStep, readonly DraftProblem[]> = {
  place: [],
  name: ['title', 'titleDigits', 'description'],
  link: ['series', 'goal'],
  fixed: [],
  frequency: ['days', 'nthDay', 'monthDays', 'endDate', 'endCount'],
  measure: ['minimum', 'target'],
  horizon: [],
  reminders: [],
};

/** The part of a question that holds the field of each problem. */
export const PROBLEM_PARTS: Partial<Record<DraftProblem, StepPart>> = {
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
  // A second unit takes the room of the horizon.
  const horizonBeside = wide && !editing && hasMore && !choosesExtra;
  // The month of days to pick from takes a page of its own on the wide card too.
  const month = !calendar && draft.frequency === 'monthly' && draft.monthlyMode === 'month_days';
  // The days of a calendar habit are the ones of its series, never chosen (R14).
  const days = !calendar && draft.frequency !== 'quarterly' && !month && 'days';
  const times = draft.reminders.length;
  // The goal sits where the free habit has its own, and the series take a page.
  const link: Group[] = editing ? [[series], [goal]] : [['kind', goal], [series]];
  // The choice of unit and the serving are two rows, which leave no room for the amounts.
  const measure: Group[] = choosesUnit && choosesServing ? [[unit], [amounts]] : [[unit, amounts]];
  return [
    ...(editing ? [] : [place]),
    ...pages('name', 'name', [['name', 'label']]),
    // A habit keeps its kind of link, but a calendar one can move to another series or goal (R26).
    ...(freeOnly ? [] : pages('name', 'link', link)),
    ...(editing ? [{ tab: 'name', step: 'fixed', parts: [] } as const] : []),
    ...pages('frequency', 'frequency', [
      ['frequency', days, endBeside && 'end'],
      [month && 'days'],
      [!endBeside && 'end'],
    ]),
    ...pages('measure', 'measure', [...measure, [hasMore && 'more', horizonBeside && 'horizon']]),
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
  const part = PROBLEM_PARTS[problem];
  return (
    STEP_PROBLEMS[page.step].includes(problem) &&
    (page.parts.length === 0 || (part !== undefined && page.parts.includes(part)))
  );
}

/** Where a form is: its question and, when one was opened, the part of it. */
export interface PagePlace {
  step: FormStep;
  part?: StepPart | undefined;
}

/** The page that shows a place, or the first one of its question when that part is gone. */
export function pageIndexOf(pages: readonly FormPage[], place: PagePlace): number {
  const exact = pages.findIndex(
    ({ step, parts }) =>
      (step === place.step && (place.part === undefined || parts.includes(place.part))) ||
      (place.step === 'horizon' && parts.includes('horizon')),
  );
  return Math.max(0, exact >= 0 ? exact : pages.findIndex(({ step }) => step === place.step));
}
