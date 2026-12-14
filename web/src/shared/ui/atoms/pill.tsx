export function Pill({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink-2">
      {children}
    </span>
  );
}
