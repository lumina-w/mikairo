import type { LucideIcon } from 'lucide-react';
import { CircleCheck, CircleDot, CircleMinus, Clock, Play, Timer } from 'lucide-react';
import type { StatusPillTone } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import {
  blockProgress,
  type BlockState,
  type SessionBlock,
} from '@/features/sessions/session-blocks';
import { useSessionStore } from '@/features/sessions/session-store';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { blockInTheWay, blockStart } from '@/features/today/today-order';
import type { components } from '@/shared/api/schema.gen';
import { overlappingTitles } from '@/shared/lib/block-overlaps';
import { formatInstant, todayIn } from '@/shared/lib/dates';

type FocusSession = components['schemas']['FocusSession'];

export const BLOCK_MARKS: Record<BlockState, { icon: LucideIcon; tone: StatusPillTone }> = {
  done: { icon: CircleCheck, tone: 'success' },
  live: { icon: CircleDot, tone: 'info' },
  missed: { icon: CircleMinus, tone: 'neutral' },
  pending: { icon: Clock, tone: 'neutral' },
};

export interface BlockView {
  state: BlockState;
  /** The minutes focused against the planned ones, in words. */
  time: string;
  /** What to know about the block: what it overlaps. */
  notice: string | undefined;
  /** Why it cannot start, short enough for a pill; left out when the notice says it. */
  chip: string | undefined;
  /** The button of the block: start its session, or go to the one it has running. */
  action: {
    label: string;
    icon: LucideIcon;
    onSelect: () => void;
    disabledReason: string | undefined;
  };
}

/**
 * How a block looks and what its button does, the same on its card and in its dialog. The button is
 * always there; outside its time it is disabled and says why (R15), as in Today.
 */
export function useBlockView({
  blocks,
  sessions,
  titleOf,
  now,
  timeZone,
}: {
  /** Every block that may be in the way of another. */
  blocks: readonly SessionBlock[];
  sessions: readonly FocusSession[];
  titleOf: (habitId: string) => string;
  now: number;
  timeZone: string;
}): (block: SessionBlock) => BlockView {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const locale = i18n.language;
  const active = useSessionStore((store) => store.active);
  const show = useTimerDialog((store) => store.show);
  const titles = new Intl.ListFormat(locale, { type: 'conjunction' });
  const today = todayIn(timeZone, new Date(now));

  const closedBy = (block: SessionBlock) => {
    const start = blockStart(block, now, blocks);
    if (start === 'open')
      return active ? { chip: t('blocks.chip.running'), reason: t('reasons.running') } : undefined;
    if (start === 'clash') {
      const title = blockInTheWay(block, blocks)?.title ?? '';
      return { notice: t('setup.clash', { title }), reason: t('setup.clash', { title }) };
    }
    if (start === 'ended')
      return { chip: t('blocks.chip.ended'), reason: t('blocks.reason.ended') };
    const sameDay = todayIn(timeZone, new Date(block.start_at)) === today;
    const when = formatInstant(block.start_at, timeZone, locale, {
      ...(sameDay ? {} : { weekday: 'short', day: 'numeric', month: 'short' }),
      hour: 'numeric',
      minute: '2-digit',
    });
    return {
      chip: t(sameDay ? 'blocks.chip.soon' : 'blocks.chip.later', { when }),
      reason: t(sameDay ? 'blocks.reason.soon' : 'blocks.reason.later', { when }),
    };
  };

  return (block) => {
    const { state, focused, planned } = blockProgress(block, sessions, now);
    // One started offline has no block yet: it is the live one of its habit.
    const running =
      active &&
      (active.eventInstance === null
        ? block.in_progress && block.habits.includes(active.habitId)
        : active.eventInstance === block.instance)
        ? active
        : undefined;
    const closed = running ? undefined : closedBy(block);
    const overlaps = overlappingTitles(block, blocks);
    return {
      state,
      time:
        state === 'pending'
          ? t('blocks.planned', { count: planned })
          : t('blocks.focused', { focused, planned }),
      notice:
        closed?.notice ??
        (overlaps.length > 0
          ? t('common:blockOverlap', { titles: titles.format(overlaps) })
          : undefined),
      chip: closed?.chip,
      action: running
        ? {
            label: t('list.openRunning'),
            icon: Timer,
            onSelect: () =>
              show({
                kind: 'session',
                habits: [{ id: running.habitId, title: running.habitTitle }],
              }),
            disabledReason: undefined,
          }
        : {
            label: t('blocks.start'),
            icon: Play,
            onSelect: () =>
              show({
                kind: 'session',
                habits: block.habits.map((id) => ({ id, title: titleOf(id) })),
              }),
            disabledReason: closed?.reason,
          },
    };
  };
}
