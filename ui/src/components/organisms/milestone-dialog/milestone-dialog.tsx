import { Archive, ArrowRight, Check, Flame, type LucideIcon, Sprout } from 'lucide-react';
import { CoinAmount } from '@/components/atoms/coin-amount/coin-amount';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { Dialog, type DialogActions } from '@/components/organisms/dialog/dialog';
import { cn } from '@/lib/cn';

/**
 * `build`: a streak of a habit to build. `quit`: a clean run of a habit to quit. `consolidated`:
 * a habit that became routine and moves to the Archive.
 */
export type MilestoneDialogVariant = 'build' | 'consolidated' | 'quit';

export type MilestoneDialogHeadingLevel = 'h1' | 'h2';

/** The coins the milestone earned, shown as a CoinAmount. */
export interface MilestoneDialogCoins {
  /** The coins earned, a whole positive number such as 20. */
  amount: number;
  /** The amount in words, in the product's language, such as "20 coins earned". */
  label: string;
}

/** Where the milestone sits in the queue of unseen ones, when more than one fired. */
export interface MilestoneDialogQueue {
  /** The line from the formatted position and total, such as `(n, total) => \`${n} of ${total}\``. */
  label: (position: string, total: string) => string;
  /** The place of this milestone, from 1. */
  position: number;
  /** How many unseen milestones there are; the line shows only above 1. */
  total: number;
}

/** A milestone of a streak: one action that closes the dialog. */
export interface MilestoneDialogStreakProps {
  archiveLabel?: never;
  /** The label of the only action, such as "Keep going". */
  continueLabel: string;
  keepLabel?: never;
  note?: never;
  noteTitle?: never;
  onArchive?: never;
  /** Runs on the only action: the product marks the milestone seen and shows the next one. */
  onContinue: () => void;
  onKeep?: never;
  /** `build` for a habit to build, `quit` for a habit to quit. */
  variant?: 'build' | 'quit';
}

/** A consolidated habit: a note on the Archive and two actions. */
export interface MilestoneDialogConsolidatedProps {
  /** The label of the main action, such as "See it in the Archive". */
  archiveLabel: string;
  continueLabel?: never;
  /** The label of the other action, such as "Keep logging it in Today". */
  keepLabel: string;
  /** The sentence of the note after its title, such as "It leaves Today to make room for new habits." */
  note: string;
  /** The first words of the note, in bold, such as "It moves to the Archive as consolidated." */
  noteTitle: string;
  /** Runs on the main action: the product opens the Archive. */
  onArchive: () => void;
  onContinue?: never;
  /** Runs on the other action: the product keeps the habit in Today. */
  onKeep: () => void;
  /** `consolidated` for a habit that became routine. */
  variant: 'consolidated';
}

export type MilestoneDialogProps = (
  MilestoneDialogConsolidatedProps | MilestoneDialogStreakProps
) & {
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /** The coins the milestone earned; left out, no coins show. */
  coins?: MilestoneDialogCoins;
  /** The level of the title: `h2` over a screen, `h1` when the dialog is all the page shows. */
  headingLevel?: MilestoneDialogHeadingLevel;
  /**
   * Renders the card in place, always open, with no scrim and without taking the focus. Only for
   * documentation previews, where several dialogs show on one page.
   */
  inline?: boolean;
  /** The kind and size of the milestone, such as "Milestone · 7 days". */
  kicker: string;
  /** The BCP 47 locale of the coins and the queue, such as `es-CO`. */
  locale: string;
  /** The milestone's `message`, served translated, such as "7 days in a row. Keep going!". */
  message: string;
  /** The line after the coins, such as "Next milestone: 14 days"; left out, it does not show. */
  next?: string;
  /** Runs when the person closes it with the X or Escape: the product marks the milestone seen. */
  onClose: () => void;
  /** Whether the dialog is shown; the product owns it and shows one milestone at a time. */
  open: boolean;
  /** Where the milestone sits among the unseen ones. */
  queue?: MilestoneDialogQueue;
  /** What was reached, with the habit's name, such as "7 days in a row of Water"; its name. */
  title: string;
};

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
  consolidated: {
    disc: 'bg-achievement text-on-achievement',
    halo: 'bg-success-subtle',
    icon: Sprout,
    kicker: 'text-success-text',
    ring: 'border-achievement',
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
 * Dialog: a disc by kind, the kind and size, what was reached, the message, the coins and the next
 * milestone. A consolidated habit adds a note on the Archive and two actions. The product queues
 * the unseen milestones and shows one at a time; closing marks it seen.
 */
export function MilestoneDialog(props: MilestoneDialogProps) {
  const {
    closeLabel,
    coins,
    headingLevel = 'h2',
    inline = false,
    kicker,
    locale,
    message,
    next,
    onClose,
    open,
    queue,
    title,
  } = props;
  const variant: MilestoneDialogVariant = props.variant ?? 'build';
  const look = looks[variant];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

  const actions: DialogActions =
    props.variant === 'consolidated'
      ? [
          {
            variant: 'primary',
            icon: Archive,
            label: props.archiveLabel,
            onSelect: props.onArchive,
          },
          { variant: 'ghost', label: props.keepLabel, onSelect: props.onKeep },
        ]
      : [
          {
            variant: 'primary',
            icon: ArrowRight,
            label: props.continueLabel,
            onSelect: props.onContinue,
          },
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
        {(coins || next) && (
          <div data-part="pills" className="flex flex-wrap justify-center gap-2">
            {coins && (
              <span data-part="coins" className={cn(pillClasses, 'bg-reward-subtle')}>
                <CoinAmount amount={coins.amount} label={coins.label} locale={locale} />
              </span>
            )}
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
          </div>
        )}
        {props.variant === 'consolidated' && (
          <div
            data-part="note"
            className="flex w-full items-start gap-3 rounded-card border border-border bg-surface p-3.5 text-start"
          >
            <span
              aria-hidden="true"
              className="grid size-(--mk-size-control-sm) shrink-0 place-items-center rounded-control bg-success-subtle text-success-text"
            >
              <Icon icon={Archive} size="sm" />
            </span>
            <Text as="p" variant="caption" tone="muted" className="m-0">
              <strong className="font-(weight:--mk-font-weight-semibold) text-fg">
                {props.noteTitle}
              </strong>{' '}
              {props.note}
            </Text>
          </div>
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
