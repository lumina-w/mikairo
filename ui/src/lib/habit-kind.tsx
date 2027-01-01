import { Info, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Chip } from '@/components/atoms/chip/chip';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Icon } from '@/components/atoms/icon/icon';
import { Popover } from '@/components/atoms/popover/popover';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** How a habit is measured and how often it is due, as its card and its row in a list show it. */
export interface HabitCardKind {
  /**
   * How close its next date is, in a StatusPill after the frequency, such as "3 days left". The
   * words always say it; the tone and the icon only repeat it.
   */
  due?: {
    /** The Lucide icon of the date, imported from `lucide-react` by the product; decorative. */
    icon: LucideIcon;
    /** The date in words, such as "Starts in 5 days" or "Ends today". */
    label: string;
    /** The colour role, such as `danger` when it is close. */
    tone: StatusPillTone;
  };
  /** How often the habit is due, such as "Daily" or "3 times a week". */
  frequency?: string;
  /** The Lucide icon of the kind, imported from `lucide-react` by the product; decorative. */
  icon?: LucideIcon;
  /**
   * Explains when the day is met: an info button right after the last word of the title opens it in
   * a Popover (owner, 31-12-2026).
   */
  info?: {
    /** The explanation, such as a ListSection with what each amount means. */
    content: ReactNode;
    /** Names the button and its panel, such as "How Drink water is measured". */
    label: string;
  };
  /** How the habit is measured, such as "Yes or no", "Amount" or "Time". */
  label: string;
}

/**
 * Room for the info button inside the inline title. The padding goes with the last word when the
 * title wraps, and the button takes no width of its own, so it never falls to a line alone.
 */
export const titleInfoRoom = 'inline pr-7';

/**
 * The button that explains how a habit is measured, right after the last word of its title, which
 * carries `titleInfoRoom`.
 */
export function HabitKindInfo({ content, label }: NonNullable<HabitCardKind['info']>) {
  return (
    <Popover
      label={label}
      className="w-80"
      trigger={
        <IconButton
          type="button"
          icon={Info}
          aria-label={label}
          // The target keeps its size without making the line wider or taller.
          className="relative -my-3 -mr-2 -ml-9 align-middle"
        />
      }
    >
      {content}
    </Popover>
  );
}

/** What a goal is for, on a line of its own. */
export interface HabitCardObjective {
  /** The Lucide icon before the words, imported from `lucide-react` by the product; decorative. */
  icon?: LucideIcon;
  /** The objective in words, such as "For: Run a marathon", or that there is none. */
  label: string;
  /** Draws it muted, without emphasis: there is no objective. */
  muted?: boolean;
}

/** The line with what a goal is for: text, never a link. */
export function HabitObjectiveLine({
  objective: { icon, label, muted = false },
}: {
  objective: HabitCardObjective;
}) {
  return (
    <Text
      as="span"
      variant="caption"
      tone={muted ? 'muted' : 'default'}
      data-part="objective"
      className={cn(
        'flex min-w-0 items-center gap-1',
        !muted && 'font-(weight:--mk-font-weight-semibold) text-action-text',
      )}
    >
      {icon && <Icon icon={icon} size="xs" className="flex-none" />}
      <span className="min-w-0 break-words">{label}</span>
    </Text>
  );
}

/** The line with the kind of a habit: its chip, its frequency and how close its next date is. */
export function HabitKindLine({
  as: Element = 'div',
  className,
  kind: { due, frequency, icon, label },
}: {
  as?: 'div' | 'span';
  className?: string;
  kind: HabitCardKind;
}) {
  return (
    <Element
      data-part="kind"
      className={cn('flex flex-wrap items-center gap-x-2', due && 'gap-y-1', className)}
    >
      <Chip kind="static" icon={icon}>
        {label}
      </Chip>
      {frequency && (
        <Text as="span" variant="caption" tone="muted">
          {frequency}
        </Text>
      )}
      {due && (
        <StatusPill icon={due.icon} tone={due.tone}>
          {due.label}
        </StatusPill>
      )}
    </Element>
  );
}
