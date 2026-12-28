import { CircleCheck, CornerDownRight, type LucideIcon, Repeat, Square, Timer } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { Card } from '@/components/atoms/card/card';
import { Icon } from '@/components/atoms/icon/icon';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { KpiCard } from '@/components/molecules/kpi-card/kpi-card';
import { stretchedActions } from '@/lib/actions';
import { cn } from '@/lib/cn';

/** How the session closed, as the API's `status`: its cycles or its block ended, or it was finished early. */
export type SessionSummaryCardStatus = 'completed' | 'interrupted';

export type SessionSummaryCardHeadingLevel = 2 | 3;

/** A plan item left pending, which moves to the habit's next session. */
export interface SessionSummaryCardPendingItem {
  /** A stable key, such as the plan row's id. */
  id: string;
  /** The item's title. */
  title: string;
}

/** The session's plan progress, from its caches `done_items` and `planned_items`. */
export interface SessionSummaryCardPlan {
  /** The items ticked in the session (`done_items`). */
  done: number;
  /** The items of the plan (`planned_items`); 0 reads as no plan. */
  planned: number;
}

export interface SessionSummaryCardProps {
  /** The actions under the summary, such as a primary "Back to Today" and "Add a note". */
  actions?: ReactNode;
  /** Extra content between the figures and the plan, such as the habit's progress in its period. */
  children?: ReactNode;
  /** Extra classes for layout, such as a width or a margin; never to restyle the card. */
  className?: string;
  /** A line under the figure of cycles, such as "Of 4, 50/10". */
  cyclesDetail?: string;
  /** What the second figure counts, such as "Cycles". */
  cyclesLabel: string;
  /** The work cycles finished (`cycles_completed`). */
  cyclesCompleted: number;
  /** One sentence under the title, such as the habit's name or what the session counted for. */
  description?: string;
  /** A line under the focused time, such as "Pauses left out". */
  focusedDetail?: string;
  /** What the first figure measures, such as "Focus minutes". */
  focusedLabel: string;
  /** The time focused without the pauses (`focused_seconds`); shown in whole minutes. */
  focusedSeconds: number;
  /** The level of the title, `2` on its own page or `3` inside a section; `2` by default. */
  headingLevel?: SessionSummaryCardHeadingLevel;
  /** The BCP 47 locale of the figures, such as `es-CO`. */
  locale: string;
  /** The line shown in place of the progress for a session without a plan, such as "No plan". */
  noPlanLabel: string;
  /** The note the person wrote (`note`); left out or empty, the section is not shown. */
  note?: string;
  /** The heading of the note, such as "Note". */
  noteLabel: string;
  /** The heading of the items left pending, such as "Pending". */
  pendingLabel: string;
  /** A line under that heading, such as "They move to your next session". */
  pendingDescription?: string;
  /** The plan items not done, in the plan's order; none hides the section. */
  pendingItems?: SessionSummaryCardPendingItem[];
  /** The plan progress, or `null` for a session without a plan. */
  plan: SessionSummaryCardPlan | null;
  /** The heading of the plan progress, such as "Plan"; it also names the bar. */
  planLabel: string;
  /** The progress in words from the formatted counts, such as `(done, planned) => \`${done} of ${planned} done\``. */
  planValueText: (done: string, planned: string) => string;
  /** How the session closed. */
  status: SessionSummaryCardStatus;
  /** The status in words, such as "Completed" or "Finished early". */
  statusLabel: string;
  /** What happened, such as "Session completed"; it names the card. */
  title: string;
}

const statusStyles: Record<SessionSummaryCardStatus, { icon: LucideIcon; tone: StatusPillTone }> = {
  completed: { icon: CircleCheck, tone: 'success' },
  interrupted: { icon: Square, tone: 'neutral' },
};

const minuteFormat: Intl.NumberFormatOptions = {
  style: 'unit',
  unit: 'minute',
  unitDisplay: 'short',
};

const sectionClasses = 'flex flex-col gap-2 border-t border-border pt-4';

/**
 * What a focus session left once it closed: its status, the minutes focused and the cycles
 * finished as two figures, the plan's progress (done over planned, or no plan), the items left
 * pending, which move to the habit's next session, and the person's note. The product passes the
 * actions, such as going back to Today, and may put the habit's progress between the figures and
 * the plan.
 */
