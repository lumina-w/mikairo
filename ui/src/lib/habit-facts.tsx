import { Clock, type LucideIcon, TriangleAlert } from 'lucide-react';
import { Icon } from '@/components/atoms/icon/icon';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { TitleButton } from '@/lib/title-button';

/** What a habit feeds, such as its goal: a button that opens it in a dialog, or only words. */
export type HabitCardFeeds = {
  /** The Lucide icon of what it feeds, imported from `lucide-react` by the product; decorative. */
  icon?: LucideIcon;
  /** What it feeds in words, such as "Goal: Sleep better" or "No goal". */
  label: string;
} & (
  | {
      hint?: never;
      onOpen?: never;
    }
  | {
      /** What the button does, such as "See the goal"; it describes the button. */
      hint: string;
      /** Opens it in a dialog over the page. */
      onOpen: () => void;
    }
);

/** Something to know about a habit, in a pill with its icon. */
export interface HabitCardNotice {
  /** The notice in words, such as "Calendar unlinked". */
  label: string;
  /** `warning` when the person has to act, `info` when it only informs. */
  tone: 'info' | 'warning';
}

/** The parts of a habit outside a day, as its card and its row in a list show them. */
export interface HabitCardFacts {
  /** What the habit feeds: its goal, its objective, or that it has none. */
  feeds?: HabitCardFeeds;
  /** When its horizon ends, such as "Horizon until March 31". */
  horizon?: string;
  /** What to know about the habit, the most urgent first. */
  notices?: readonly HabitCardNotice[];
  /** The rule in pieces, such as "Minimum 1.5 L" and "Target 2 L". */
  rules?: readonly string[];
}

const noticeIcons: Record<HabitCardNotice['tone'], LucideIcon> = {
  info: Clock,
  warning: TriangleAlert,
};

/** The line with the rule of a habit. */
export function HabitRulesLine({ rules }: { rules: readonly string[] }) {
  return (
    <Text as="span" variant="caption" tone="muted" className="tabular-nums">
      {rules.join(' · ')}
    </Text>
  );
}

/** The line with what a habit feeds. */
export function HabitFeedsLine({ feeds }: { feeds: HabitCardFeeds }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {feeds.icon && <Icon icon={feeds.icon} size="sm" className="text-fg-muted" />}
      <Text
        as="span"
        variant="bodySm"
        tone={feeds.onOpen ? undefined : 'muted'}
        className="min-w-0 break-words"
      >
        {feeds.onOpen ? (
          <TitleButton title={feeds.label} hint={feeds.hint} onClick={feeds.onOpen} />
        ) : (
          feeds.label
        )}
      </Text>
    </span>
  );
}

/** The notices of a habit, each a pill. */
export function HabitNotices({
  className,
  notices,
}: {
  className?: string;
  notices: readonly HabitCardNotice[];
}) {
  return (
    <span data-part="notices" className={cn('flex min-w-0 flex-wrap gap-1', className)}>
      {notices.map(({ label, tone }) => (
        <StatusPill key={label} icon={noticeIcons[tone]} tone={tone}>
          {label}
        </StatusPill>
      ))}
    </span>
  );
}
