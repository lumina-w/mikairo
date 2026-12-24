import { Coffee, type LucideIcon, Pause, Play, SkipForward, Square, Timer } from 'lucide-react';
import { type Ref, useEffect, useRef } from 'react';
import { CycleDots } from '@/components/atoms/cycle-dots/cycle-dots';
import { Icon, type IconSize } from '@/components/atoms/icon/icon';
import {
  ProgressRing,
  type ProgressRingTone,
} from '@/components/atoms/progress-ring/progress-ring';
import { TimeDisplay } from '@/components/atoms/time-display/time-display';
import { cn } from '@/lib/cn';

/** `focus` while the person works, `break` between two work cycles. */
export type FocusTimerPhase = 'focus' | 'break';

/** `md` (150 px ring) in a side panel, `lg` (280 px) on phones and `xl` (400 px) on desktops. */
export type FocusTimerSize = 'md' | 'lg' | 'xl';

export interface FocusTimerProps {
  /** The cycle in words, such as "Cycle 2 of 4"; it names the cycle dots. */
  cycleLabel: string;
  /** The work cycles of the preset, at least 1, such as the 4 of 25/5. */
  cycles: number;
  /** The work cycles already finished (`cycles_completed`), from 0 to `cycles`. */
  cyclesCompleted: number;
  /** Names the action that closes the session, such as "Finish". */
  finishLabel: string;
  /** The BCP 47 locale of the digits, such as "es-CO". */
  locale?: string;
  /** Runs on Finish; the product closes the session and opens its summary. */
  onFinish: () => void;
  /** Runs on Pause, from the main button or the Space key. */
  onPause: () => void;
  /** Runs on Resume, from the main button or the Space key. */
  onResume: () => void;
  /** Runs on Skip break; the product starts the next work cycle. */
  onSkipBreak: () => void;
  /** Whether the session is paused: the ring turns grey and the main button resumes. */
  paused?: boolean;
  /** Says the session is paused, in place of the phase, such as "Paused". */
  pausedLabel: string;
  /** Names the pause action, such as "Pause". */
  pauseLabel: string;
  /** The phase under way; it picks the colour and shows Skip break during a break. */
  phase: FocusTimerPhase;
  /** The phase in words, such as "Focus" or "Break". */
  phaseLabel: string;
  /** The length of the current phase in seconds, such as 1500 for 25 minutes; greater than 0. */
  phaseLength: number;
  /** What is left of the phase in seconds, computed by the product from timestamps. */
  remaining: number;
  /** What is left in words for assistive technology, such as "18 minutes 5 seconds left". */
  remainingLabel: string;
  /** Names the resume action, such as "Resume". */
  resumeLabel: string;
  /** The ring and its controls: `md` 150, `lg` 280 or `xl` 400 px; `lg` by default. */
  size?: FocusTimerSize;
  /** Names the action that ends the break early, such as "Skip break". */
  skipBreakLabel: string;
  /**
   * Lets the Space key pause and resume while the focus is on no control or text field; `true`
   * by default. Turn it off when another part of the page uses Space.
   */
  spaceShortcut?: boolean;
}

type Tone = FocusTimerPhase | 'paused';

const ringTones: Record<Tone, ProgressRingTone> = {
  break: 'action',
  focus: 'streak',
  paused: 'subtle',
};

const phaseTextClasses: Record<Tone, string> = {
  break: 'text-action-text',
  focus: 'text-streak-text',
  paused: 'text-fg-muted',
};

const mainClasses: Record<FocusTimerPhase, string> = {
  break: 'bg-action text-on-action group-hover:bg-action-hover',
  focus: 'bg-streak text-on-streak',
};

interface SizeStyle {
  controlGap: string;
  cycle: string;
  gap: string;
  main: string;
  mainIcon: IconSize;
  phase: string;
  secondary: string;
  secondaryIcon: IconSize;
}

// 60, 80 and 88 px controls have no size token yet; they step on the 4 px spacing scale.
const sizeStyles: Record<FocusTimerSize, SizeStyle> = {
  md: {
    controlGap: 'gap-2',
    cycle: 'text-xs',
    gap: 'gap-3',
    main: 'size-tap',
    mainIcon: 'md',
    phase: 'text-style-eyebrow',
    secondary: 'size-tap',
    secondaryIcon: 'sm',
  },
  lg: {
    controlGap: 'gap-5',
    cycle: 'text-sm',
    gap: 'gap-5',
    main: 'size-20',
    mainIcon: 'lg',
    phase: 'text-sm',
    secondary: 'size-15',
    secondaryIcon: 'md',
  },
  xl: {
    controlGap: 'gap-6',
    cycle: 'text-md',
    gap: 'gap-6',
    main: 'size-22',
    mainIcon: 'xl',
    phase: 'text-md',
    secondary: 'size-15',
    secondaryIcon: 'md',
  },
};

