import { ArrowRight, Check, Flame, type LucideIcon } from 'lucide-react';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { Dialog, type DialogActions } from '@/components/organisms/dialog/dialog';
import { cn } from '@/lib/cn';

/** `build`: a streak of a habit to build. `quit`: a clean run of a habit to quit. */
export type MilestoneDialogVariant = 'build' | 'quit';

export type MilestoneDialogHeadingLevel = 'h1' | 'h2';

/** Where the milestone sits in the queue of unseen ones, when more than one fired. */
export interface MilestoneDialogQueue {
  /** The line from the formatted position and total, such as `(n, total) => \`${n} of ${total}\``. */
  label: (position: string, total: string) => string;
  /** The place of this milestone, from 1. */
  position: number;
  /** How many unseen milestones there are; the line shows only above 1. */
  total: number;
}

export interface MilestoneDialogProps {
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /** The label of the only action, such as "Keep going". */
  continueLabel: string;
  /** The level of the title: `h2` over a screen, `h1` when the dialog is all the page shows. */
  headingLevel?: MilestoneDialogHeadingLevel;
  /**
   * Renders the card in place, always open, with no scrim and without taking the focus. Only for
   * documentation previews, where several dialogs show on one page.
   */
  inline?: boolean;
  /** The kind and size of the milestone, such as "Milestone · 7 days". */
  kicker: string;
  /** The BCP 47 locale of the queue numbers, such as `es-CO`. */
  locale: string;
  /** The milestone's `message`, served translated, such as "7 days in a row. Keep going!". */
  message: string;
  /** The line under the kicker, such as "Next milestone: 14 days"; left out, it does not show. */
  next?: string;
  /** Runs when the person closes it with the X or Escape: the product marks the milestone seen. */
  onClose: () => void;
  /** Runs on the only action: the product marks the milestone seen and shows the next one. */
  onContinue: () => void;
  /** Whether the dialog is shown; the product owns it and shows one milestone at a time. */
  open: boolean;
  /** Where the milestone sits among the unseen ones. */
  queue?: MilestoneDialogQueue;
  /** What was reached, with the habit's name, such as "7 days in a row of Water"; its name. */
  title: string;
  /** `build` for a habit to build (the default), `quit` for a habit to quit. */
  variant?: MilestoneDialogVariant;
}

interface Look {
  disc: string;
  halo: string;
  icon: LucideIcon;
  kicker: string;
  ring: string;
}

const looks: Record<MilestoneDialogVariant, Look> = {
  build: {
    disc: 'bg-streak text-on-streak',
    halo: 'bg-streak-subtle',
    icon: Flame,
    kicker: 'text-streak-text',
    ring: 'border-streak',
  },
  quit: {
    disc: 'bg-success text-on-success',
    halo: 'bg-success-subtle',
    icon: Check,
    kicker: 'text-success-text',
    ring: 'border-success',
  },
};

const pillClasses =
  'inline-flex h-(--mk-size-control-sm) items-center rounded-full px-3.5 whitespace-nowrap';

/**
 * Celebrates one milestone of a habit's streak, such as 7 days in a row or 4 weeks clean, in a
 * Dialog: a disc by kind, the kind and size, what was reached, the message and the next milestone.
 * Milestones pay no coins (R18). The product queues the unseen milestones and shows one at a time;
 * closing marks it seen.
 */
export function MilestoneDialog({
  closeLabel,
  continueLabel,
  headingLevel = 'h2',
  inline = false,
  kicker,
  locale,
  message,
  next,
  onClose,
  onContinue,
  open,
  queue,
  title,
  variant = 'build',
}: MilestoneDialogProps) {
  const look = looks[variant];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

  const actions: DialogActions = [
    { variant: 'primary', icon: ArrowRight, label: continueLabel, onSelect: onContinue },
  ];

  return (
    <Dialog
      actions={actions}
      closeLabel={closeLabel}
      description={message}
      headingLevel={headingLevel}
      inline={inline}
      onClose={onClose}
      open={open}
      size="sm"
      title={title}
    >
      <div data-variant={variant} className="flex flex-col items-center gap-4 pb-1 text-center">
        <div
          aria-hidden="true"
          data-part="art"
          className="relative grid size-[calc(var(--mk-size-icon-hero)*2+var(--mk-space-12)*2)] place-items-center"
        >
          <span className={cn('absolute inset-0 rounded-full', look.halo)} />
          <span className={cn('absolute inset-5 rounded-full border-2', look.ring)} />
          <span
            data-part="disc"
            className={cn(
              'relative grid size-[calc(var(--mk-size-icon-hero)*2)] animate-milestone-disc place-items-center rounded-full',
              look.disc,
            )}
          >
            <Icon icon={look.icon} className="size-(--mk-size-icon-hero)" />
          </span>
          <span className="absolute end-5 top-6 size-3 animate-fade-in rounded-full bg-streak" />
          <span className="absolute start-6 bottom-8 size-2 animate-fade-in rounded-full bg-reward" />
          <span className="absolute start-10 top-7 size-1.5 animate-fade-in rounded-full bg-action" />
        </div>
        <Text as="p" variant="eyebrow" data-part="kicker" className={cn('m-0', look.kicker)}>
          {kicker}
        </Text>
        {next && (
          <Text
            as="span"
            variant="caption"
            tone="muted"
            data-part="next"
            className={cn(pillClasses, 'bg-surface-sunken')}
          >
            {next}
          </Text>
        )}
        {queue && queue.total > 1 && (
          <Text as="p" variant="caption" tone="subtle" data-part="queue" className="m-0">
            {queue.label(number.format(queue.position), number.format(queue.total))}
          </Text>
        )}
      </div>
    </Dialog>
  );
}
