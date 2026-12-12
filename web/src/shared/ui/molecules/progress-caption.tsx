export function ProgressCaption({ value, detail }: { value: string; detail: string }) {
  return (
    <p className="text-xs text-ink-2 tabular-nums">
      <span className="font-bold text-ink">{value}</span> · {detail}
    </p>
  );
}
