import { AnchorMdx, Story, useOf } from '@storybook/addon-docs/blocks';
import {
  type ComponentProps,
  createContext,
  type CSSProperties,
  Fragment,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  AlarmClock,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Asterisk,
  Ban,
  BarChart3,
  Bell,
  BookOpen,
  ChartColumn,
  Briefcase,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Camera,
  CalendarSync,
  CalendarX,
  CalendarX2,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleSlash,
  CircleDot,
  CircleX,
  Clock,
  CloudCheck,
  CloudOff,
  Compass,
  CloudUpload,
  Coffee,
  Coins,
  CornerDownRight,
  Download,
  Dumbbell,
  ExternalLink,
  Eye,
  EyeOff,
  Ellipsis,
  FileClock,
  FileText,
  FileUp,
  Flame,
  Flag,
  FolderInput,
  Gauge,
  Globe,
  GripVertical,
  HeartCrack,
  HeartPulse,
  History,
  Home,
  Hourglass,
  ImagePlus,
  ImageUp,
  Info,
  KeyRound,
  Languages,
  LayoutGrid,
  LineChart,
  ListChecks,
  LoaderCircle,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Medal,
  Minus,
  MonitorSmartphone,
  Moon,
  Move,
  NotebookPen,
  Percent,
  Repeat,
  Unlink,
  Watch,
  Wallet,
  WifiOff,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  ShoppingBag,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  Share,
  Share2,
  Shield,
  ShieldCheck,
  SkipForward,
  Smartphone,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Square,
  SquarePlus,
  Sun,
  TableOfContents,
  Tag,
  Target,
  Telescope,
  Timer,
  Trash2,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Trophy,
  Upload,
  User,
  UserPlus,
  UserRound,
  UserRoundCheck,
  X,
} from 'lucide-react';
import * as assets from '@/assets';
import { Link } from '@/components/atoms/link';
import {
  SegmentedControl,
  type SegmentedControlOptions,
} from '@/components/molecules/segmented-control';
import { contrastRatio } from '@/foundations/contrast';
import {
  type ColorRole,
  type ContrastKind,
  contrastPairs,
  minimumContrast,
} from '@/foundations/contrast-pairs';
import themeCss from '@/styles/theme.css?raw';
import tokenCss from '@/styles/tokens.css?raw';
import tokens from '@/tokens/tokens.json';
import { cn } from '@/lib/cn';

export { tokens };

type Value = string | number;

/**
 * The table cell of a preview column: it wraps its example and centers it both ways. Every
 * preview column of the docs uses it, except Typography, whose samples read from the start.
 * `inline` (the Light and Dark columns of Foundations) keeps the example and its value side by
 * side on one row, never wrapped.
 */
export function PreviewCell({
  children,
  label,
  inline = false,
}: {
  children: ReactNode;
  label?: string;
  inline?: boolean;
}) {
  return (
    <td data-preview-cell="" data-label={label} data-inline-cell={inline ? '' : undefined}>
      <div
        className={
          inline
            ? 'flex flex-row flex-nowrap items-center justify-center gap-2 whitespace-nowrap text-center'
            : 'flex flex-col items-center justify-center gap-2 text-center'
        }
      >
        {children}
      </div>
    </td>
  );
}

/**
 * A mode value of a Foundations Light or Dark cell, under its sample. It reads on one line when
 * the column has room; otherwise it wraps only between its parts (the layers of a shadow, the
 * color of a layer, a `var(…)` reference), and a `var(…)` reference, the longest part, also at
 * its separators, like every code of a docs table.
 */
function InlineValue({ text }: { text: string }) {
  const parts = text.split(/(?<=,)\s+(?![^(]*\))|\s+(?=#|var\()/);
  return (
    <code data-inline-value="" style={{ whiteSpace: 'normal' }}>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && ' '}
          {part.startsWith('var(') ? (
            <span style={{ font: 'inherit' }}>
              {separatorBreaks(part).map((piece, pieceIndex) => (
                <Fragment key={pieceIndex}>
                  {pieceIndex > 0 && <wbr />}
                  {piece}
                </Fragment>
              ))}
            </span>
          ) : (
            <span style={{ whiteSpace: 'nowrap', font: 'inherit' }}>{part}</span>
          )}
        </Fragment>
      ))}
    </code>
  );
}

export function PracticeExample({
  children,
  mode,
}: {
  children: ReactNode;
  mode?: 'light' | 'dark';
}) {
  return (
    // Inert: a sample is shown, not used, so its controls are neither focusable nor announced.
    <div
      inert
      data-practice-example=""
      data-theme={mode}
      // Owner rule: everything in a Do and don't example is centered both ways.
      className="sb-unstyled mt-2 flex flex-wrap items-center justify-center rounded-sm border border-border bg-surface p-3 text-center text-fg"
    >
      {children}
    </div>
  );
}

const publishedVariables = new Set(
  Array.from(tokenCss.matchAll(/(--mk-[a-z0-9-]+):/g), ([, name]) => name),
);
const themeAliases = Array.from(
  themeCss.matchAll(/--([a-z0-9-]+):\s*var\((--mk-[a-z0-9-]+)\)/g),
  ([, alias = '', variable = '']) => ({ alias, variable }),
);
const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replaceAll('_', '-');

function tokenVariable(group: string, name: string): string {
  const suffix = kebab(name);
  const variable =
    group === 'layout' && name.startsWith('container')
      ? `--mk-container-${kebab(name.slice('container'.length)).replace(/^-/, '')}`
      : `--mk-${group}-${suffix}`;
  if (!publishedVariables.has(variable)) throw new Error(`Undocumented token mapping: ${variable}`);
  return variable;
}

function tailwindUtilities(variable: string, group: string, name: string): string[] {
  if (group === 'space') {
    const step = name.replace('2-5', '2.5');
    return [`gap-${step}`, `p-${step}`];
  }
  if (group === 'breakpoint') return [`${name}:`];
  if (group === 'gap' || group === 'inset')
    return themeAliases
      .filter((entry) => entry.variable === variable)
      .map(({ alias }) => `${group === 'gap' ? 'gap' : 'p'}-${alias.slice('spacing-'.length)}`);
  if (group === 'motion-duration' && ['base', 'micro', 'sheet'].includes(name))
    return [`duration-${name}`];

  return themeAliases
    .filter((entry) => entry.variable === variable)
    .flatMap(({ alias }) => {
      if (alias.startsWith('color-')) {
        const color = alias.slice('color-'.length);
        if (color.startsWith('border') || color.endsWith('-border')) return [`border-${color}`];
        if (color.endsWith('-bg')) return [`bg-${color}`];
        if (color === 'focus-ring') return [`ring-${color}`];
        if (
          color.startsWith('fg') ||
          color.startsWith('on-') ||
          color.endsWith('-text') ||
          /-fg(-|$)/.test(color)
        )
          return [`text-${color}`];
        return [`bg-${color}`, `text-${color}`];
      }
      if (alias.startsWith('radius-')) return [`rounded-${alias.slice('radius-'.length)}`];
      if (alias.startsWith('spacing-control-')) return [`h-${alias.slice('spacing-'.length)}`];
      if (alias.startsWith('spacing-')) return [`size-${alias.slice('spacing-'.length)}`];
      return [alias];
    });
}

/**
 * The pieces of a code token split after each separator (`-`, `_`, `.`, `/`, `:`, and the `<` that opens
 * a type argument) that follows a word, and before each capital that follows a lower-case letter,
 * so `--mk-color-action-hover` breaks only at its dashes, `approved_target` after its underscore, `ReactElement<{ … }>` after its `<`, an
 * arbitrary value such as `w-[calc(100%-2*var(--mk-space-4))]` before its `[` and after each `(`, and a
 * long type name such as `BacklogItemRowRenameField` between its words, never inside one.
 */