export function SessionSummaryCard({
  actions,
  children,
  className,
  cyclesCompleted,
  cyclesDetail,
  cyclesLabel,
  description,
  focusedDetail,
  focusedLabel,
  focusedSeconds,
  headingLevel = 2,
  locale,
  noPlanLabel,
  note,
  noteLabel,
  pendingDescription,
  pendingItems = [],
  pendingLabel,
  plan,
  planLabel,
  planValueText,
  status,
  statusLabel,
  title,
}: SessionSummaryCardProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const pendingId = `${baseId}-pending`;
  const heading = headingLevel === 2 ? 'h2' : 'h3';
  const subheading = headingLevel === 2 ? 'h3' : 'p';
  const minutes = Number.isFinite(focusedSeconds)
    ? Math.max(0, Math.floor(focusedSeconds / 60))
    : 0;
  const number = new Intl.NumberFormat(locale);
  const hasPlan = plan !== null && plan.planned > 0;
  const done = hasPlan ? Math.min(Math.max(plan.done, 0), plan.planned) : 0;
  const progressText = hasPlan
    ? planValueText(number.format(done), number.format(plan.planned))
    : noPlanLabel;
  const { icon, tone } = statusStyles[status];
  const trimmedNote = note?.trim();

  return (
    <Card as="section" aria-labelledby={titleId} padding="lg" className={className}>
      <div data-status={status} className="flex flex-col gap-5">
        <header className="flex flex-col items-start gap-2">
          <StatusPill icon={icon} tone={tone}>
            {statusLabel}
          </StatusPill>
          <Text as={heading} id={titleId} variant="heading3">
            {title}
          </Text>
          {description && (
            <Text variant="bodySm" tone="muted">
              {description}
            </Text>
          )}
        </header>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard
            icon={Timer}
            iconTone="action"
            label={focusedLabel}
            locale={locale}
            numberFormat={minuteFormat}
            value={minutes}
            delta={focusedDetail}
          />
          <KpiCard
            icon={Repeat}
            iconTone="action"
            label={cyclesLabel}
            locale={locale}
            value={Math.max(0, cyclesCompleted)}
            delta={cyclesDetail}
          />
        </div>
        {children}
        <div data-part="plan" className={sectionClasses}>
          <div className="flex items-baseline justify-between gap-3">
            <Text as={subheading} variant="label">
              {planLabel}
            </Text>
            <Text as="span" variant="bodySm" tone="muted" className="tabular-nums">
              {progressText}
            </Text>
          </div>
          {hasPlan && (
            <ProgressBar
              label={planLabel}
              max={plan.planned}
              value={done}
              valueText={progressText}
              tone={done === plan.planned ? 'success' : 'action'}
            />
          )}
        </div>
        {pendingItems.length > 0 && (
          <div data-part="pending" className={sectionClasses}>
            <div className="flex flex-col gap-0.5">
              <Text as={subheading} id={pendingId} variant="label">
                {pendingLabel}
              </Text>
              {pendingDescription && (
                <Text variant="caption" tone="muted">
                  {pendingDescription}
                </Text>
              )}
            </div>
            <ul aria-labelledby={pendingId} className="m-0 flex list-none flex-col gap-1 p-0">
              {pendingItems.map((item) => (
                <li key={item.id} className="flex items-start gap-2">
                  <Icon icon={CornerDownRight} size="sm" tone="muted" className="mt-0.5" />
                  <Text as="span" variant="bodySm" className="min-w-0 break-words">
                    {item.title}
                  </Text>
                </li>
              ))}
            </ul>
          </div>
        )}
        {trimmedNote && (
          <div data-part="note" className={sectionClasses}>
            <Text as={subheading} variant="label">
              {noteLabel}
            </Text>
            <Text variant="bodySm" className="break-words whitespace-pre-line">
              {trimmedNote}
            </Text>
          </div>
        )}
        {actions && <div className={cn('flex flex-col gap-2', stretchedActions)}>{actions}</div>}
      </div>
    </Card>
  );
}
