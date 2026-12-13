export interface PlannedVsLoggedItem {
  id: string;
  name: string;
  plannedMinutes: number;
  sessionMinutes: number;
  manualMinutes: number;
  /** "17 h de 20 h". */
  valueLabel: string;
  /** "14 h sesión · 3 h manual". */
  caption: string;
}

/** Planned hours versus logged hours, session and manual separated (Data viz: PlannedVsLogged). */
export function PlannedVsLogged({
  items,
  legend,
}: {
  items: PlannedVsLoggedItem[];
  legend: { planned: string; session: string; manual: string };
}) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-4">
        {items.map((item) => {
          const total = Math.max(item.plannedMinutes, item.sessionMinutes + item.manualMinutes, 1);
          return (
            <li key={item.id} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3 text-xs font-medium">
                <span className="min-w-0 truncate text-ink">{item.name}</span>
                <span className="flex-none text-ink-2 tabular-nums">{item.valueLabel}</span>
              </div>
              <div
                className="h-2.5 rounded-full border border-dashed border-ink-3"
                style={{ width: `${(item.plannedMinutes / total) * 100}%` }}
              />
              <div className="flex h-2.5 overflow-hidden rounded-full bg-track">
                <div
                  className="h-full bg-primary"
                  style={{ width: `${(item.sessionMinutes / total) * 100}%` }}
                />
                <div
                  className="h-full bg-manual"
                  style={{ width: `${(item.manualMinutes / total) * 100}%` }}
                />
              </div>
              <p className="text-xs text-ink-2">{item.caption}</p>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-4 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-4 rounded-full border border-dashed border-ink-3"
          />
          {legend.planned}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-4 rounded-full bg-primary" />
          {legend.session}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-4 rounded-full bg-manual" />
          {legend.manual}
        </span>
      </div>
    </div>
  );
}
