import { useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/shared/lib/cn';

import type { HeatLevel } from '@/shared/ui/organisms/heat-level';

export type { HeatLevel };

export interface HeatCell {
  date: string;
  /** null: the habit was not scheduled that day (dashed, transparent). */
  level: HeatLevel | null;
  /** "3 de nov: 71 %". */
  label: string;
  tooltip?: [string, string];
}

const levelClass: Record<HeatLevel, string> = {
  0: 'bg-heat-0',
  1: 'bg-heat-1',
  2: 'bg-heat-2',
  3: 'bg-heat-3',
  4: 'bg-heat-4',
};

const sizes = {
  sm: { cell: 'size-1.25 rounded-[2px]', gap: 'gap-px' },
  md: { cell: 'size-2.5 rounded-[2px]', gap: 'gap-0.75' },
  lg: { cell: 'size-3.5 rounded-[3px]', gap: 'gap-0.75' },
} as const;

/**
 * GitHub-style heatmap, own component. Weeks are columns and weekdays rows
 * (7 rows). Keyboard: a single tab stop, arrows move by day and week, Home
 * and End jump to the ends; the focused or hovered cell shows its tooltip.
 */
export function Heatmap({
  label,
  weeks,
  size = 'lg',
  legend,
}: {
  label: string;
  /** One array of 7 cells (or null for padding) per week, starting on the user's week start. */
  weeks: (HeatCell | null)[][];
  size?: keyof typeof sizes;
  legend?: { less: string; more: string };
}) {
  const [active, setActive] = useState<[number, number] | null>(null);
  const [focusPos, setFocusPos] = useState<[number, number]>(() => lastCell(weeks));
  const refs = useRef(new Map<string, HTMLDivElement>());
  const s = sizes[size];

  function move(event: KeyboardEvent, week: number, day: number) {
    const deltas: Record<string, [number, number]> = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
    };
    let next: [number, number] | null = null;
    if (event.key in deltas) {
      const [dw, dd] = deltas[event.key] ?? [0, 0];
      next = [week + dw, day + dd];
    } else if (event.key === 'Home') next = [0, day];
    else if (event.key === 'End') next = [weeks.length - 1, day];
    if (!next) return;
    event.preventDefault();
    const [w, d] = next;
    if (w < 0 || w >= weeks.length || d < 0 || d > 6 || !weeks[w]?.[d]) return;
    setFocusPos([w, d]);
    setActive([w, d]);
    refs.current.get(`${w}-${d}`)?.focus();
  }

  const activeCell = active ? weeks[active[0]]?.[active[1]] : null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="relative overflow-x-auto pb-1">
        <div role="grid" aria-label={label} className={cn('flex w-max flex-col', s.gap)}>
          {Array.from({ length: 7 }, (_, day) => (
            <div role="row" key={day} className={cn('flex', s.gap)}>
              {weeks.map((week, w) => {
                const cell = week[day];
                if (!cell) return <div key={w} role="presentation" className={s.cell} />;
                const focusable = focusPos[0] === w && focusPos[1] === day;
                return (
                  <div
                    key={w}
                    role="gridcell"
                    ref={(element) => {
                      if (element) refs.current.set(`${w}-${day}`, element);
                    }}
                    tabIndex={focusable ? 0 : -1}
                    aria-label={cell.label}
                    onKeyDown={(event) => move(event, w, day)}
                    onFocus={() => setActive([w, day])}
                    onBlur={() => setActive(null)}
                    onMouseEnter={() => setActive([w, day])}
                    onMouseLeave={() => setActive(null)}
                    className={cn(
                      s.cell,
                      'outline-offset-1 focus-visible:outline-2 focus-visible:outline-primary',
                      cell.level === null
                        ? 'border border-dashed border-border bg-transparent'
                        : levelClass[cell.level],
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-2">
        <p aria-hidden="true" className="text-xs text-ink-2">
          {activeCell?.tooltip ? (
            <span className="inline-flex flex-col rounded-control bg-ink px-2 py-1 whitespace-nowrap text-bg">
              <span className="font-semibold">{activeCell.tooltip[0]}</span>
              <span>{activeCell.tooltip[1]}</span>
            </span>
          ) : null}
        </p>
        {legend ? (
          <div aria-hidden="true" className="flex items-center gap-1 text-2xs text-ink-2">
            {legend.less}
            {([0, 1, 2, 3, 4] as const).map((level) => (
              <span key={level} className={cn('size-2.5 rounded-[2px]', levelClass[level])} />
            ))}
            {legend.more}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function lastCell(weeks: (HeatCell | null)[][]): [number, number] {
  for (let w = weeks.length - 1; w >= 0; w -= 1) {
    for (let d = 6; d >= 0; d -= 1) if (weeks[w]?.[d]) return [w, d];
  }
  return [0, 0];
}