// Space stays with the control or field that has the focus: a button, a link or a text box.
const ownsSpace =
  'input, textarea, select, button, a[href], summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="checkbox"], [role="combobox"], [role="link"], [role="menuitem"], [role="option"], [role="radio"], [role="slider"], [role="spinbutton"], [role="switch"], [role="tab"], [role="textbox"]';

interface TimerControlProps {
  buttonRef?: Ref<HTMLButtonElement>;
  circleClassName: string;
  icon: LucideIcon;
  iconSize: IconSize;
  label: string;
  onClick: () => void;
  part: string;
}

/** A round control with its label under it; the visible label is its accessible name. */
function TimerControl({
  buttonRef,
  circleClassName,
  icon,
  iconSize,
  label,
  onClick,
  part,
}: TimerControlProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      data-part={part}
      onClick={onClick}
      className="group inline-flex min-w-tap cursor-pointer flex-col items-center gap-1.5 rounded-control bg-transparent p-0 text-fg"
    >
      <span
        className={cn(
          'grid place-items-center rounded-full transition-control group-active:scale-[0.97] forced-colors:border forced-colors:border-[CanvasText]',
          circleClassName,
        )}
      >
        <Icon icon={icon} size={iconSize} />
      </span>
      <span className="text-xs font-medium text-fg-muted">{label}</span>
    </button>
  );
}

/**
 * The timer of a running focus session: a ring that empties as the phase runs out, the phase, the
 * time left and the cycle, then Finish, Pause or Resume, and Skip break during a break. The
 * product computes `remaining` from the session's timestamps and redraws it each second; the timer
 * never counts. Pause and Resume share one button, so the focus stays on it.
 */
export function FocusTimer({
  cycleLabel,
  cycles,
  cyclesCompleted,
  finishLabel,
  locale,
  onFinish,
  onPause,
  onResume,
  onSkipBreak,
  paused = false,
  pausedLabel,
  pauseLabel,
  phase,
  phaseLabel,
  phaseLength,
  remaining,
  remainingLabel,
  resumeLabel,
  size = 'lg',
  skipBreakLabel,
  spaceShortcut = true,
}: FocusTimerProps) {
  const mainRef = useRef<HTMLButtonElement>(null);
  const tone: Tone = paused ? 'paused' : phase;
  const style = sizeStyles[size];
  const share = phaseLength > 0 ? remaining / phaseLength : 0;
  const toggle = paused ? onResume : onPause;

  useEffect(() => {
    if (!spaceShortcut) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest(ownsSpace)) return;
      event.preventDefault();
      toggle();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [spaceShortcut, toggle]);

  return (
    <div
      data-phase={phase}
      data-paused={paused || undefined}
      data-size={size}
      className={cn('flex flex-col items-center text-center', style.gap)}
    >
      <ProgressRing decorative size={size} tone={ringTones[tone]} value={share}>
        <span className="flex flex-col items-center gap-1">
          <span
            role="status"
            className={cn(
              'inline-flex items-center gap-1.5 font-semibold tracking-eyebrow whitespace-nowrap uppercase',
              style.phase,
              phaseTextClasses[tone],
            )}
          >
            <Icon icon={paused ? Pause : phase === 'focus' ? Timer : Coffee} size="sm" />
            {paused ? pausedLabel : phaseLabel}
          </span>
          <TimeDisplay
            timer
            value={remaining}
            label={remainingLabel}
            locale={locale}
            rounding="ceil"
            size={size}
          />
          {/* The cycle dots below carry the cycle for assistive technology. */}
          <span
            aria-hidden="true"
            className={cn('font-medium whitespace-nowrap text-fg-muted', style.cycle)}
          >
            {cycleLabel}
          </span>
        </span>
      </ProgressRing>
      <CycleDots completed={cyclesCompleted} total={cycles} label={cycleLabel} />
      <div className={cn('flex items-start justify-center', style.controlGap)}>
        <TimerControl
          part="finish"
          icon={Square}
          iconSize={style.secondaryIcon}
          label={finishLabel}
          onClick={onFinish}
          circleClassName={cn(
            'border border-border-control bg-surface text-fg group-hover:bg-surface-sunken',
            style.secondary,
          )}
        />
        <TimerControl
          part="main"
          buttonRef={mainRef}
          icon={paused ? Play : Pause}
          iconSize={style.mainIcon}
          label={paused ? resumeLabel : pauseLabel}
          onClick={toggle}
          circleClassName={cn(mainClasses[phase], style.main)}
        />
        {phase === 'break' && (
          <TimerControl
            part="skip"
            icon={SkipForward}
            iconSize={style.secondaryIcon}
            label={skipBreakLabel}
            onClick={() => {
              // Skip break leaves with the break, so the focus moves to the main button first.
              mainRef.current?.focus();
              onSkipBreak();
            }}
            circleClassName={cn(
              'border border-border-control bg-surface text-fg group-hover:bg-surface-sunken',
              style.secondary,
            )}
          />
        )}
      </div>
    </div>
  );
}
