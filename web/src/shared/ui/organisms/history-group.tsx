export function HistoryGroup({
  title,
  items,
}: {
  title: string;
  items: { id: string; value: string; detail: string }[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xs font-semibold text-ink-2 uppercase">{title}</h3>
      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
          >
            <span className="font-medium text-ink tabular-nums">{item.value}</span>
            <span className="text-xs text-ink-2">{item.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