export function separatorBreaks(text: string): string[] {
  return text.split(
    /(?<=[A-Za-z0-9*][-_./:<]+)(?=[A-Za-z0-9*{'"])|(?<=[a-z])(?=[A-Z])|(?<=[A-Za-z0-9*][-_]+)(?=\[)|(?<=[A-Za-z0-9]\()(?=[A-Za-z0-9-])/,
  );
}

/** Code in a docs table: it wraps only at its separators, through a `<wbr>` after each one. */
export function BreakableCode({ text, className }: { text: string; className?: string }) {
  return (
    <code className={className} data-breakable-code="">
      {separatorBreaks(text).map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </code>
  );
}

function Utilities({ variable, group, name }: { variable: string; group: string; name: string }) {
  const utilities = tailwindUtilities(variable, group, name);
  return utilities.length ? (
    <div className="grid gap-1">
      {utilities.map((utility) => (
        <BreakableCode key={utility} text={utility} />
      ))}
    </div>
  ) : (
    <span>CSS variable</span>
  );
}

type PreviewKind =
  | 'radius'
  | 'shadow'
  | 'space'
  | 'font'
  | 'icon'
  | 'size'
  | 'layout'
  | 'breakpoint'
  | 'border'
  | 'weight'
  | 'tracking'
  | 'opacity'
  | 'layer'
  | 'duration'
  | 'easing';

function MotionGraph({ name, kind }: { name: string; kind: 'duration' | 'easing' }) {
  if (kind === 'duration') {
    // A timing, such as toastDwell, is drawn on its own timeline, not on the motion durations'.
    const group: Record<string, string> =
      name in tokens.motion.duration ? tokens.motion.duration : tokens.timing;
    const duration = group[name] ?? '0ms';
    const longest = Math.max(...Object.values(group).map(parseFloat));
    const percentage = (parseFloat(duration) / longest) * 100;
    return (
      <div
        role="img"
        aria-label={`${duration} on a ${longest} ms timeline`}
        style={{ display: 'grid', gap: 'var(--mk-space-2)' }}
      >
        <div className="rounded-full bg-track" style={{ height: 'var(--mk-space-2)' }}>
          <span
            className="block h-full rounded-full bg-action"
            style={{ width: `${percentage}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-fg-muted">
          <span>0 ms</span>
          <span>{longest} ms</span>
        </div>
      </div>
    );
  }

  const easing = tokens.motion.easing[name as keyof typeof tokens.motion.easing];
  const points = easing.match(/-?\d*\.?\d+/g)?.map(Number);
  const path =
    points && points.length === 4
      ? `M 0 100 C ${points[0]! * 100} ${100 - points[1]! * 100}, ${points[2]! * 100} ${100 - points[3]! * 100}, 100 0`
      : 'M 0 100 L 100 0';

  return (
    <div
      role="img"
      aria-label={`${name} easing: ${easing}. Horizontal axis is elapsed time and vertical axis is completion.`}
    >
      <div className="text-xs text-fg-muted">Progress</div>
      <svg
        aria-hidden="true"
        viewBox="-4 -4 108 108"
        className="block w-full"
        style={{ maxHeight: 'calc(var(--mk-space-12) * 3)' }}
      >
        <path
          d="M 0 0 V 100 H 100"
          fill="none"
          stroke="var(--mk-color-border-control)"
          strokeWidth={1}
        />
        <path
          d="M 0 50 H 100 M 50 0 V 100"
          fill="none"
          stroke="var(--mk-color-border)"
          strokeWidth={0.75}
          strokeDasharray="3 3"
        />
        <path
          d={path}
          fill="none"
          stroke="var(--mk-color-action)"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <circle cx={0} cy={100} r={2} fill="var(--mk-color-action)" />
        <circle cx={100} cy={0} r={2} fill="var(--mk-color-action)" />
      </svg>
      <div className="flex justify-between text-xs text-fg-muted">
        <span>0%</span>
        <span>Time</span>
        <span>100%</span>
      </div>
    </div>
  );
}

const animationVariables = Array.from(
  themeCss.matchAll(/--(animate-[a-z0-9-]+):\s*([^;]+);/g),
  ([, utility = '', value = '']) => ({ utility, value: value.replace(/\s+/g, ' ').trim() }),
);
const reducedMotionCss = themeCss.split('@media (prefers-reduced-motion: reduce)')[1] ?? '';

function reducedMotionFallback(utility: string): string {
  const rule = reducedMotionCss.split('}').find((block) => block.includes(`.${utility}`));
  if (rule?.includes('animation: none')) return 'Stopped';
  if (rule?.includes('fade-in')) return 'Opacity fade';
  return 'Duration 0 ms';
}

export function AnimationTable({ uses }: { uses: Record<string, string> }) {
  const rows = [...animationVariables].sort((a, b) => a.utility.localeCompare(b.utility, 'en'));
  return (
    <div className="max-w-full overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th data-property-column="">CSS custom property</th>
            <th>Tailwind</th>
            <th>Value</th>
            <th>Reduced motion</th>
            <th>Use</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ utility, value }) => (
            <tr key={utility}>
              <td>
                <BreakableCode text={`--${utility}`} />
              </td>
              <td>
                <BreakableCode text={utility} />
              </td>
              <td>
                <BreakableCode text={String(value)} />
              </td>
              <td>{reducedMotionFallback(utility)}</td>
              <td>{uses[utility.slice('animate-'.length)]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const MOTION_PREVIEW_HOLD_MS = 700;
const MotionPaused = createContext(false);

// One control per table pauses every looping preview in it (WCAG 2.2.2). It reads as a link, not
// a button, so it stays quieter than the table; it is still a button, because it acts in place.
function MotionPauseButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <Link asChild variant="standalone">
      <button type="button" onClick={onToggle} data-motion-pause="" className="cursor-pointer">
        {paused ? 'Play animations' : 'Pause animations'}
      </button>
    </Link>
  );
}

function MotionPreview({
  name,
  variable,
  kind,
}: {
  name: string;
  variable: string;
  kind: 'duration' | 'easing';
}) {
  const durationName = kind === 'duration' ? name : 'sheet';
  // A timing (toastDwell) plays for its own value, read from the timing tokens.
  const durations: Record<string, string> =
    durationName in tokens.motion.duration ? tokens.motion.duration : tokens.timing;
  const durationMs = parseFloat(durations[durationName] ?? '0');
  const [phase, setPhase] = useState<'start' | 'moving'>('start');
  const paused = useContext(MotionPaused);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Each cycle plays start to end with the token, holds, then snaps back without a transition.
    const delay = phase === 'start' ? MOTION_PREVIEW_HOLD_MS : durationMs + MOTION_PREVIEW_HOLD_MS;
    const timer = window.setTimeout(() => setPhase(phase === 'start' ? 'moving' : 'start'), delay);
    return () => window.clearTimeout(timer);
  }, [phase, durationMs, paused]);

  const shown = paused ? 'start' : phase;
  const moving = shown === 'moving';
  return (
    <div
      style={{
        display: 'grid',
        gap: 'var(--mk-gap-stack)',
        minWidth: 'calc(var(--mk-space-12) * 4)',
      }}
    >
      <MotionGraph name={name} kind={kind} />
      <div aria-hidden="true" className="relative h-6 rounded-full bg-track">
        <span
          data-motion-preview={shown}
          className="absolute top-0 size-6 rounded-full bg-action"
          style={{
            left: moving ? 'calc(100% - var(--mk-space-6))' : 0,
            transitionProperty: moving ? 'left' : 'none',
            transitionDuration: `var(${kind === 'duration' ? variable : '--mk-motion-duration-sheet'})`,
            transitionTimingFunction: `var(${kind === 'easing' ? variable : '--mk-motion-easing-standard'})`,
          }}
        />
      </div>
    </div>
  );
}

/**
 * The factor every horizontal ruler of a table is drawn at: 1 (actual size) while the longest one
 * fits the column, less in a narrower column, the same for every row so the rulers still compare.
 */
const RulerScale = createContext(1);

/** The longest plain pixel value of a token group (`1440px`), or 0 when it has none. */
export function longestPixels(values: Record<string, unknown>): number {
  return Math.max(
    0,
    ...Object.values(values)
      .map(String)
      .filter((value) => /^\d+(\.\d+)?px$/.test(value))
      .map(parseFloat),
  );
}

/** The ruler factor for a row `available` px wide whose longest ruler is `longest` px. */
export function rulerScale(available: number, longest: number): number {
  return longest > 0 && available > 0 ? Math.min(1, available / longest) : 1;
}

function SpacingRuler({
  length,
  vertical = false,
}: {
  length: string | number;
  vertical?: boolean;
}) {
  const scale = useContext(RulerScale);
  const drawn =
    vertical || scale === 1
      ? length
      : typeof length === 'number'
        ? length * scale
        : `calc(${length} * ${scale})`;
  const tick = 'var(--mk-space-3)';
  const line = 'var(--mk-border-width-default) solid var(--mk-color-action)';
  return (
    <div
      aria-hidden="true"
      data-spacing-ruler=""
      style={{
        width: vertical ? tick : drawn,
        height: vertical ? length : tick,
        position: 'relative',
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: 'absolute',
          ...(vertical
            ? { top: 0, bottom: 0, left: '50%', borderLeft: line }
            : { left: 0, right: 0, top: '50%', borderTop: line }),
        }}
      />
      {(['start', 'end'] as const).map((end) => (
        <span
          key={end}
          style={{
            position: 'absolute',
            ...(vertical
              ? {
                  left: 0,
                  right: 0,
                  [end === 'start' ? 'top' : 'bottom']: 0,
                  borderTop: line,
                  transform: end === 'start' ? 'translateY(-50%)' : 'translateY(50%)',
                }
              : {
                  top: 0,
                  bottom: 0,
                  [end === 'start' ? 'left' : 'right']: 0,
                  borderLeft: line,
                  transform: end === 'start' ? 'translateX(-50%)' : 'translateX(50%)',
                }),
          }}
        />
      ))}
    </div>
  );
}

function SpacingMeasure({
  length,
  vertical = false,
}: {
  length: string | number;
  vertical?: boolean;
}) {
  return (
    <div
      style={{
        width: 'max-content',
        padding: 'var(--mk-space-1)',
      }}
    >
      <SpacingRuler length={length} vertical={vertical} />
    </div>
  );
}

function TokenPreview({
  kind,
  group,
  name,
  variable,
  mode,
}: {
  kind: PreviewKind;
  group: string;
  name: string;
  variable: string;
  mode: 'light' | 'dark';
}) {
  const value = `var(${variable})`;
  const block: CSSProperties = {
    display: 'block',
    backgroundColor: 'var(--mk-color-action)',
    width: 'var(--mk-space-12)',
    height: 'var(--mk-space-6)',
    maxWidth: '100%',
  };
  if (kind === 'icon') {
    return (
      <Search
        aria-hidden="true"
        strokeWidth={1.75}
        style={{ width: value, height: value, color: 'var(--mk-color-fg)' }}
      />
    );
  }
  if (kind === 'font' || kind === 'weight' || kind === 'tracking') {
    const family = kind === 'weight' && name === 'bold' ? 'display' : 'sans';
    return (
      <span
        style={{
          fontFamily: kind === 'font' ? value : `var(--mk-font-family-${family})`,
          fontWeight: kind === 'weight' ? value : undefined,
          letterSpacing: kind === 'tracking' ? value : undefined,
          fontSize: 'var(--mk-font-size-xl)',
        }}
      >
        Aa 123
      </span>
    );
  }
  if (kind === 'duration' || kind === 'easing')
    return <MotionPreview name={name} variable={variable} kind={kind} />;
  if (kind === 'layer') {
    const layers = Object.keys(tokens.zIndex) as (keyof typeof tokens.zIndex)[];
    return (
      <div
        aria-hidden="true"
        className="relative isolate"
        style={{ width: 'var(--mk-space-12)', height: 'var(--mk-space-12)' }}
      >
        {layers.map((layer, index) => (
          <span
            key={layer}
            className="absolute rounded-sm border border-border-control"
            style={{
              width: 'var(--mk-space-6)',
              height: 'var(--mk-space-6)',
              left: `calc(var(--mk-space-1) * ${index})`,
              top: `calc(var(--mk-space-1) * ${index})`,
              zIndex: `var(${tokenVariable('z-index', layer)})`,
              backgroundColor:
                layer === name ? 'var(--mk-color-action)' : 'var(--mk-color-surface)',
            }}
          />
        ))}
      </div>
    );
  }
  if (kind === 'breakpoint' || (kind === 'layout' && name.startsWith('container'))) {
    return <SpacingMeasure length={value} />;
  }
  if (kind === 'layout') {
    if (name === 'pageGutter' || name === 'pageGutterEnd' || name === 'sectionSpacing') {
      return <ResponsiveLayoutValue name={name} width={tokens.breakpoint.sm} preview />;
    }
    return <SpacingMeasure length={value} vertical={name.startsWith('sectionSpacing')} />;
  }
  if (kind === 'size') {
    const horizontal = name === 'sidebar' || name === 'rail';
    return <SpacingMeasure length={value} vertical={!horizontal} />;
  }
  if (kind === 'space')
    return <SpacingMeasure length={value} vertical={group === 'gap' && name !== 'inline'} />;
  return (
    <div
      data-theme={mode}
      style={{
        background: kind === 'shadow' ? 'var(--mk-color-surface-sunken)' : undefined,
        padding: kind === 'shadow' ? 'var(--mk-space-3)' : undefined,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          ...block,
          backgroundColor:
            kind === 'shadow'
              ? 'var(--mk-color-surface-elevated)'
              : kind === 'border'
                ? 'var(--mk-color-surface)'
                : block.backgroundColor,
          border: kind === 'border' ? `${value} solid var(--mk-color-border-control)` : undefined,
          borderRadius: kind === 'radius' ? value : undefined,
          boxShadow: kind === 'shadow' ? value : undefined,
          opacity: kind === 'opacity' ? value : undefined,
        }}
      />
    </div>
  );
}

export function TokenTable({
  group,
  values,
  darkValues,
  preview,
  scale = false,
  uses,
}: {
  group: string;
  values: Record<string, Value>;
  darkValues?: Record<string, Value>;
  preview: PreviewKind;
  scale?: boolean;
  uses?: Record<string, string>;
}) {
  const entries = Object.entries(values).sort(([a, x], [b, y]) =>
    scale ? parseFloat(String(x)) - parseFloat(String(y)) : a.localeCompare(b, 'en'),
  );
  const widePreview = preview === 'layout' || preview === 'breakpoint';
  const loops = preview === 'duration' || preview === 'easing';
  // Type samples read from the start of their cell, like the Typography tables.
  const typographic = preview === 'font' || preview === 'weight' || preview === 'tracking';
  const [paused, setPaused] = useState(false);
  const columns = 2 + (darkValues ? 2 : 1) + (uses ? 1 : 0);
  const sample = (name: string, variable: string, mode: 'light' | 'dark' = 'light') => (
    <TokenPreview kind={preview} group={group} name={name} variable={variable} mode={mode} />
  );
  // Wide previews draw rulers at their actual size; in a column narrower than the longest one,
  // every ruler shrinks by the same factor, leaving room for the cell padding.
  const wrapper = useRef<HTMLDivElement>(null);
  const [rulerFactor, setRulerFactor] = useState(1);
  useLayoutEffect(() => {
    const element = wrapper.current;
    if (!widePreview || !element) return;
    const longest = longestPixels(values);
    const update = () => setRulerFactor(rulerScale(element.clientWidth - 48, longest));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [widePreview, values]);

  return (
    <div ref={wrapper} className="max-w-full overflow-x-auto">
      <RulerScale.Provider value={rulerFactor}>
        <table>
          <thead>
            <tr>
              <th data-property-column="">CSS custom property</th>
              <th>Tailwind</th>
              {darkValues ? (
                <>
                  <th>Light</th>
                  <th>Dark</th>
                </>
              ) : (
                <th>Value</th>
              )}
              {uses && <th>Use</th>}
              {!widePreview && !darkValues && (
                <th>
                  {loops ? (
                    <div className="flex flex-wrap items-center justify-between gap-inline">
                      Preview
                      <MotionPauseButton paused={paused} onToggle={() => setPaused(!paused)} />
                    </div>
                  ) : (
                    'Preview'
                  )}
                </th>
              )}
            </tr>
          </thead>
          <MotionPaused.Provider value={paused}>
            <tbody>
              {entries.map(([name, value]) => {
                const variable = tokenVariable(group, name);
                return (
                  <Fragment key={name}>
                    <tr>
                      <td>
                        <BreakableCode text={String(variable)} />
                      </td>
                      <td>
                        <Utilities variable={variable} group={group} name={name} />
                      </td>
                      {darkValues ? (
                        (['light', 'dark'] as const).map((mode) => (
                          // The sample sits above its value, so a long shadow never widens the
                          // table past the column.
                          <PreviewCell key={mode}>
                            {sample(name, variable, mode)}
                            <InlineValue
                              text={String(mode === 'light' ? value : darkValues[name])}
                            />
                          </PreviewCell>
                        ))
                      ) : (
                        <td>
                          <BreakableCode text={String(value)} />
                        </td>
                      )}
                      {uses && <td>{uses[name]}</td>}
                      {!widePreview &&
                        !darkValues &&
                        (typographic ? (
                          <td>{sample(name, variable)}</td>
                        ) : (
                          <PreviewCell>{sample(name, variable)}</PreviewCell>
                        ))}
                    </tr>
                    {widePreview && (
                      <tr>
                        <td colSpan={columns}>{sample(name, variable)}</td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </MotionPaused.Provider>
        </table>
      </RulerScale.Provider>
    </div>
  );
}

const responsiveWidths = [
  { label: 'Mobile', width: tokens.breakpoint.sm },
  { label: 'Tablet', width: tokens.breakpoint.md },
  { label: 'Desktop', width: tokens.breakpoint.xl },
];

function ResponsiveLayoutValue({
  name,
  width,
  preview = false,
}: {
  name: keyof typeof tokens.layout;
  width: string;
  preview?: boolean;
}) {
  const variable = `var(${tokenVariable('layout', name)})`;
  const container = name.startsWith('container');
  const section = name === 'sectionSpacing';
  const property = container
    ? 'width'
    : section
      ? 'row-gap'
      : name === 'pageGutterEnd'
        ? 'padding-inline-end'
        : 'padding-inline-start';
  const [measurement, setMeasurement] = useState<number>();
  const measure = useCallback(
    (element: HTMLDivElement | null) => {
      if (element) {
        const value = parseFloat(getComputedStyle(element).getPropertyValue(property));
        setMeasurement(value);
      }
    },
    [property],
  );

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          width: 0,
          height: 0,
          overflow: 'hidden',
          visibility: 'hidden',
        }}
      >
        <div key={width} style={{ width, containerType: 'inline-size' }}>
          <div
            ref={measure}
            style={{
              display: 'grid',
              width: container ? `min(100%, ${variable})` : '100%',
              rowGap: section ? variable : undefined,
              paddingInlineStart: name === 'pageGutter' ? variable : undefined,
              paddingInlineEnd:
                name === 'pageGutterEnd' || name === 'pageGutter' ? variable : undefined,
            }}
          />
        </div>
      </div>
      {measurement !== undefined &&
        (preview ? (
          <SpacingMeasure length={measurement} vertical={section} />
        ) : (
          <span>{Math.round(measurement * 10) / 10} px</span>
        ))}
    </div>
  );
}

function ResponsiveShellValue({
  kind,
  index,
  preview = false,
}: {
  kind: 'header' | 'navigation';
  index: number;
  preview?: boolean;
}) {
  const size =
    kind === 'header'
      ? index === 0
        ? 'header'
        : 'headerDesktop'
      : (['bottomNav', 'rail', 'sidebar'] as const)[index]!;
  const value = tokens.size[size];
  const horizontal = kind === 'header' || index === 0;
  if (preview) return <SpacingMeasure length={value} vertical={horizontal} />;
  return (
    <div className="grid gap-1">
      <BreakableCode className="text-xs" text={tokenVariable('size', size)} />
      <span>{parseFloat(value)} px</span>
    </div>
  );
}

export function ResponsiveSpacing() {
  const [selected, setSelected] = useState(0);
  const [selectedRole, setSelectedRole] = useState<
    keyof typeof tokens.layout | 'header' | 'navigation'
  >('pageGutter');
  const activeWidth = responsiveWidths[selected]!.width;
  const labelId = useId();
  const roles = [
    'containerPage',
    'containerContent',
    'containerModal',
    'containerOnboarding',
    'pageGutter',
    'pageGutterEnd',
    'sectionSpacing',
  ] as const;
  return (
    <div className="max-w-full overflow-x-auto" data-spacing-document="">
      <div className="flex flex-wrap items-center gap-inline pb-3">
        <span id={labelId}>Preview</span>
        <SegmentedControl
          aria-labelledby={labelId}
          className="w-fit"
          size="sm"
          value={String(selected)}
          onValueChange={(value) => setSelected(Number(value))}
          options={
            responsiveWidths.map(({ label }, index) => ({
              label,
              value: String(index),
            })) as SegmentedControlOptions
          }
        />
      </div>
      <div
        className="rounded-control border border-border p-3 mb-3"
        data-responsive-spacing-preview=""
        style={{ width: 'max-content', minWidth: '100%' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-inline">
          <code>
            {selectedRole === 'header'
              ? 'Header height'
              : selectedRole === 'navigation'
                ? 'Navigation size'
                : tokenVariable('layout', selectedRole)}
          </code>
          {selectedRole === 'header' || selectedRole === 'navigation' ? (
            <ResponsiveShellValue kind={selectedRole} index={selected} />
          ) : (
            <ResponsiveLayoutValue name={selectedRole} width={activeWidth} />
          )}
        </div>
        {selectedRole === 'header' || selectedRole === 'navigation' ? (
          <ResponsiveShellValue kind={selectedRole} index={selected} preview />
        ) : (
          <ResponsiveLayoutValue name={selectedRole} width={activeWidth} preview />
        )}
      </div>
      <table>
        <thead>
          <tr>
            <th>Role</th>
            <th>
              {responsiveWidths[selected]!.label} ({activeWidth})
            </th>
          </tr>
        </thead>
        <tbody>
          {roles.map((name) => (
            <tr key={name}>
              <td>
                <button
                  type="button"
                  aria-pressed={selectedRole === name}
                  className="rounded-control px-2 py-1"
                  style={{
                    color:
                      selectedRole === name ? 'var(--mk-color-action-text)' : 'var(--mk-color-fg)',
                    backgroundColor:
                      selectedRole === name ? 'var(--mk-color-action-subtle)' : undefined,
                  }}
                  onClick={() => setSelectedRole(name)}
                >
                  <code>{tokenVariable('layout', name)}</code>
                </button>
              </td>
              <td>
                <ResponsiveLayoutValue name={name} width={activeWidth} />
              </td>
            </tr>
          ))}
          {(['header', 'navigation'] as const).map((kind) => (
            <tr key={kind}>
              <td>
                <button
                  type="button"
                  aria-pressed={selectedRole === kind}
                  className="rounded-control px-2 py-1"
                  style={{
                    color:
                      selectedRole === kind ? 'var(--mk-color-action-text)' : 'var(--mk-color-fg)',
                    backgroundColor:
                      selectedRole === kind ? 'var(--mk-color-action-subtle)' : undefined,
                  }}
                  onClick={() => setSelectedRole(kind)}
                >
                  {kind === 'header' ? 'Header height' : 'Navigation size'}
                </button>
              </td>
              <td>
                <ResponsiveShellValue kind={kind} index={selected} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const productColor = (name: string) => name.startsWith('heatmap-');

export function ColorRoles({ product = false }: { product?: boolean }) {
  const values = Object.fromEntries(
    Object.entries(tokens.color.light).filter(([name]) => productColor(name) === product),
  );
  return <ColorTable group="color" values={values} darkValues={tokens.color.dark} />;
}

/** A color swatch with its value; `inline` (Foundations Light and Dark cells) keeps both on one line. */
function ColorValue({ value, inline = false }: { value: string; inline?: boolean }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        flexWrap: inline ? 'nowrap' : 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 'var(--mk-gap-inline)',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: 'inline-block',
          width: 'var(--mk-space-6)',
          height: 'var(--mk-space-6)',
          flexShrink: 0,
          backgroundColor: value,
          border: 'var(--mk-border-width-default) solid var(--mk-color-border-control)',
        }}
      />
      {inline ? (
        <code style={{ whiteSpace: 'nowrap' }}>{value}</code>
      ) : (
        <BreakableCode text={value} />
      )}
    </div>
  );
}

export function ColorTable({
  group,
  values,
  darkValues,
}: {
  group: 'color';
  values: Record<string, string>;
  darkValues?: Record<string, string>;
}) {
  return (
    <div className="max-w-full overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th data-property-column="">CSS custom property</th>
            <th>Tailwind</th>
            <th>{darkValues ? 'Light' : 'Value'}</th>
            {darkValues && <th>Dark</th>}
          </tr>
        </thead>
        <tbody>
          {Object.entries(values)
            .sort(([a], [b]) => a.localeCompare(b, 'en'))
            .map(([name, value]) => {
              const variable = tokenVariable(group, name);
              return (
                <tr key={name}>
                  <td>
                    <BreakableCode text={String(variable)} />
                  </td>
                  <td>
                    <Utilities variable={variable} group={group} name={name} />
                  </td>
                  {darkValues ? (
                    <>
                      <PreviewCell inline>
                        <ColorValue value={value} inline />
                      </PreviewCell>
                      <PreviewCell inline>
                        <ColorValue value={darkValues[name]!} inline />
                      </PreviewCell>
                    </>
                  ) : (
                    <td>
                      <ColorValue value={value} />
                    </td>
                  )}
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}

const textStyleName = (key: string) => kebab(key).replace(/(\D)(\d)/, '$1-$2');

export function TextStyles({ uses }: { uses: Record<string, string> }) {
  const styles = Object.entries(tokens.font.textStyle).sort(
    ([a, x], [b, y]) =>
      parseFloat(tokens.font.size[x.size as keyof typeof tokens.font.size].size) -
        parseFloat(tokens.font.size[y.size as keyof typeof tokens.font.size].size) ||
      a.localeCompare(b, 'en'),
  );
  return (
    <div className="max-w-full overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th data-property-column="">CSS custom property</th>
            <th>Tailwind</th>
            <th>Value</th>
            <th>Use</th>
            <th>Preview</th>
          </tr>
        </thead>
        <tbody>
          {styles.map(([key, style]) => {
            const name = textStyleName(key);
            const variable = `--mk-text-style-${name}`;
            if (!publishedVariables.has(`${variable}-font-size`))
              throw new Error(`Undocumented token mapping: ${variable}`);
            const size = tokens.font.size[style.size as keyof typeof tokens.font.size];
            return (
              <tr key={key}>
                <td>
                  <BreakableCode text={`${variable}-*`} />
                </td>
                <td>
                  <code>text-style-{name}</code>
                </td>
                <td>
                  <code className="block">
                    {style.family}, {size.size}/{size.lineHeight}
                  </code>
                  <code className="block">
                    {style.weight}
                    {style.letterSpacing !== 'normal' && `, ${style.letterSpacing} tracking`}
                    {style.textTransform !== 'none' && `, ${style.textTransform}`}
                  </code>
                </td>
                <td>{uses[name]}</td>
                <td>
                  <span
                    style={{
                      fontFamily: `var(${variable}-font-family)`,
                      fontSize: `var(${variable}-font-size)`,
                      lineHeight: `var(${variable}-line-height)`,
                      fontWeight: `var(${variable}-font-weight)`,
                      letterSpacing: `var(${variable}-letter-spacing)`,
                      textTransform:
                        `var(${variable}-text-transform)` as CSSProperties['textTransform'],
                    }}
                  >
                    Build progress
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TextSizeTable({ numeric = false }: { numeric?: boolean }) {
  const entries = numeric
    ? (['kpi', 'timerMobile', 'timerDesktop'] as const).map(
        (name) => [name, tokens.font.numeric[name]] as const,
      )
    : Object.entries(tokens.font.size).sort(
        ([, a], [, b]) => parseFloat(a.size) - parseFloat(b.size),
      );
  return (
    <div className="max-w-full overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th data-property-column="">CSS custom property</th>
            <th>Tailwind</th>
            <th>Size</th>
            <th>Line height</th>
            <th>Preview</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([name, style]) => {
            const size = tokenVariable('font-size', name);
            const leading = tokenVariable('line-height', name);
            const utility =
              name === 'timerMobile'
                ? 'text-timer'
                : name === 'timerDesktop'
                  ? 'text-timer-lg'
                  : `text-${name}`;
            return (
              <tr key={name}>
                <td>
                  <div className="grid gap-1">
                    <BreakableCode text={String(size)} />
                    <BreakableCode text={String(leading)} />
                  </div>
                </td>
                <td>
                  <code>{utility}</code>
                </td>
                <td>
                  <code>{style.size}</code>
                </td>
                <td>
                  <code>{style.lineHeight}</code>
                </td>
                <td>
                  <span
                    style={{
                      display: 'block',
                      fontFamily: 'var(--mk-font-family-sans)',
                      fontSize: `var(${size})`,
                      lineHeight: `var(${leading})`,
                      fontWeight: numeric
                        ? 'var(--mk-font-weight-semibold)'
                        : 'var(--mk-font-weight-regular)',
                      fontVariantNumeric: numeric ? 'var(--mk-font-variant-numeric)' : undefined,
                      color: 'var(--mk-color-fg)',
                    }}
                  >
                    {numeric
                      ? name === 'kpi'
                        ? '128'
                        : '24:59'
                      : 'Build progress one day at a time.'}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function TypeSpecimens() {
  return <TextSizeTable />;
}

export function NumericSpecimens() {
  return <TextSizeTable numeric />;
}

export function IconCatalog() {
  const icons = {
    AlarmClock,
    Archive,
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    Asterisk,
    Ban,
    BarChart3,
    Bell,
    BookOpen,
    ChartColumn,
    Briefcase,
    Calendar,
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CalendarRange,
    Camera,
    CalendarSync,
    CalendarX,
    CalendarX2,
    Check,
    CheckCheck,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Circle,
    CircleAlert,
    CircleCheck,
    CircleDashed,
    CircleSlash,
    CircleDot,
    CircleX,
    Clock,
    CloudCheck,
    CloudOff,
    Compass,
    CloudUpload,
    Coffee,
    Coins,
    CornerDownRight,
    Download,
    Dumbbell,
    ExternalLink,
    Eye,
    EyeOff,
    Ellipsis,
    FileClock,
    FileText,
    FileUp,
    Flame,
    Flag,
    FolderInput,
    Gauge,
    Globe,
    GripVertical,
    HeartCrack,
    HeartPulse,
    History,
    Home,
    Hourglass,
    ImagePlus,
    ImageUp,
    Info,
    KeyRound,
    Languages,
    LayoutGrid,
    LineChart,
    ListChecks,
    LoaderCircle,
    Lock,
    LogIn,
    LogOut,
    Mail,
    Medal,
    Minus,
    MonitorSmartphone,
    Moon,
    Move,
    NotebookPen,
    Percent,
    Repeat,
    Unlink,
    Watch,
    Wallet,
    WifiOff,
    MoreHorizontal,
    Pause,
    Pencil,
    Play,
    Plus,
    RefreshCw,
    ShoppingBag,
    RotateCcw,
    Save,
    Search,
    Send,
    Settings,
    Share,
    Share2,
    Shield,
    ShieldCheck,
    SkipForward,
    Smartphone,
    SlidersHorizontal,
    Sparkles,
    Sprout,
    Square,
    SquarePlus,
    Sun,
    TableOfContents,
    Tag,
    Target,
    Telescope,
    Timer,
    Trash2,
    TrendingDown,
    TrendingUp,
    TriangleAlert,
    Trophy,
    Upload,
    User,
    UserPlus,
    UserRound,
    UserRoundCheck,
    X,
  };
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {Object.entries(icons).map(([name, Icon]) => (
        <li className="flex min-w-0 items-center gap-2" key={name}>
          <Icon
            aria-hidden="true"
            className="shrink-0"
            style={{ width: tokens.size.iconLg, height: tokens.size.iconLg }}
            strokeWidth={1.75}
          />
          {/* A long name such as MonitorSmartphone wraps between its words on a phone. */}
          <BreakableCode className="min-w-0" text={name} />
        </li>
      ))}
    </ul>
  );
}

function PairPreview({
  foreground,
  background,
  mode,
  kind,
}: {
  foreground: ColorRole;
  background: ColorRole;
  mode: 'light' | 'dark';
  kind: ContrastKind;
}) {
  return (
    <div
      data-theme={mode}
      style={{
        display: 'grid',
        placeItems: 'center',
        backgroundColor: `var(${tokenVariable('color', background)})`,
        color: `var(${tokenVariable('color', foreground)})`,
        minHeight: 'var(--mk-space-10)',
        padding: 'var(--mk-space-2)',
        border: 'var(--mk-border-width-default) solid var(--mk-color-border)',
        borderRadius: 'var(--mk-radius-sm)',
      }}
    >
      {kind === 'text' ? (
        <span aria-hidden="true" style={{ fontSize: 'var(--mk-font-size-lg)' }}>
          Aa
        </span>
      ) : kind === 'non-text' ? (
        <Search
          aria-hidden="true"
          strokeWidth={1.75}
          style={{ width: 'var(--mk-size-icon-lg)', height: 'var(--mk-size-icon-lg)' }}
        />
      ) : (
        <span
          aria-hidden="true"
          style={{
            display: 'block',
            width: 'var(--mk-space-6)',
            height: 'var(--mk-space-6)',
            backgroundColor: 'currentColor',
          }}
        />
      )}
    </div>
  );
}

export function IconColors() {
  const variants: [string, ColorRole, ColorRole][] = [
    ['Default', 'fg', 'bg'],
    ['Default', 'fg', 'surface'],
    ['Default', 'fg', 'surface-elevated'],
    ['Default', 'fg', 'surface-sunken'],
    ['Muted', 'fg-muted', 'surface'],
    ['Subtle', 'fg-subtle', 'surface'],
    ['Action', 'action', 'bg'],
    ['Action', 'action', 'surface'],
    ['Selected', 'action-text', 'action-subtle'],
    ['On action', 'on-action', 'action'],
    ['Achievement', 'achievement', 'surface'],
    ['On achievement', 'on-achievement', 'achievement'],
    ['Streak', 'streak', 'surface'],
    ['Streak message', 'streak-text', 'streak-subtle'],
    ['On streak', 'on-streak', 'streak'],
    ['Reward', 'reward-text', 'surface'],
    ['Reward message', 'reward-text', 'reward-subtle'],
    ['Success', 'success', 'surface'],
    ['Success message', 'success-text', 'success-subtle'],
    ['On success', 'on-success', 'success'],
    ['Warning', 'warning-text', 'surface'],
    ['Warning message', 'warning-text', 'warning-subtle'],
    ['Danger', 'danger', 'surface'],
    ['Danger message', 'danger-text', 'danger-subtle'],
    ['Information', 'info', 'surface'],
    ['Information message', 'info-text', 'info-subtle'],
    ['Toast', 'toast-fg', 'toast-bg'],
    ['Toast action', 'toast-action-text', 'toast-bg'],
    ['Toast action on hover', 'toast-action-text', 'toast-action-subtle'],
  ];

  return (
    <div className="max-w-full overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Use</th>
            <th>Icon / background</th>
            <th>Light</th>
            <th>Dark</th>
          </tr>
        </thead>
        <tbody>
          {variants.map(([label, foreground, background]) => (
            <tr key={`${foreground}/${background}`}>
              <td>{label}</td>
              <td>
                <code className="block">{foreground}</code>
                <code className="block">{background}</code>
              </td>
              {(['light', 'dark'] as const).map((mode) => (
                <PreviewCell key={mode} inline>
                  <PairPreview
                    foreground={foreground}
                    background={background}
                    mode={mode}
                    kind="non-text"
                  />
                  <span>
                    {contrastRatio(
                      tokens.color[mode][foreground],
                      tokens.color[mode][background],
                    ).toFixed(2)}
                    :1
                  </span>
                </PreviewCell>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BrandMarks() {
  const marks: {
    name: string;
    asset: string;
    url: string;
    mode: 'light' | 'dark';
    surface: 'bg' | 'action';
    width: number;
  }[] = [
    {
      name: 'Dark isotype',
      asset: 'mikairoIsotypeDark',
      url: assets.mikairoIsotypeDark,
      mode: 'dark',
      surface: 'bg',
      width: 64,
    },
    {
      name: 'Dark logo',
      asset: 'mikairoLogoDark',
      url: assets.mikairoLogoDark,
      mode: 'dark',
      surface: 'bg',
      width: 180,
    },
    {
      name: 'Default isotype',
      asset: 'mikairoIsotype',
      url: assets.mikairoIsotype,
      mode: 'light',
      surface: 'bg',
      width: 64,
    },
    {
      name: 'Default logo',
      asset: 'mikairoLogo',
      url: assets.mikairoLogo,
      mode: 'light',
      surface: 'bg',
      width: 180,
    },
    {
      name: 'Monochrome isotype',
      asset: 'mikairoIsotypeMono',
      url: assets.mikairoIsotypeMono,
      mode: 'light',
      surface: 'bg',
      width: 64,
    },
    {
      name: 'On-action isotype',
      asset: 'mikairoIsotypeOnAction',
      url: assets.mikairoIsotypeOnAction,
      mode: 'light',
      surface: 'action',
      width: 64,
    },
    {
      name: 'On-action logo',
      asset: 'mikairoLogoOnAction',
      url: assets.mikairoLogoOnAction,
      mode: 'light',
      surface: 'action',
      width: 180,
    },
  ];

  return (
    <div className="max-w-full overflow-x-auto" style={{ marginBlockEnd: 'var(--mk-space-12)' }}>
      <table>
        <thead>
          <tr>
            <th>Mark</th>
            <th>Export</th>
            <th>Surface</th>
            <th>Preview</th>
          </tr>
        </thead>
        <tbody>
          {marks.map(({ name, asset, url, mode, surface, width }) => (
            <tr key={asset}>
              <td>{name}</td>
              <td>
                <BreakableCode text={String(asset)} />
              </td>
              <td>{surfaceLabel(mode, surface)}</td>
              <PreviewCell>
                <MarkTile mode={mode} surface={surface}>
                  <img
                    src={url}
                    alt="Mi Kairo"
                    width={width}
                    style={{ maxWidth: '100%', height: 'auto' }}
                  />
                </MarkTile>
              </PreviewCell>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const surfaceLabel = (mode: 'light' | 'dark', surface: 'bg' | 'action') =>
  surface === 'action' ? 'Action fill' : mode === 'dark' ? 'Dark canvas' : 'Light canvas';

/** A mark on its surface, drawn with the same theme tokens as the interface (`data-theme`). */
function MarkTile({
  mode,
  surface,
  children,
}: {
  mode: 'light' | 'dark';
  surface: 'bg' | 'action';
  children: ReactNode;
}) {
  return (
    <div
      data-theme={mode}
      className="grid min-w-max place-items-center rounded-card border border-border p-4"
      style={{ backgroundColor: `var(${tokenVariable('color', surface)})` }}
    >
      {children}
    </div>
  );
}

export function BrandContrast() {
  const backgrounds: {
    title: string;
    mode: 'light' | 'dark';
    surface: 'bg' | 'action';
    background: string;
    ring: string;
    dot: string;
    mark: string;
  }[] = [
    {
      title: 'Dark canvas',
      mode: 'dark',
      surface: 'bg',
      background: tokens.color.dark.bg,
      ring: tokens.color.dark.action,
      dot: tokens.color.dark.streak,
      mark: assets.mikairoIsotypeDark,
    },
    {
      title: 'Light canvas',
      mode: 'light',
      surface: 'bg',
      background: tokens.color.light.bg,
      ring: tokens.color.light.action,
      dot: tokens.color.light.streak,
      mark: assets.mikairoIsotype,
    },
    {
      title: 'Action fill',
      mode: 'light',
      surface: 'action',
      background: tokens.color.light.action,
      ring: tokens.color.light['on-action'],
      dot: tokens.color.light.streak,
      mark: assets.mikairoIsotypeOnAction,
    },
  ];

  return (
    <div className="max-w-full overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Background</th>
            <th>Ring contrast</th>
            <th>Dot contrast</th>
            <th>Preview</th>
          </tr>
        </thead>
        <tbody>
          {backgrounds.map(({ title, mode, surface, background, ring, dot, mark }) => (
            <tr key={title}>
              <td>{title}</td>
              <td>{contrastRatio(ring, background).toFixed(2)}:1</td>
              <td>{contrastRatio(dot, background).toFixed(2)}:1</td>
              <PreviewCell>
                <MarkTile mode={mode} surface={surface}>
                  <img src={mark} alt="" width={48} height={48} />
                </MarkTile>
              </PreviewCell>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const contrastLabel: Record<ContrastKind, string> = {
  decorative: 'Decorative',
  'non-text': '3:1',
  text: '4.5:1',
};

export function ContrastPairs() {
  return (
    <div className="max-w-full overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Foreground / background</th>
            <th>Minimum</th>
            <th>Light</th>
            <th>Dark</th>
          </tr>
        </thead>
        <tbody>
          {[...contrastPairs]
            .sort((a, b) =>
              `${tokenVariable('color', a.foreground)}/${tokenVariable('color', a.background)}`.localeCompare(
                `${tokenVariable('color', b.foreground)}/${tokenVariable('color', b.background)}`,
              ),
            )
            .map(({ foreground, background, kind }) => (
              <tr key={`${foreground}/${background}`}>
                <td>
                  <BreakableCode className="block" text={tokenVariable('color', foreground)} />
                  <BreakableCode className="block" text={tokenVariable('color', background)} />
                </td>
                <td>{contrastLabel[kind]}</td>
                {(['light', 'dark'] as const).map((mode) => {
                  const ratio = contrastRatio(
                    tokens.color[mode][foreground],
                    tokens.color[mode][background],
                  );
                  const result =
                    kind === 'decorative'
                      ? 'not required'
                      : ratio >= minimumContrast[kind]
                        ? 'Pass'
                        : 'Below minimum';
                  return (
                    <PreviewCell key={mode} inline>
                      <PairPreview
                        foreground={foreground}
                        background={background}
                        mode={mode}
                        kind={kind}
                      />
                      <span>
                        {ratio.toFixed(2)}:1 ({result})
                      </span>
                    </PreviewCell>
                  );
                })}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

function modeVariables(selector: string): Map<string, string> {
  const block = tokenCss.split(selector)[1]?.split('}')[0] ?? '';
  return new Map(
    Array.from(block.matchAll(/(--mk-[a-z0-9-]+):\s*([^;]+);/g), ([, name = '', value = '']) => [
      name,
      value.trim(),
    ]),
  );
}

const lightVariables = modeVariables('[data-theme="light"] {');
const darkVariables = modeVariables('[data-theme="dark"] {');

function resolveVariable(variable: string, mode: 'light' | 'dark'): string {
  const value =
    (mode === 'dark' ? darkVariables.get(variable) : undefined) ?? lightVariables.get(variable);
  if (value === undefined) throw new Error(`Unpublished token: ${variable}`);
  return value.replace(/var\((--mk-[a-z0-9-]+)\)/g, (_, inner: string) =>
    resolveVariable(inner, mode),
  );
}

const textStylePrefix = '--mk-text-style-';

function TokenValue({ variable, mode }: { variable: string; mode: 'light' | 'dark' }) {
  if (variable.startsWith(textStylePrefix) && !publishedVariables.has(variable)) {
    const part = (name: string) => resolveVariable(`${variable}-${name}`, mode);
    return (
      <BreakableCode text={`${part('font-size')}/${part('line-height')}, ${part('font-weight')}`} />
    );
  }
  const value = resolveVariable(variable, mode);
  return variable.startsWith('--mk-color-') ? (
    <ColorValue value={value} />
  ) : (
    <BreakableCode text={value} />
  );
}

function ComponentTokenUtilities({ variable }: { variable: string }) {
  if (variable.startsWith(textStylePrefix) && !publishedVariables.has(variable)) {
    const name = variable.slice(textStylePrefix.length);
    if (!publishedVariables.has(`${variable}-font-size`))
      throw new Error(`Unpublished text style: ${name}`);
    return <BreakableCode text={`text-style-${name}`} />;
  }
  if (!publishedVariables.has(variable)) throw new Error(`Unpublished token: ${variable}`);
  const group = variable.startsWith('--mk-gap-')
    ? 'gap'
    : variable.startsWith('--mk-inset-')
      ? 'inset'
      : 'component';
  return <Utilities variable={variable} group={group} name={variable} />;
}

/**
 * One row of a ComponentTokens table: a token the part reads, a value written in the component
 * (`utility` and `value`, no token), or neither when the linked `component` draws the part.
 */
export type ComponentTokenRow = {
  /** The part of the component, as Anatomy names it. */
  part: string;
  /** The Storybook title of the library component that makes the part, such as `Atoms/Icon`. */
  component?: string;
  /** The `--mk-*` token the part reads. */
  token?: string;
  /** The Tailwind class the component writes, in place of the utilities of the token. */
  utility?: string;
  /** The value of a part with no token, the same in both modes. */
  value?: string;
};

/**
 * The docs link of a library component from its Storybook title (`Atoms/Icon`); a long name such
 * as SegmentedControl wraps between its words.
 */
function ComponentLink({ title }: { title: string }) {
  const id = title.toLowerCase().replace(/\s+/g, '').replace(/\//g, '-');
  return (
    <AnchorMdx href={`?path=/docs/${id}--docs`} target="_self">
      {separatorBreaks(title.split('/').pop() ?? title).map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </AnchorMdx>
  );
}

function RowValue({ row, mode }: { row: ComponentTokenRow; mode: 'light' | 'dark' }) {
  if (row.token) return <TokenValue variable={row.token} mode={mode} />;
  return row.value ? <BreakableCode text={row.value} /> : null;
}

/**
 * The column widths of every ComponentTokens table, the same on every page, sized so the longest
 * real content (a `--mk-color-*` property, two utilities, a swatch and its hex) fits.
 */
const componentTokenWidths = {
  plain: ['18%', '26%', '22%', '17%', '17%'],
  withComponent: ['14%', '15%', '22%', '17%', '16%', '16%'],
};

/**
 * The tokens a component part reads, with both mode values read from tokens.css. With
 * `componentColumn`, a Component column after Part links the library component of each part.
 */
export function ComponentTokens({
  rows,
  componentColumn = false,
}: {
  rows: ComponentTokenRow[];
  componentColumn?: boolean;
}) {
  return (
    <div className="max-w-full" data-component-tokens="">
      <table className="w-full" data-table-kind="component-tokens">
        <colgroup>
          {(componentColumn ? componentTokenWidths.withComponent : componentTokenWidths.plain).map(
            (width, index) => (
              <col key={index} style={{ width }} />
            ),
          )}
        </colgroup>
        <thead>
          <tr>
            <th>Part</th>
            {componentColumn && <th>Component</th>}
            <th>CSS custom property</th>
            <th>Tailwind</th>
            <th>Light</th>
            <th>Dark</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.part}-${row.token ?? row.utility ?? row.component ?? ''}`}>
              <td data-label="Part">{row.part}</td>
              {componentColumn && (
                <td data-label="Component">
                  {row.component && <ComponentLink title={row.component} />}
                </td>
              )}
              <td data-label="CSS custom property">
                {row.token && <BreakableCode text={row.token} />}
              </td>
              <td data-label="Tailwind">
                {row.utility ? (
                  <BreakableCode text={row.utility} />
                ) : (
                  row.token && <ComponentTokenUtilities variable={row.token} />
                )}
              </td>
              <PreviewCell label="Light">
                <RowValue row={row} mode="light" />
              </PreviewCell>
              <PreviewCell label="Dark">
                <RowValue row={row} mode="dark" />
              </PreviewCell>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type StoryExport = ComponentProps<typeof Story>['of'];

type PropArgType = {
  description?: string;
  name: string;
  table?: {
    defaultValue?: { summary?: string };
    disable?: boolean;
    type?: { summary?: string };
  };
  type?: { required?: boolean };
};

/** A prop description from its JSDoc, with each `backtick` span drawn as inline code. */
function WithInlineCode({ text }: { text: string }) {
  return text
    .split(/(`[^`]+`)/)
    .map((part, index) =>
      part.startsWith('`') && part.endsWith('`') && part.length > 1 ? (
        <BreakableCode key={index} text={part.slice(1, -1)} />
      ) : (
        part
      ),
    );
}

/**
 * What to show for props docgen leaves without a description or type: native HTML attributes and
 * the shared state props. A component's own JSDoc always wins.
 */
const propFallbacks: Record<string, { description: string; type: string }> = {
  'aria-label': {
    description: 'The accessible name when no visible text names it.',
    type: 'string',
  },
  'aria-labelledby': { description: 'The id of the visible text that names it.', type: 'string' },
  autoComplete: {
    description: 'The autofill hint, such as `email` or `current-password`.',
    type: 'string',
  },
  children: {
    description: 'The content, passed by the product in its language.',
    type: 'ReactNode',
  },
  className: {
    description:
      'Extra classes for layout, such as width or margin; never to restyle the component.',
    type: 'string',
  },
  defaultValue: {
    description: 'The starting value when the component is uncontrolled.',
    type: 'string',
  },
  disabled: {
    description: 'Keeps the control focusable but inert; it then needs `disabledReason`.',
    type: 'boolean',
  },
  disabledReason: {
    description: 'Why the control is disabled, shown in a tooltip on hover and on focus.',
    type: 'string',
  },
  fullWidth: { description: 'Stretches it to the width of its container.', type: 'boolean' },
  href: { description: 'The address the link opens.', type: 'string' },
  id: { description: 'The id a visible Label points at with `htmlFor`.', type: 'string' },
  loading: {
    description:
      'Shows a spinner and blocks the action while it runs; it then needs `loadingReason`.',
    type: 'boolean',
  },
  loadingReason: {
    description: 'Why the control is waiting, shown in a tooltip on hover and on focus.',
    type: 'string',
  },
  name: { description: 'The form field name sent with the value.', type: 'string' },
  placeholder: {
    description: 'An example of the value; never a replacement for the label.',
    type: 'string',
  },
  readOnly: {
    description: 'Shows the value without letting it change; it then needs `readOnlyReason`.',
    type: 'boolean',
  },
  readOnlyReason: {
    description: 'Why the value cannot be edited, shown in a tooltip on hover and on focus.',
    type: 'string',
  },
};

/**
 * The props of a component, with a Required column. `requiredWhen` names the props a type union
 * makes required only in some cases, which react-docgen reports as optional.
 */
export function PropsTable({
  of,
  requiredWhen = {},
}: {
  of: ComponentProps<typeof Story>['of'] | Record<string, unknown>;
  requiredWhen?: Record<string, string>;
}) {
  const resolved = useOf(of as Parameters<typeof useOf>[0], ['meta']);
  const argTypes = (resolved.preparedMeta.argTypes ?? {}) as Record<string, PropArgType>;
  const rows = Object.values(argTypes)
    .filter((argType) => !argType.table?.disable)
    .map((argType) => {
      const fallback = propFallbacks[argType.name];
      const type = argType.table?.type?.summary;
      return {
        ...argType,
        description: argType.description?.trim() || fallback?.description,
        required: Boolean(argType.type?.required),
        typeSummary: type && type !== 'unknown' ? type : (fallback?.type ?? type),
      };
    })
    .sort((a, b) => Number(b.required) - Number(a.required) || a.name.localeCompare(b.name));
  return (
    <div className="max-w-full" data-props-table="">
      <table className="w-full">
        <thead>
          <tr>
            <th>Name</th>
            <th>Required</th>
            <th>Type</th>
            <th>Default</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td data-label="Name">
                <BreakableCode text={row.name} />
              </td>
              <td data-label="Required">
                {row.required ? 'Required' : (requiredWhen[row.name] ?? 'Optional')}
              </td>
              <td data-label="Type">
                <BreakableCode text={row.typeSummary ?? 'unknown'} />
              </td>
              <td data-label="Default">
                {row.table?.defaultValue?.summary ? (
                  <BreakableCode text={row.table.defaultValue.summary} />
                ) : (
                  'None'
                )}
              </td>
              <td data-label="Description">
                <WithInlineCode text={row.description ?? ''} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const pseudoStates: Record<string, string> = {
  active: 'active',
  focus: 'focus',
  focusVisible: 'focus-visible',
  focusWithin: 'focus-within',
  hover: 'hover',
};

/**
 * The pseudo-states addon marks only the first render of a story, so each card marks the
 * elements its story names (`pseudo: { hover: ['button'] }`) itself, in both themes.
 */
function usePseudoStates(of: StoryExport) {
  const ref = useRef<HTMLDivElement>(null);
  const pseudo = (of as { parameters?: { pseudo?: Record<string, unknown> } } | undefined)
    ?.parameters?.pseudo;
  useEffect(() => {
    const card = ref.current;
    if (!card || !pseudo) return;
    const apply = () => {
      for (const [state, selectors] of Object.entries(pseudo)) {
        const name = pseudoStates[state];
        if (!name) continue;
        const list =
          typeof selectors === 'string' ? [selectors] : Array.isArray(selectors) ? selectors : [];
        for (const selector of list)
          for (const element of card.querySelectorAll(String(selector)))
            element.classList.add(`pseudo-${name}`);
      }
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(card, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pseudo]);
  return ref;
}

function ThemeCard({ of, mode }: { of: StoryExport; mode: 'light' | 'dark' }) {
  const ref = usePseudoStates(of);
  // The card scopes the theme, so every token inside resolves to this mode's value.
  return (
    <div
      ref={ref}
      data-theme={mode}
      data-theme-preview={mode}
      className="sb-unstyled overflow-hidden rounded-card border border-border bg-bg text-fg"
    >
      <Story of={of} />
    </div>
  );
}

/**
 * Marks the table around a row of previews `data-stacked` while it is wider than its column, so
 * the docs styles wrap each row (text first, previews below) instead of scrolling sideways.
 */
function useStackWhenTooWide() {
  const ref = useRef<HTMLTableCellElement>(null);
  useEffect(() => {
    const table = ref.current?.closest('table');
    const column = table?.parentElement;
    if (!table || !column) return;
    const check = () => {
      table.removeAttribute('data-stacked');
      if (table.offsetWidth > column.clientWidth + 1) table.setAttribute('data-stacked', '');
    };
    const observer = new ResizeObserver(check);
    observer.observe(column);
    return () => observer.disconnect();
  }, []);
  return ref;
}

function PreviewCells({ of }: { of: StoryExport }) {
  const ref = useStackWhenTooWide();
  return (
    <>
      <td ref={ref}>
        <ThemeCard of={of} mode="light" />
      </td>
      <td>
        <ThemeCard of={of} mode="dark" />
      </td>
    </>
  );
}

/** A desktop layout in the light theme, then the dark one below it, each the full width. */
function StackedThemes({ of }: { of: StoryExport }) {
  return (
    <div data-desktop-preview="" className="grid gap-3">
      {(['light', 'dark'] as const).map((mode) => (
        <figure key={mode} className="m-0 grid content-start gap-1">
          <figcaption className="text-caption text-fg-muted">
            {mode === 'light' ? 'Light' : 'Dark'}
          </figcaption>
          <ThemeCard of={of} mode={mode} />
        </figure>
      ))}
    </div>
  );
}

/**
 * A table row of its own for a desktop layout: one cell as wide as the table, the light preview
 * above the dark one. The row of text that describes it comes just before.
 */
function DesktopRow({ of }: { of: StoryExport }) {
  const ref = useRef<HTMLTableCellElement>(null);
  useLayoutEffect(() => {
    const cell = ref.current;
    const header = cell?.closest('table')?.tHead?.rows[0];
    if (cell && header) cell.colSpan = header.cells.length;
  }, []);
  return (
    <td ref={ref} data-desktop-row="">
      <StackedThemes of={of} />
    </td>
  );
}

/**
 * A story rendered in the light and the dark theme. `cards` puts them side by side; `rows` puts
 * them one above the other, each the full width (organisms, templates and wide molecules);
 * `light` is the light one alone, with no caption (Anatomy); `cells` is two cells of a Sizes or
 * States row; `desktop` is a full-width row of a table for a desktop layout, light above dark,
 * never side by side.
 */
export function ThemePreview({
  of,
  layout = 'cards',
}: {
  of: StoryExport;
  layout?: 'cards' | 'rows' | 'light' | 'cells' | 'desktop';
}) {
  if (layout === 'cells') return <PreviewCells of={of} />;
  if (layout === 'desktop') return <DesktopRow of={of} />;
  if (layout === 'light')
    return (
      <div className="my-4" data-light-preview="">
        <ThemeCard of={of} mode="light" />
      </div>
    );
  // Cards sit side by side only when the docs column is at least 640 px wide; below it they stack,
  // light above dark, so no card is narrower than its story and nothing is clipped.
  return (
    <div className="@container my-4">
      <div className={cn('grid gap-3', layout === 'cards' && '@min-[40rem]:grid-cols-2')}>
        {(['light', 'dark'] as const).map((mode) => (
          <figure key={mode} className="m-0 grid content-start gap-1">
            <figcaption className="text-caption text-fg-muted">
              {mode === 'light' ? 'Light' : 'Dark'}
            </figcaption>
            <ThemeCard of={of} mode={mode} />
          </figure>
        ))}
      </div>
    </div>
  );
}

/** A desktop layout outside a table: the full width of the page, light above dark. */
export function DesktopPreview({ of }: { of: StoryExport }) {
  return (
    <div className="my-4">
      <StackedThemes of={of} />
    </div>
  );
}
