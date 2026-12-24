import { Slot } from '@radix-ui/react-slot';
import { Pause, Play } from 'lucide-react';
import { Children, cloneElement, isValidElement, type ReactElement } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { TimeDisplay } from '@/components/atoms/time-display/time-display';
import { cn } from '@/lib/cn';

/** `floating` over the bottom navigation on phones, `header` as a pill in the desktop header. */
export type MiniTimerLayout = 'floating' | 'header';

/** The phase that colours the dot and the phase line: a focus phase or a stopwatch, or a break. */
export type MiniTimerPhase = 'focus' | 'break';

/** The way to the running session: a plain `href`, or a router link with `asChild`. */
export type MiniTimerLinkProps =
  | {
      asChild?: false;
      children?: never;
      /** Where a press on the timer goes, such as `/sessions/active`. */
      href: string;
    }
  | {
      /** Renders the child, such as a router Link, as the link and fills it with the timer. */
      asChild: true;
      /** One element with the destination, such as `<Link to="/sessions/active" />`. */
      children: ReactElement;
      href?: never;
    };

export type MiniTimerProps = MiniTimerLinkProps & {
  /** The habit of the session, such as "Read". */
  habit: string;
  /** `floating` (the default) on phones, `header` in the desktop header. */
  layout?: MiniTimerLayout;
  /** The BCP 47 locale of the digits. */
  locale?: string;
  /** Runs on Pause. */
  onPause: () => void;
  /** Runs on Resume. */
  onResume: () => void;
  /** Whether the session is paused: the dot turns grey and the button resumes. */
  paused?: boolean;
  /** Names the pause action, such as "Pause". */
  pauseLabel: string;
  /** The phase that colours the dot and the phase line; a stopwatch is `focus`. */
  phase: MiniTimerPhase;
  /** The phase line, such as "Focus · cycle 2 of 4", "Break" or "Paused". */
  phaseLabel: string;
  /** Names the resume action, such as "Resume". */
  resumeLabel: string;
  /** The time in words for assistive technology, such as "12 minutes 5 seconds left". */
  timeLabel: string;
  /** The time to show, in seconds: what is left of a phase, or what a stopwatch measured. */
  time: number;
  /** `ceil` for a countdown, `floor` (the default) for a stopwatch. */
  rounding?: 'ceil' | 'floor';
};

const dotClasses: Record<MiniTimerPhase | 'paused', string> = {
  focus: 'bg-streak ring-4 ring-streak-subtle',
  break: 'bg-action ring-4 ring-action-subtle',
  paused: 'bg-fg-subtle',
};

const phaseClasses: Record<MiniTimerPhase | 'paused', string> = {
  focus: 'text-streak-text',
  break: 'text-action-text',
  paused: 'text-fg-muted',
};

/**
 * The running session on every screen: the habit, the phase and the time, a link to the session,
 * and a button that pauses or resumes it. It floats over the bottom navigation on phones and sits
 * in the header on desktops. The product passes the time each second; the timer never counts.
 */
export function MiniTimer({
  habit,
  layout = 'floating',
  locale,
  onPause,
  onResume,
  paused = false,
  pauseLabel,
  phase,
  phaseLabel,
  resumeLabel,
  rounding = 'floor',
  time,
  timeLabel,
  ...link
}: MiniTimerProps) {
  const header = layout === 'header';
  const tone = paused ? 'paused' : phase;
  const digits = (
    <TimeDisplay value={time} label={timeLabel} locale={locale} rounding={rounding} size="sm" />
  );
  const content = header ? (
    <>
      <span className="max-w-40 truncate text-sm font-semibold">
        {habit} · {phaseLabel}
      </span>{' '}
      {digits}
    </>
  ) : (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-fg">{habit}</span>{' '}
        <span className={cn('truncate text-xs font-medium', phaseClasses[tone])}>{phaseLabel}</span>
      </span>{' '}
      {digits}
    </>
  );
  // The spaces keep the parts apart in the link's accessible name.
  // The link stretches over the whole card, so a press anywhere but the button opens the session.
  const linkClasses = cn(
    'flex min-w-0 items-center no-underline after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-offset-[calc(var(--mk-border-width-focus)*-1)]',
    header ? 'gap-2 text-streak-text' : 'flex-1 gap-3 py-2',
  );

  let anchor: ReactElement;
  if (link.asChild) {
    const child = Children.only(link.children);
    anchor = (
      <Slot className={linkClasses}>
        {isValidElement(child) ? cloneElement(child, undefined, content) : child}
      </Slot>
    );
  } else {
    anchor = (
      <a href={link.href} className={linkClasses}>
        {content}
      </a>
    );
  }

  return (
    <div
      data-layout={layout}
      className={cn(
        'relative flex items-center',
        header
          ? 'h-10 gap-2 rounded-full bg-streak-subtle ps-3 pe-1'
          : 'min-h-(--mk-size-mini-timer) gap-3 rounded-card border border-border bg-surface-elevated px-3 shadow-float forced-colors:border-[CanvasText]',
      )}
    >
      <span aria-hidden="true" className={cn('size-2.5 shrink-0 rounded-full', dotClasses[tone])} />
      {anchor}
      <IconButton
        aria-label={paused ? resumeLabel : pauseLabel}
        icon={paused ? Play : Pause}
        shape="circle"
        onClick={paused ? onResume : onPause}
        className={cn('relative text-fg', header ? 'size-8 bg-surface' : 'bg-surface-sunken')}
      />
    </div>
  );
}
