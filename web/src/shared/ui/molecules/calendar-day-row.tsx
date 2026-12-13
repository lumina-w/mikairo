export function CalendarDayRow({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-tap w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
    >
      <span className="text-ink">{label}</span>
      <span className="text-ink-2 tabular-nums">{value}</span>
    </button>
  );
}
