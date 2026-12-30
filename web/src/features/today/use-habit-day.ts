import type { HabitCardStatus } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  type LucideIcon,
  PencilLine,
  Play,
  Plus,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import { useCallback, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { useSessionStore } from '@/features/sessions/session-store';
import { useNow } from '@/features/sessions/use-now';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { type HabitAction, type HabitView, habitView } from '@/features/today/today-habit-view';
import { type Today, type TodayHabit, useAnswerDay } from '@/features/today/use-today';
import { queryKeys } from '@/shared/api/query-keys';
import { deviceTimeZone, formatInstant, type LocalDate } from '@/shared/lib/dates';

const ICONS: Record<HabitAction, LucideIcon> = {
  change: RotateCcw,
  clean: Check,
  done: Check,
  log: PencilLine,
  logUse: PencilLine,
  noRelapse: Check,
  notDone: X,
  relapse: X,
  serving: Plus,
  session: Play,
  stopwatch: Timer,
  viewSession: ArrowRight,
};

/** What each answer of a day logs. */
const ANSWERS = { clean: 0, done: 1, noRelapse: 0, notDone: 0, relapse: 1 } as const;

const isAnswer = (id: HabitAction): id is keyof typeof ANSWERS => id in ANSWERS;

/** An action of the day, ready for a Button. */
export interface HabitDayAction {
  id: HabitAction;
  /** The visible text. */
  label: string;
  /** The visible text in a column of the list, which has less room. */
  shortLabel: string;
  /** The accessible name, which adds the habit. */
  name: string;
  icon: LucideIcon;
  onSelect: () => void;
  disabledReason?: string | undefined;
}

export interface HabitDay {
  view: HabitView;
  status: HabitCardStatus;
  /** The status in words. */
  statusLabel: string;
  /** The status in a column of the list, without what follows from it. */
  shortStatusLabel: string;
  actions: readonly HabitDayAction[];
  /** The answers of a yes or no habit, to choose again after `change`. */
  answers: readonly HabitDayAction[];
  /** Takes the answer of the day back. */
  clear: () => void;
}

/** The view of the day the page already has, without asking for it. */
function useCachedToday(date: string | undefined, active: boolean) {
  const client = useQueryClient();
  const key = queryKeys.views.today(date);
  const today = useSyncExternalStore(
    useCallback(
      (onChange: () => void) =>
        active ? client.getQueryCache().subscribe(onChange) : () => undefined,
      [client, active],
    ),
    () => (active ? client.getQueryData<Today>(key) : undefined),
  );
  return { today, readAt: client.getQueryState(key)?.dataUpdatedAt ?? 0 };
}

/**
 * How a habit stands on the day on screen, in words, with the ways to log it wired (flow 08): the
 * card, the row and the detail of Today draw the same thing from it. The rules are in `habitView`.
 */
export function useHabitDay({
  item,
  day,
  when,
  onServing,
  onOpenSheet,
}: {
  item: TodayHabit;
  day: LocalDate;
  when: DayOnScreen;
  onServing: (item: TodayHabit) => void;
  onOpenSheet: (item: TodayHabit) => void;
}): HabitDay {
  const { t, i18n } = useTranslation(['today', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const showTimer = useTimerDialog((store) => store.show);
  const timeZone = useMe().data?.timezone ?? deviceTimeZone();
  const { habit } = item;
  const calendar = habit.link_type === 'calendar';
  const now = useNow(calendar && when === 'today');
  const { today, readAt } = useCachedToday(when === 'today' ? undefined : day, calendar);
  const running = useSessionStore((store) => store.active?.habitId === habit.id);
  const answer = useAnswerDay(day);

  const blocks =
    today?.calendar_blocks ??
    (item.calendar_block ? [{ ...item.calendar_block, habits: [habit.id] }] : []);
  const view = habitView(item, { when, blocks, now, readAt, running });
  const time = view.block
    ? formatInstant(view.block.start_at, timeZone, locale, { hour: 'numeric', minute: '2-digit' })
    : '';
  // The words for nothing name the day on screen.
  const context = when === 'today' ? undefined : 'otherDay';
  const statusLabel = t(`state.${view.state}`, { time, context });

  const labelOf = (id: HabitAction) => {
    switch (id) {
      case 'log':
        return t('card.logAction');
      case 'serving':
        return t('card.serving', {
          amount: amountText(habit.serving ?? 0, habit.unit, habit.currency, t, locale),
        });
      case 'session':
        return t('card.startSession');
      default:
        return t(`card.${id}`, { context });
    }
  };
  const nameOf = (id: HabitAction) => {
    if (id === 'log') return t('card.log', { habit: habit.title });
    if (id === 'serving')
      return t('card.add', {
        amount: amountText(habit.serving ?? 0, habit.unit, habit.currency, t, locale),
      });
    // It takes the focus after an answer, so its name also says the result.
    if (id === 'change')
      return t('card.changeOf', { action: labelOf(id), habit: habit.title, status: statusLabel });
    return t('card.actionOf', { action: labelOf(id), habit: habit.title });
  };
  const select = (id: HabitAction) => {
    if (isAnswer(id)) void answer(item, ANSWERS[id]);
    else if (id === 'log' || id === 'logUse') onOpenSheet(item);
    else if (id === 'serving') onServing(item);
    else if (id === 'stopwatch') showTimer({ kind: 'stopwatch', habit });
    else if (id === 'session' || id === 'viewSession')
      showTimer({ kind: 'session', habits: [habit] });
  };
  const wire = (id: HabitAction): HabitDayAction => ({
    id,
    label: labelOf(id),
    shortLabel:
      id === 'session' || id === 'logUse' || id === 'viewSession' ? t(`short.${id}`) : labelOf(id),
    name: nameOf(id),
    icon: ICONS[id],
    onSelect: () => select(id),
    ...(view.closed
      ? { disabledReason: t(`${calendar ? 'blocks' : 'card'}.${view.closed}`) }
      : id === 'session' && view.start && view.start !== 'open'
        ? { disabledReason: t(`blocks.${view.start}`, { time, title: view.clash }) }
        : {}),
  });

  return {
    view,
    status: view.status,
    statusLabel,
    shortStatusLabel:
      view.state === 'noLog' || view.state === 'noLogYesNo' ? t('short.noLog') : statusLabel,
    actions: view.actions.map(wire),
    answers: (habit.kind === 'negative'
      ? (['noRelapse', 'relapse'] as const)
      : (['done', 'notDone'] as const)
    ).map(wire),
    clear: () => void answer(item, null),
  };
}
