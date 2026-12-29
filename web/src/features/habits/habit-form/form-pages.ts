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
  return {
    choosesUnit: !fixed && free && draft.subcategory.allowed_units.length > 1,
    choosesCurrency: !fixed && unit === 'money',
    choosesServing: !fixed && free && unit === 'milliliters',
    hasAmounts: unit !== 'yes_no',
    hasMore:
      (canRepeat(draft) && (!fixed || draft.repeatable || draft.serving !== null)) ||
      draft.subcategory.allowed_units.some((value) => value !== unit),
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
  const pages = (
    tab: DialogTab,
    step: FormStep,
    groups: readonly (readonly (StepPart | false)[])[],
  ): FormPage[] =>
    groups
      .map((group) => group.filter((part) => part !== false))
      .flatMap((group) => (wide ? [group] : group.map((part) => [part])))
      .filter((parts) => parts.length > 0)
      .map((parts) => ({ tab, step, parts }));
  // A checkpoint takes the place of the goal (R34).
  const inCheckpoint = draft.checkpoint !== undefined;
  const { choosesUnit, choosesCurrency, choosesServing, hasAmounts, hasMore } = measureFields(
    draft,
    editing,
  );
  // The month of days to pick from takes a page of its own on the wide card too.
  const month = draft.frequency === 'monthly' && draft.monthlyMode === 'month_days';
  const times = draft.reminders.length;
  return [
    ...(editing ? [] : [place]),
    ...pages('name', 'name', [['name'], ['label']]),
    // A habit keeps its kind of link, but a calendar one can move to another series or goal (R26).
    ...(freeOnly
      ? []
      : pages('name', 'link', [
          [!editing && 'kind'],
          [draft.linkType === 'calendar' && 'series'],
          [draft.linkType === 'calendar' && !inCheckpoint && 'goal'],
        ])),
    ...(editing ? [{ tab: 'name', step: 'fixed', parts: [] } as const] : []),
    ...pages('frequency', 'frequency', [
      ['frequency', draft.frequency !== 'quarterly' && !month && 'days'],
      [month && 'days'],
      ['end'],
    ]),
    ...pages('measure', 'measure', [
      [(choosesUnit || choosesCurrency || choosesServing) && 'unit'],
      [hasAmounts && 'amounts'],
      [hasMore && 'more'],
    ]),
    { tab: 'measure', step: 'horizon', parts: [] },
    ...pages('reminders', 'reminders', [
      ['reminders', times > 0 && times <= TIMES_BESIDE && 'times'],
      [times > TIMES_BESIDE && 'times'],
      [!editing && 'habit'],
      [!editing && 'plan'],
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
      step === place.step && (place.part === undefined || parts.includes(place.part)),
  );
  return Math.max(0, exact >= 0 ? exact : pages.findIndex(({ step }) => step === place.step));
}
